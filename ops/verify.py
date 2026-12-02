#!/usr/bin/env python3
"""Exercise a candidate build on a temporary loopback origin. No live paths are written."""

import argparse
from contextlib import ExitStack
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import http.client
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
from threading import Barrier
import time

import release
import deploy_ai


HERE = Path(__file__).resolve().parent


def run_release(store, *args):
    result = subprocess.run([sys.executable, HERE / "release.py", "--store", store, *args],
                            check=True, text=True, stdout=subprocess.PIPE)
    return result.stdout.strip()


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def stop_process(proc):
    if proc.poll() is None:
        proc.terminate()
    proc.wait(timeout=10)


def verify_api(port, public):
    def request(method, path, expected, data=None):
        c = http.client.HTTPConnection("127.0.0.1", port, timeout=4)
        try:
            c.request(method, path, body=data)
            r = c.getresponse()
            out = (dict((k.lower(), v) for k, v in r.getheaders()), r.read())
            assert r.status == expected, (method, path, r.status)
            return out
        finally:
            c.close()

    redirect, _ = request("GET", "/ai?check=1", 308)
    assert redirect["location"] == "/MedQr/ai/?check=1"
    for path in ("index.html", "style.css", "script.js"):
        _, body = request("GET", "/ai/" if path == "index.html" else "/ai/" + path, 200)
        assert body == (public / "ai" / path).read_bytes()
    headers, body = request("GET", "/ai/api/health", 200)
    state = json.loads(body)
    assert state["knowledgeBase"]["loaded"] and not state["apiConfigured"]
    assert "no-store" in headers["cache-control"]
    _, body = request("GET", "/ai/api/cases", 200)
    assert json.loads(body)["cases"]
    request("POST", "/ai/api/session/start", 413, b"x" * 32769)
    for path in ("/ai/.env", "/ai/server.js", "/ai/AI_KNOWLEDGE/CLINICAL_CASES.md", "/ai-server/server.js"):
        request("GET", path, 404)
    print("Simulator UI, offline private API, cache policy, request size and public-file boundaries verified")


def run_checks(store, port):
    def fetch(path, *, method="HEAD", status=200, **headers):
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=8)
        # The installed outer nginx communicates with its origin over HTTP/1.0.
        conn._http_vsn, conn._http_vsn_str = 10, "HTTP/1.0"
        try:
            conn.request(method, path, headers=headers)
            response = conn.getresponse()
            body = response.read()
            assert response.status == status, (path, response.status, status)
            return {k.lower(): v for k, v in response.getheaders()}, body
        finally:
            conn.close()

    for _ in range(80):
        try:
            headers, _ = fetch("/")
            break
        except ConnectionRefusedError:
            time.sleep(0.05)
    else:
        raise RuntimeError("test origin never listened")
    assert headers["cache-control"] == "public, no-cache"
    fetch("/", status=304, **{"If-None-Match": headers["etag"]})
    for path in ("/missing", "/release.lock", "/model-cache/", "/.git/config", "/js/app.js.gz"):
        fetch(path, status=404)
    for model in sorted((store / "current" / "assets/models").glob("*.glb")):
        digest = release.checksum(model)
        obj_url = f"/model-cache/{digest}.glb"
        raw, sample = fetch(obj_url, method="GET", status=206, Range="bytes=0-3", **{"Accept-Encoding": "identity"})
        assert sample == b"glTF" and raw["content-range"] == f"bytes 0-3/{model.stat().st_size}"
        assert raw["cache-control"] == "public, max-age=31536000, immutable"
        assert raw["content-type"] == "model/gltf-binary"
        gz, body = fetch(obj_url, method="GET", **{"Accept-Encoding": "gzip"})
        assert "accept-encoding" in gz["vary"].lower()
        if (store / f"model-cache/{digest}.glb.gz").is_file():
            assert gz["content-encoding"] == "gzip"
            assert gz["etag"] != raw["etag"]
            assert hashlib.sha256(gzip.decompress(body)).hexdigest() == digest
            partial, prefix = fetch(obj_url, method="GET", status=206, Range="bytes=0-3", **{"Accept-Encoding": "gzip"})
            assert "content-encoding" not in partial and prefix == b"glTF"
            assert partial["content-range"] == raw["content-range"]
        else:
            assert hashlib.sha256(body).hexdigest() == digest
        fetch(obj_url, status=304, **{"Accept-Encoding": "gzip", "If-None-Match": gz["etag"]})
        legacy, _ = fetch(f"/assets/models/{model.name}")
        assert int(legacy["content-length"]) == model.stat().st_size
        assert legacy["cache-control"] == "public, no-cache"
        print(f"{model.name} identity={model.stat().st_size:,} negotiated={len(body):,} bytes; "
              "range, conditional requests and SHA-256 verified")
    js_headers, _ = fetch("/js/app.js", **{"Accept-Encoding": "gzip"})
    assert js_headers["content-encoding"] == "gzip" and js_headers["cache-control"] == "public, no-cache"
    print("HTML, JS, MIME, error paths and HTTP/1.0 content negotiation verified")


