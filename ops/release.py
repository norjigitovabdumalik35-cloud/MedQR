#!/usr/bin/env python3
"""Build and activate atomic local MedQR static releases."""

import argparse
import fcntl
import gzip
import hashlib
import os
import re
import shutil
import sys
import tempfile
import time
from pathlib import Path


TREES = ("assets", "css", "js", "vendor")
DOCUMENTS = tuple(
    f"{name}{suffix}.md"
    for name in ("README", "QOLLANMA", "PROJECT_STRUCTURE", "TECHNICAL_DOCUMENTATION")
    for suffix in ("", ".en", ".ru")
)
TEXT = {".js", ".css", ".html", ".svg", ".md", ".json", ".gltf", ".txt"}
RUNTIME_REFERENCES = {".js", ".css", ".html", ".json"}


def checksum(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def public_files(site):
    for name in ("index.html", *DOCUMENTS):
        path = site / name
        if path.is_symlink():
            raise ValueError(f"unexpected symlink: {path}")
        if path.is_file():
            yield path
    if not (site / "index.html").is_file():
        raise ValueError("index.html is required")
    for name in TREES:
        folder = site / name
        if not folder.is_dir() or folder.is_symlink():
            raise ValueError(f"missing or invalid public directory: {name}")
        for path in sorted(folder.rglob("*")):
            if path.is_symlink():
                raise ValueError(f"unexpected symlink: {path}")
            if not path.is_dir() and not path.is_file():
                raise ValueError(f"unexpected file type: {path}")
            if path.is_file():
                if path.suffix == ".gz" or any(part.startswith(".") for part in path.relative_to(site).parts):
                    raise ValueError(f"unexpected public file: {path}")
                yield path
    # Browser-facing simulator assets only. Its server, knowledge base and
    # provider environment must never land in a public release.
    ai = site / "ai"
    if ai.exists():
        if ai.is_symlink() or not ai.is_dir():
            raise ValueError("invalid public simulator directory")
        for name in ("index.html", "script.js", "style.css", "i18n.js"):
            path = ai / name
            if path.is_symlink() or not path.is_file():
                raise ValueError(f"missing public simulator file: {name}")
            yield path
        assets = ai / "assets"
        if assets.is_symlink() or not assets.is_dir():
            raise ValueError("missing simulator assets")
        for path in sorted(assets.rglob("*")):
            if path.is_symlink() or any(part.startswith(".") for part in path.relative_to(ai).parts):
                raise ValueError(f"unexpected simulator asset: {path}")
            if path.is_file():
                if path.suffix.lower() not in {".svg", ".png", ".webp", ".jpg", ".jpeg", ".woff", ".woff2", ".ico"}:
                    raise ValueError(f"unexpected simulator asset type: {path}")
                yield path


def freeze(path, stamp):
    path.chmod(0o444)
    os.utime(path, (stamp, stamp))


def compressed(path, stamp):
    if path.suffix not in TEXT | {".glb"} or path.stat().st_size < 1024:
        return
    sidecar = Path(str(path) + ".gz")
    with path.open("rb") as source, sidecar.open("wb") as destination:
        with gzip.GzipFile(filename="", fileobj=destination, mode="wb", compresslevel=6, mtime=0) as gz:
            shutil.copyfileobj(source, gz)
    if sidecar.stat().st_size >= path.stat().st_size * 0.98:
        sidecar.unlink()
    else:
        freeze(sidecar, stamp)


def reuse_unchanged(path, previous, digest):
    if not previous.is_file() or previous.stat().st_size != path.stat().st_size or checksum(previous) != digest:
        return False
    path.unlink()
    os.link(previous, path)
    previous_gz = Path(str(previous) + ".gz")
    if previous_gz.exists():
        os.link(previous_gz, str(path) + ".gz")
    return True


def build(site, store):
    files = list(public_files(site))
    model_paths = {p.relative_to(site).as_posix(): checksum(p) for p in files if p.suffix == ".glb"}
    # A unique second per build prevents equal-size revisions from sharing an
    # nginx ETag. Unmodified files keep both their original timestamp and ETag.
    stamp_file = store / "last-build-second"
    last_stamp = int(stamp_file.read_text()) if stamp_file.exists() else 0
    if last_stamp > time.time() + 2:
        raise ValueError("clock is behind the previous release timestamp")
    while int(time.time()) <= last_stamp:
        time.sleep(0.1)
    stamp = int(time.time())
    stamp_file.write_text(f"{stamp}\n")
    release_hash = hashlib.sha256()
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        stage = Path(tmp) / "public"
        for src in files:
            rel = src.relative_to(site).as_posix()
            dest = stage / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            if dest.suffix in RUNTIME_REFERENCES:
                data = src.read_bytes()
                for model, digest in model_paths.items():
                    data = data.replace(model.encode(), f"model-cache/{digest}.glb".encode())
                dest.write_bytes(data)
            else:
                shutil.copyfile(src, dest)
            digest = checksum(dest)
            release_hash.update(rel.encode() + b"\0" + bytes.fromhex(digest))
            if not reuse_unchanged(dest, store / "current" / rel, digest):
                freeze(dest, stamp)
                compressed(dest, stamp)
            if rel in model_paths:
                if digest != model_paths[rel]:
                    raise ValueError(f"source changed during build: {rel}")
                # Immutable URLs survive rollback and stay readable by old open tabs.
                obj = store / "model-cache" / f"{digest}.glb"
                if not obj.exists():
                    os.link(dest, obj)
                gz = Path(str(dest) + ".gz")
                if gz.exists() and not Path(str(obj) + ".gz").exists():
                    os.link(gz, str(obj) + ".gz")
        name = release_hash.hexdigest()
        release = store / "releases" / name
        if not release.exists():
            stage.rename(release)
        return name


def activate(store, name):
    if not re.fullmatch(r"[0-9a-f]{64}", name) or not (store / "releases" / name / "index.html").is_file():
        raise ValueError(f"unknown release: {name}")
    current = store / "current"
    previous = os.readlink(current) if current.is_symlink() else None
    with tempfile.TemporaryDirectory(dir=store) as tmp:
        link = Path(tmp) / "new"
        link.symlink_to(Path("releases") / name)
        os.replace(link, current)
    print(f"active {name}", file=sys.stderr)
    if previous:
        print(f"previous {Path(previous).name}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--store", type=Path, required=True)
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("build").add_argument("site", type=Path)
    commands.add_parser("activate").add_argument("release")
    args = parser.parse_args()
    store = args.store.resolve()
    store.mkdir(parents=True, exist_ok=True)
    with (store / "release.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.action == "build":
            (store / "releases").mkdir(exist_ok=True)
            (store / "model-cache").mkdir(exist_ok=True)
            print(build(args.site.resolve(), store))
        else:
            activate(store, args.release)


if __name__ == "__main__":
    main()
