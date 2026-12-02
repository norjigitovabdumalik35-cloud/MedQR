#!/usr/bin/env python3
"""Deploy matched private API and public simulator releases without stopping the atlas."""

import argparse
import fcntl
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import shutil
import socket
import stat
import subprocess
import tempfile
import time

from release import checksum


OPS = Path(__file__).resolve().parent
HOME = Path.home()
STORE = HOME / ".local/share/medqr"
ACTIVE = STORE / "ai-active.json"
ORIGIN = HOME / ".config/medqr/nginx.conf"
SYSTEMD = HOME / ".config/systemd/user"
TEMPLATE = SYSTEMD / "medqr-ai@.service"
ORIGIN_UNIT = SYSTEMD / "medqr.service"
EDGE = Path("/etc/nginx/studio.d/medqr-ai.conf")
ENV = HOME / ".config/medqr/ai.env"
PORTS = (8482, 8483)
MIGRATION_PORT = 8484


def run(*args, check=True):
    return subprocess.run(args, check=check)


def output(*args):
    return subprocess.check_output(args, text=True).strip()


def ctl(*args, check=True):
    return run("systemctl", "--user", *args, check=check)


def atomic(path, data, mode=0o644, staging=None):
    staging = staging or path.parent
    with tempfile.NamedTemporaryFile(dir=staging, delete=False) as temp:
        temp.write(data)
        os.fchmod(temp.fileno(), mode)
    try:
        os.replace(temp.name, path)
    finally:
        Path(temp.name).unlink(missing_ok=True)


def link(path, target):
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        pending = Path(tmp) / "link"
        pending.symlink_to(target)
        os.replace(pending, path)


def backend_release(site):
    src = site / "ai-server"
    if not src.is_dir() or src.is_symlink():
        raise ValueError("private ai-server directory missing")
    paths = [src / "package.json", src / "package-lock.json", src / "server.js"]
    paths.extend(p for p in sorted(src.iterdir()) if p.suffix in (".mjs", ".js") and
                 p.name != "server.js" and not re.search(r"(?:^|\.)(?:test|spec)\.", p.name))
    paths.extend(sorted((src / "AI_KNOWLEDGE").glob("*.md")))
    if (src / "lib").exists():
        paths.extend(p for p in sorted((src / "lib").rglob("*")) if p.suffix in (".js", ".mjs"))
    package = json.loads((src / "package.json").read_text())
    if package.get("dependencies") or package.get("optionalDependencies"):
        raise ValueError("the release requires the dependency-free Node runtime")
    if not any(p.suffix == ".md" for p in paths):
        raise ValueError("private simulator knowledge files missing")
    releases = STORE / "ai-backends"
    releases.mkdir(mode=0o700, exist_ok=True)
    digest = hashlib.sha256()
    with tempfile.TemporaryDirectory(dir=releases) as tmp:
        staged = Path(tmp) / "backend"
        for path in paths:
            rel = path.relative_to(src)
            if not path.is_file() or path.resolve() != src.resolve() / rel or any(p.startswith(".") for p in rel.parts):
                raise ValueError(f"unexpected private runtime file: {rel}")
            dest = staged / rel
            dest.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            shutil.copyfile(path, dest)
            dest.chmod(0o400)
            digest.update(rel.as_posix().encode() + b"\0" + bytes.fromhex(checksum(dest)))
            if path.suffix in (".js", ".mjs"):
                run("/usr/bin/node", "--check", dest)
        name = digest.hexdigest()
        if not (releases / name).exists():
            staged.rename(releases / name)
    return name


def get(port, path, timeout=2, expected=200):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=timeout)
    try:
        conn.request("GET", path)
        r = conn.getresponse()
        if r.status != expected:
            raise ValueError(f"{path} returned HTTP {r.status}")
        return r.read()
    finally:
        conn.close()


def wait_for(check):
    last = None
    for _ in range(60):
        try:
            check()
            return
        except (OSError, ValueError, http.client.HTTPException) as exc:
            last = exc
            time.sleep(0.2)
    raise RuntimeError(f"health check failed: {last}")


