#!/usr/bin/env python3
"""Exercise matched AI/atlas promotion and rollback using disposable real processes."""

from contextlib import ExitStack
import json
from pathlib import Path
import shutil
import signal
import subprocess
import tempfile
from unittest.mock import patch

import deploy_ai as deploy
from verify import free_port, stop_process


def main():
    with tempfile.TemporaryDirectory(prefix="medqr-ai-cutover-") as name, ExitStack() as cleanup:
        tmp = Path(name)
        site, store, ops, config = (tmp / n for n in ("site", "store", "ops", "config"))
        ops.mkdir()
        config.mkdir()
        ports = set()
        while len(ports) < 4:
            ports.add(free_port())
        origin_port, slot_a, slot_b, slot_c = ports
        for file in ("medqr.service", "medqr-ai@.service", "medqr-ai-edge.conf", "release.py"):
            shutil.copyfile(deploy.OPS / file, ops / file)
        template = (deploy.OPS / "nginx.conf").read_text().replace(str(deploy.STORE), str(store))
        (ops / "nginx.conf").write_text(template.replace("127.0.0.1:8481", f"127.0.0.1:{origin_port}"))
        paths = {"OPS": ops, "STORE": store, "ENV": config / "absent.env", "ACTIVE": store / "ai-active.json",
                 "ORIGIN": config / "nginx.conf", "ORIGIN_UNIT": config / "medqr.service", "TEMPLATE": config / "medqr-ai@.service",
                 "EDGE": config / "medqr-ai.conf", "PORTS": (slot_a, slot_b), "MIGRATION_PORT": slot_c}
        for key, value in paths.items():
            cleanup.enter_context(patch.object(deploy, key, value))
        for folder in ("assets", "css", "vendor", "js"):
            (site / folder).mkdir(parents=True)
        (site / "index.html").write_text("original atlas")
        old = deploy.output("python3", "-B", ops / "release.py", "--store", store, "build", site)
        deploy.asset_activate(old)
        (store / "deployments").mkdir()
        (site / "ai/assets").mkdir(parents=True)
        (site / "ai/style.css").write_text("body{}")
        (site / "ai/script.js").write_text("void 0")
        (site / "ai/i18n.js").write_text("export {}")
        (site / "ai-server/AI_KNOWLEDGE").mkdir(parents=True)
        (site / "ai-server/AI_KNOWLEDGE/case.md").write_text("fixture")
        (site / "ai-server/package.json").write_text('{"type":"module"}')
        (site / "ai-server/package-lock.json").write_text("{}")

        def revision(version):
            (site / "ai/index.html").write_text("UI " + version)
            code = """import http from 'node:http';
http.createServer((req, res) => {
 const body = req.url === '/api/health'
   ? {status:'degraded', knowledgeBase:{loaded:true, casesCount:1}}
   : {version:'VERSION'};
 res.setHeader('Content-Type','application/json'); res.end(JSON.stringify(body));
}).listen(+process.env.PORT,'127.0.0.1');"""
            (site / "ai-server/server.js").write_text(code.replace("VERSION", version))

        runtime = tmp / "nginx"
        runtime.mkdir()
        deploy.ORIGIN_UNIT.write_bytes((ops / "medqr.service").read_bytes())
        initial = f"""worker_processes 1; pid nginx.pid; error_log stderr warn;
events {{ worker_connections 128; }}
http {{ access_log off; client_body_temp_path client-body; proxy_temp_path proxy;
fastcgi_temp_path fastcgi; uwsgi_temp_path uwsgi; scgi_temp_path scgi;
server {{ listen 127.0.0.1:{origin_port}; root {store}/current;
location = / {{try_files /index.html =404;}} location / {{return 404;}} }} }}"""
        deploy.ORIGIN.write_text(initial)
        origin = subprocess.Popen(["/usr/sbin/nginx", "-p", str(runtime) + "/", "-c", deploy.ORIGIN, "-g", "daemon off;"])
        cleanup.callback(stop_process, origin)
        nodes = {}
        original_get = deploy.get
        def get(port, path, **kwargs):
            return original_get(origin_port if port == 8481 else port, path, **kwargs)

        def stop(port):
            if port in nodes:
                stop_process(nodes.pop(port))

        def local_ctl(*args, check=True):
            cmd = args[0]
            if cmd in ("reload", "kill"):
                origin.send_signal(signal.SIGHUP)
            elif cmd in ("restart", "start", "stop"):
                port = int(args[-1].split("@")[1].split(".")[0])
                if cmd in ("restart", "stop"):
                    stop(port)
                if cmd != "stop" and port not in nodes:
                    nodes[port] = subprocess.Popen(["/usr/bin/node", "server.js"],
                                                   cwd=store / "ai-slots" / str(port),
                                                   env={"PATH": "/usr/bin:/bin", "HOME": name, "PORT": str(port)})
            else:
                assert cmd in ("daemon-reload", "is-active", "enable", "disable"), cmd
            if cmd == "is-active" and args[-1].startswith("medqr-ai@"):
                port = int(args[-1].split("@")[1].split(".")[0])
                return subprocess.CompletedProcess(args, 0 if port in nodes else 3)
            return subprocess.CompletedProcess(args, 0)

        def edge(data):
            if data is None:
                deploy.EDGE.unlink(missing_ok=True)
            else:
                deploy.EDGE.write_bytes(data)

        real_run = deploy.run
        timers = []
        def local_run(*args, **kwargs):
            if args[0] == "systemd-run":
                timers.append(args[-1])
                return subprocess.CompletedProcess(args, 0)
            return real_run(*args, **kwargs)

        cleanup.enter_context(patch.object(deploy, "run", local_run))
        cleanup.callback(lambda: [stop(p) for p in list(nodes)])
        for key, fn in [("get", get), ("ctl", local_ctl), ("edge_update", edge), ("old_workers", set)]:
            cleanup.enter_context(patch.object(deploy, key, fn))
        deploy.wait_for(lambda: get(8481, "/"))
        revision("one")
        deploy.apply(site)
        first = list((store / "deployments").iterdir())[0]
        (site / "ai-server/history.js").write_text("export {}")
        revision("two")
        deploy.apply(site)
        second = next(p for p in (store / "deployments").iterdir() if p != first)
        assert get(8481, "/ai/") == b"UI two" and json.loads(get(8481, "/ai/api/version"))["version"] == "two"
        marker = deploy.legacy_marker()
        assert marker["port"] == slot_a and timers == [second.name]
        original_pid = nodes[slot_a].pid
        revision("three")
        deploy.apply(site)
        third = next(p for p in (store / "deployments").iterdir() if p not in (first, second))
        state = json.loads(deploy.ACTIVE.read_text())
        assert state["port"] == slot_c and get(8481, "/ai/") == b"UI three"
        assert json.loads(get(8481, "/ai/api/version"))["version"] == "three"
        assert nodes[slot_a].pid == original_pid and timers == [second.name]
        extended = deploy.legacy_marker()
        assert extended["until"] == marker["until"] and extended["reader"] == marker["reader"]
        assert extended["readers"][str(slot_c)] == state["backend"]
        deploy.restore(third, json.loads((third / "ai-deploy.json").read_text()))
        restored = json.loads(deploy.ACTIVE.read_text())
        assert restored["port"] == slot_b and deploy.legacy_marker()["reader"] == restored["backend"]
        assert nodes[slot_a].pid == original_pid and slot_c not in nodes
        assert get(8481, "/ai/") == b"UI two" and deploy.promotion_port(restored) == slot_c
        deploy.restore(second, json.loads((second / "ai-deploy.json").read_text()))
        assert get(8481, "/ai/") == b"UI one" and json.loads(get(8481, "/ai/api/version"))["version"] == "one"
        assert not deploy.legacy_marker() and nodes[slot_a].pid == original_pid
        deploy.expire_legacy(second.name)
        assert nodes[slot_a].pid == original_pid
        assert deploy.promotion_port(json.loads(deploy.ACTIVE.read_text())) == slot_b
        deploy.restore(first, json.loads((first / "ai-deploy.json").read_text()))
        assert get(8481, "/") == b"original atlas"
        deploy.wait_for(lambda: get(8481, "/ai/", expected=404))
        assert not nodes and not deploy.ACTIVE.exists() and not deploy.EDGE.exists()
        print("Verified three matched UI/API releases, legacy migration during a rolling upgrade, guarded timer and all rollbacks using isolated Node and nginx.")


if __name__ == "__main__":
    main()