def check_rollback(temp):
    test_site, store = temp / "fixture", temp / "fixture-store"
    for folder in release.TREES:
        (test_site / folder).mkdir(parents=True)
    (test_site / "index.html").write_text("AAAA")
    model = test_site / "assets/model.glb"
    model.write_bytes(b"fixture model A")
    old_hash = release.checksum(model)
    (test_site / "js/model.js").write_text('const url = "assets/model.glb";')
    first = run_release(store, "build", test_site)
    run_release(store, "activate", first)
    old_stamp = int((store / "current/index.html").stat().st_mtime)
    assert old_hash in (store / "current/js/model.js").read_text()
    (test_site / "index.html").write_text("BBBB")
    model.write_bytes(b"fixture model B")
    second = run_release(store, "build", test_site)
    run_release(store, "activate", second)
    assert (store / "current/index.html").read_text() == "BBBB"
    assert int((store / "current/index.html").stat().st_mtime) > old_stamp
    new_hash = release.checksum(model)
    assert (store / f"model-cache/{old_hash}.glb").read_bytes() == b"fixture model A"
    assert new_hash in (store / "current/js/model.js").read_text()
    run_release(store, "activate", first)
    assert (store / "current/index.html").read_text() == "AAAA"
    assert (store / f"model-cache/{new_hash}.glb").read_bytes() == b"fixture model B"
    print("Atomic promotion and rollback, equal-size validator changes and immutable model retention verified")


def bounded_load(store, port):
    # The only target this test can contact is its own disposable loopback instance.
    models = ["/" + p.relative_to(store).as_posix() for p in sorted((store / "model-cache").glob("*.glb"))]
    assert len(models) >= 2
    jobs = [("/", False)] * 24 + [("/js/app.js", False)] * 8
    jobs.extend((models[i % len(models)], True) for i in range(16))
    jobs.extend((m, False) for m in models[:2])
    start = Barrier(len(jobs) + 1, timeout=15)

    def request(job):
        path, partial = job
        headers = {"Accept-Encoding": "gzip"}
        if partial:
            headers["Range"] = "bytes=0-65535"
        conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
        conn._http_vsn, conn._http_vsn_str = 10, "HTTP/1.0"
        start.wait()
        begin = time.monotonic()
        try:
            conn.request("GET", path, headers=headers)
            response = conn.getresponse()
            assert response.status == (206 if partial else 200)
            size = 0
            while chunk := response.read(65536):
                size += len(chunk)
            assert size == int(response.getheader("Content-Length"))
            if partial:
                assert size == 65536
            return response.status, size, time.monotonic() - begin
        finally:
            conn.close()

    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        results = [pool.submit(request, job) for job in jobs]
        begin = time.monotonic()
        start.wait()
        outcomes = [result.result() for result in results]
        elapsed = time.monotonic() - begin
    durations = sorted(int(t * 1000) for _, _, t in outcomes)
    statuses = Counter(status for status, _, _ in outcomes)
    total = sum(size for _, size, _ in outcomes)
    print(f"50 simultaneous loopback clients: 24 HTML, 8 JS, 16 x 64 KiB ranges, 2 full models; "
          f"status={dict(statuses)} bytes={total:,} wall_ms={elapsed * 1000:.1f} "
          f"p50_ms={durations[24]} p95_ms={durations[47]} max_ms={durations[-1]}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path)
    parser.add_argument("--load-proof", action="store_true", help="one isolated, bounded 50-client burst")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="medqr-proof-") as temp:
        temp = Path(temp)
        store = temp / "store"
        build = run_release(store, "build", args.site)
        run_release(store, "activate", build)
        assert run_release(store, "build", args.site) == build
        with ExitStack() as cleanup:
            # System environment, provider credentials and live quota stores are
            # deliberately absent from this offline test service.
            config = (HERE / "nginx.conf").read_text().replace("/home/yoqub/.local/share/medqr", str(store))
            ai = (args.site / "ai-server").is_dir()
            if ai:
                deploy_ai.STORE = store
                backend = deploy_ai.backend_release(args.site)
                ai_port = free_port()
                env = {"PATH": "/usr/bin:/bin", "HOME": str(temp), "NODE_ENV": "production",
                       "AI_BUDGET_DIR": str(temp / "usage"), "PORT": str(ai_port)}
                child = subprocess.Popen(["/usr/bin/node", "server.js"], cwd=store / "ai-backends" / backend, env=env)
                cleanup.callback(stop_process, child)
                deploy_ai.wait_for(lambda: deploy_ai.health(ai_port, "/api/health"))
                config = config.replace("127.0.0.1:8482/api/", f"127.0.0.1:{ai_port}/api/")
            port = free_port()
            config = config.replace("127.0.0.1:8481", f"127.0.0.1:{port}")
            (temp / "nginx.conf").write_text(config)
            base = ["/usr/sbin/nginx", "-p", str(temp) + "/", "-c", str(temp / "nginx.conf")]
            subprocess.run(base + ["-t"], check=True)
            proc = subprocess.Popen(base + ["-g", "daemon off;"])
            cleanup.callback(stop_process, proc)
            run_checks(store, port)
            if ai:
                verify_api(port, store / "current")
            if args.load_proof:
                bounded_load(store, port)
        check_rollback(temp)


if __name__ == "__main__":
    main()