def health(port, path):
    result = json.loads(get(port, path))
    if not isinstance(result, dict):
        raise ValueError("simulator health returned an unexpected response")
    kb = result.get("knowledgeBase", {})
    if (result.get("status") not in ("ok", "degraded") or not kb.get("loaded") or
            not kb.get("casesCount") or result.get("modelValid") is False):
        raise ValueError("simulator health returned an unexpected response")


def legacy_marker():
    path = STORE / "ai-legacy.json"
    return json.loads(path.read_text()) if path.exists() else None


def promotion_port(old):
    marker = legacy_marker()
    reserved = marker["port"] if marker and marker["until"] > time.time() * 1000 else None
    port = next(p for p in (*PORTS, MIGRATION_PORT) if p != reserved and (not old or p != old["port"]))
    if port == MIGRATION_PORT and ctl("is-active", "--quiet", f"medqr-ai@{port}.service", check=False).returncode:
        # A third port is needed only while the legacy process owns a normal slot.
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", port))
    return port


def stage_legacy_drain(old, new, change):
    if not old or old["port"] == new["port"]:
        return False
    releases = STORE / "ai-backends"
    previous = releases / old["backend"]
    if (not (previous / "server.js").is_file() or (previous / "history.js").exists() or
            not (releases / new["backend"] / "history.js").is_file()):
        return False
    # The previous release's per-session cookies are valid for two hours.
    marker = {"id": change, "backend": old["backend"], "port": old["port"], "reader": new["backend"],
              "until": int((time.time() + 7200) * 1000)}
    run("systemd-run", "--user", "--collect", "--on-active=2h", "--timer-property=AccuracySec=1s",
        "--unit=medqr-legacy-" + change + ".service", "/usr/bin/python3", "-B", OPS / "deploy_ai.py",
        "expire-legacy", change)
    atomic(STORE / "ai-legacy.json", json.dumps(marker).encode(), 0o600)
    return True


def expire_legacy(change):
    # Called under deploy.lock. Rollback or reuse of the slot invalidates this timer.
    marker = legacy_marker()
    if not marker or marker["id"] != change:
        return
    active = json.loads(ACTIVE.read_text()) if ACTIVE.exists() else None
    port = marker["port"]
    slot = STORE / "ai-slots" / str(port)
    if (active and active["port"] != port and port in PORTS and slot.is_symlink() and
            slot.resolve() == STORE / "ai-backends" / marker["backend"]):
        ctl("stop", f"medqr-ai@{port}.service")
    (STORE / "ai-legacy.json").unlink(missing_ok=True)


def warm(state, keep_running=False):
    port = state["port"]
    if port not in (*PORTS, MIGRATION_PORT) or not re.fullmatch(r"[a-f0-9]{64}", state["backend"]):
        raise ValueError("invalid private release pointer")
    unit = f"medqr-ai@{port}.service"
    slots = STORE / "ai-slots"
    slots.mkdir(mode=0o700, exist_ok=True)
    slot = slots / str(port)
    target = STORE / "ai-backends" / state["backend"]
    if not (target / "server.js").is_file():
        raise ValueError("private simulator release is missing")
    marker = legacy_marker()
    if marker and marker["port"] == port:
        (STORE / "ai-legacy.json").unlink()
    elif marker and marker["until"] > time.time() * 1000 and (target / "history.js").is_file():
        # Keep the original reader field intact for rollback to the first history
        # release. The newer reader checks both its slot and its release hash.
        marker.setdefault("readers", {})[str(port)] = state["backend"]
        atomic(STORE / "ai-legacy.json", json.dumps(marker).encode(), 0o600)
    if keep_running and slot.is_symlink() and slot.resolve() == target and ctl("is-active", "--quiet", unit, check=False).returncode == 0:
        try:
            health(port, "/api/health")
            ctl("enable", unit)
            return
        except (OSError, ValueError, http.client.HTTPException):
            pass
    # The old live slot is never overwritten by a new backend build.
    link(slot, target)
    ctl("restart", unit)
    wait_for(lambda: health(port, "/api/health"))
    ctl("enable", unit)


def edge_update(data):
    if (EDGE.read_bytes() if EDGE.exists() else None) == data:
        return
    run("systemctl", "is-active", "--quiet", "studio-nginx-reload.path")
    unit = "studio-nginx-reload.service"
    def mark():
        return output("systemctl", "show", "-p", "InactiveEnterTimestampMonotonic", "--value", unit)
    for _ in range(75):
        if output("systemctl", "show", "-p", "ActiveState", "--value", unit) != "activating":
            break
        time.sleep(0.2)
    previous = mark()
    if data is None:
        EDGE.unlink(missing_ok=True)
    else:
        atomic(EDGE, data, staging=EDGE.parent / ".tmp")
    for _ in range(75):
        if mark() != previous:
            if output("systemctl", "show", "-p", "Result", "--value", unit) != "success":
                raise RuntimeError("campus edge rejected the new configuration")
            return
        time.sleep(0.2)
    raise RuntimeError("campus edge reload timed out")


def result_config(front, port):
    raw = (OPS / "nginx.conf").read_text()
    public = f"root {STORE}/releases/{front};"
    raw = raw.replace(f"root {STORE}/current; # AI_PUBLIC_ROOT", public)
    return raw.replace("127.0.0.1:8482/api/", f"127.0.0.1:{port}/api/").encode()


def verify_front(release, api):
    root = STORE / "releases" / release
    def check():
        if hashlib.sha256(get(8481, "/")).hexdigest() != checksum(root / "index.html"):
            raise ValueError("atlas HTML does not match the selected release")
        if api:
            if hashlib.sha256(get(8481, "/ai/")).hexdigest() != checksum(root / "ai/index.html"):
                raise ValueError("simulator HTML does not match its API release")
            health(8481, "/ai/api/health")
        else:
            get(8481, "/ai/", expected=404)
    wait_for(check)


def store_state(state):
    if state:
        atomic(ACTIVE, json.dumps(state).encode(), 0o600)
    else:
        ACTIVE.unlink(missing_ok=True)


def asset_activate(front):
    run("python3", "-B", OPS / "release.py", "--store", STORE, "activate", front)


def snapshot_files(snap):
    for path, name in [(ORIGIN, "nginx.conf"), (EDGE, "edge.conf"), (ORIGIN_UNIT, "medqr.service"), (TEMPLATE, "ai.service")]:
        if path.exists():
            shutil.copyfile(path, snap / name)


def old_workers():
    master = output("systemctl", "--user", "show", "-p", "MainPID", "--value", "medqr.service")
    children = Path(f"/proc/{master}/task/{master}/children")
    return set(children.read_text().split()) if children.is_file() else set()


def retire(port, workers):
    if not port:
        return
    unit = f"medqr-ai@{port}.service"
    ctl("disable", unit, check=False)
    # The campus proxy may still be forwarding an existing streaming request.
    # A lingering previous backend is bounded to one slot and is recycled on
    # the following API release. Most HTTP-only deploys drain immediately.
    for _ in range(25):
        if all(not Path(f"/proc/{pid}").exists() for pid in workers):
            ctl("stop", unit, check=False)
            return
        time.sleep(0.2)


def restore(snap, metadata):
    prev, installed = metadata["previous_api"], metadata["installed"]
    previous_front = metadata["previous_front"]
    previous_slot = prev["port"] if prev else None
    # Recreate the old backend before making its public routes live again.
    if (snap / "ai.service").exists():
        atomic(TEMPLATE, (snap / "ai.service").read_bytes())
        ctl("daemon-reload")
    if prev and previous_slot != installed["port"]:
        warm(prev, keep_running=True)
    workers = old_workers()
    asset_activate(previous_front)
    atomic(ORIGIN, (snap / "nginx.conf").read_bytes())
    atomic(ORIGIN_UNIT, (snap / "medqr.service").read_bytes())
    ctl("daemon-reload")
    ctl("kill", "--kill-who=main", "-s", "HUP", "medqr.service")
    edge_update((snap / "edge.conf").read_bytes() if (snap / "edge.conf").exists() else None)
    verify_front(previous_front, bool(prev))
    store_state(prev)
    if previous_slot != installed["port"]:
        retire(installed["port"], workers)
    if not (snap / "ai.service").exists():
        TEMPLATE.unlink(missing_ok=True)
        ctl("daemon-reload")


def apply(site):
    ctl("is-active", "--quiet", "medqr.service")
    if ENV.exists():
        st = ENV.stat()
        if ENV.is_symlink() or not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
            raise ValueError("the provider environment must be a private owner-only regular file")
    old = json.loads(ACTIVE.read_text()) if ACTIVE.exists() else None
    if not old and (TEMPLATE.exists() or EDGE.exists()):
        raise ValueError("a simulator unit or edge location already exists outside this deployment")
    previous_front = (STORE / "current").resolve(strict=True).name
    front = output("nice", "-n", "10", "python3", "-B", OPS / "release.py", "--store", STORE, "build", site)
    if not (STORE / "releases" / front / "ai/index.html").is_file():
        raise ValueError("simulator public entry missing")
    backend = backend_release(site)
    stamp = ENV.stat().st_mtime_ns if ENV.exists() else 0
    same = bool(old and old["backend"] == backend and old.get("env_stamp") == stamp and
                TEMPLATE.is_file() and TEMPLATE.read_bytes() == (OPS / "medqr-ai@.service").read_bytes())
    port = old["port"] if same else promotion_port(old)
    state = {"backend": backend, "port": port, "env_stamp": stamp, "front": front}
    snap = Path(tempfile.mkdtemp(prefix="change.", dir=STORE / "deployments"))
    snapshot_files(snap)
    metadata = {"previous_front": previous_front, "previous_api": old, "installed": state}
    (snap / "ai-deploy.json").write_text(json.dumps(metadata))
    conf = result_config(front, port)
    (snap / "candidate.conf").write_bytes(conf)
    run("/usr/sbin/nginx", "-t", "-p", str(snap) + "/", "-c", snap / "candidate.conf")
    run("systemd-analyze", "--user", "verify", OPS / "medqr-ai@.service", OPS / "medqr.service")
    try:
        atomic(TEMPLATE, (OPS / "medqr-ai@.service").read_bytes())
        ctl("daemon-reload")
        if not same:
            warm(state)
        else:
            ctl("start", f"medqr-ai@{port}.service")
            wait_for(lambda: health(port, "/api/health"))
        draining = stage_legacy_drain(old, state, snap.name)
        edge_update((OPS / "medqr-ai-edge.conf").read_bytes())
        workers = old_workers()
        asset_activate(front)
        if ORIGIN.read_bytes() != conf or ORIGIN_UNIT.read_bytes() != (OPS / "medqr.service").read_bytes():
            atomic(ORIGIN, conf)
            atomic(ORIGIN_UNIT, (OPS / "medqr.service").read_bytes())
            ctl("daemon-reload")
            ctl("reload", "medqr.service")
        verify_front(front, True)
        store_state(state)
    except (Exception, KeyboardInterrupt):
        print("Activation failed; restoring the previous atlas and API.", flush=True)
        restore(snap, metadata)
        raise
    if old and old["port"] != port:
        if draining:
            ctl("disable", f"medqr-ai@{old['port']}.service")
        else:
            retire(old["port"], workers)
    print(f"Active atlas + simulator {front}; API {backend} on loopback {port}.")
    print(f"Rollback: bash {OPS}/deploy.sh rollback {snap.name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(required=True, dest="op")
    commands.add_parser("apply").add_argument("site", type=Path)
    commands.add_parser("rollback").add_argument("snapshot")
    commands.add_parser("expire-legacy").add_argument("snapshot")
    args = parser.parse_args()
    with (STORE / "deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.op == "apply":
            apply(args.site.resolve())
        elif args.op == "expire-legacy":
            expire_legacy(args.snapshot)
        else:
            if not re.fullmatch(r"change\.[A-Za-z0-9_\-]+", args.snapshot):
                raise ValueError("invalid rollback snapshot")
            snap = STORE / "deployments" / args.snapshot
            metadata = json.loads((snap / "ai-deploy.json").read_text())
            if not ACTIVE.exists() or json.loads(ACTIVE.read_text()) != metadata["installed"]:
                raise ValueError("the snapshot does not match the current deployment")
            restore(snap, metadata)
            print(f"Restored {snap.name}")


if __name__ == "__main__":
    main()
