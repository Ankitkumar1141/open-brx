"""A93: the field password stays local and reaches only a LAN phone's welcome."""
from __future__ import annotations

import asyncio
import json
import os
import stat
import tempfile
from pathlib import Path

from brx_mcp.mc import fieldwifi, envelope as E


def test_validation_mode_round_trip_and_corrupt_file():
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "field_wifi.json"
        for ssid, password in (("", "12345678"), ("é" * 17, "12345678"), ("x\n", "12345678"),
                               ("Field", "short"), ("Field", "bad\npassword"), ("Field", "é" * 8)):
            try:
                fieldwifi.save(ssid, password, path)
            except ValueError as e:
                assert str(e).startswith("Wi-Fi ") and password not in str(e)
            else:
                raise AssertionError("invalid credentials were saved")
        assert fieldwifi.save("Field", "12345678", path) == fieldwifi.load(path)
        assert stat.S_IMODE(path.stat().st_mode) == 0o600
        fieldwifi.save("Open", "", path)
        assert fieldwifi.load(path) == {"ssid": "Open", "password": ""}
        path.write_text("not JSON")
        assert fieldwifi.load(path) is None
        fieldwifi.clear(path)
        assert fieldwifi.load(path) is None


def test_home_override_is_read_at_use_time():
    old = os.environ.get("BRX_MCP_HOME")
    try:
        with tempfile.TemporaryDirectory() as d:
            os.environ["BRX_MCP_HOME"] = d
            fieldwifi.save("Field", "12345678")
            assert (Path(d) / "field_wifi.json").exists()
            assert fieldwifi.load()["ssid"] == "Field"
    finally:
        if old is None: os.environ.pop("BRX_MCP_HOME", None)
        else: os.environ["BRX_MCP_HOME"] = old


def test_api_never_returns_password_and_validates():
    try:
        from starlette.testclient import TestClient
        import httpx  # noqa: F401
    except ImportError:
        return
    from brx_mcp.mc.api import create_app
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    with tempfile.TemporaryDirectory() as d:
        s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
        s.field_wifi_path = Path(d) / "field_wifi.json"
        c = TestClient(create_app(s, token="operator"))
        assert c.get("/api/field_wifi").status_code == 401
        h = {"Authorization": "Bearer operator"}
        assert c.get("/api/field_wifi", headers=h).json() == {"ssid": None, "set": False, "open": False}
        r = c.put("/api/field_wifi", json={"ssid": "Field", "password": "short"}, headers=h)
        assert r.status_code == 400 and "8 to 63" in r.json()["error"]
        r = c.put("/api/field_wifi", json={"ssid": "Field", "password": "12345678"}, headers=h)
        assert r.json() == {"ssid": "Field", "set": True, "open": False}
        assert "12345678" not in r.text + c.get("/api/field_wifi", headers=h).text
        # a PUT with no password and the SAME name keeps the saved password
        assert c.put("/api/field_wifi", json={"ssid": "Field"}, headers=h).status_code == 200
        assert fieldwifi.load(s.field_wifi_path) == {"ssid": "Field", "password": "12345678"}
        # a NEW name with no password must not take the old network's password
        r = c.put("/api/field_wifi", json={"ssid": "Field2"}, headers=h)
        assert r.status_code == 400 and "password" in r.json()["error"], r.text
        assert fieldwifi.load(s.field_wifi_path) == {"ssid": "Field", "password": "12345678"}
        assert c.delete("/api/field_wifi", headers=h).json()["set"] is False
        assert c.put("/api/field_wifi", json={"ssid": "Field"}, headers=h).status_code == 400   # nothing saved to keep


def test_qr_payload_escapes_the_syntax_characters():
    saved = {"ssid": 'A\\B;C,D:E"F é', "password": 'p\\;,:"word'}
    assert fieldwifi.qr_payload(saved) == 'WIFI:T:WPA;S:A\\\\B\\;C\\,D\\:E\\"F é;P:p\\\\\\;\\,\\:\\"word;;'
    assert fieldwifi.qr_payload({"ssid": "Open;Net", "password": ""}) == "WIFI:T:nopass;S:Open\\;Net;;"


def test_qr_route_is_operator_only_uncached_and_leaves_no_trace():
    try:
        from starlette.testclient import TestClient
        import httpx  # noqa: F401
    except ImportError:
        return
    import logging
    from brx_mcp.mc.api import create_app
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    with tempfile.TemporaryDirectory() as d:
        s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
        s.field_wifi_path = Path(d) / "field_wifi.json"
        c = TestClient(create_app(s, token="operator"))
        h = {"Authorization": "Bearer operator"}
        assert c.get("/api/field_wifi/qr", headers=h).json() == {"payload": None, "ssid": None, "open": False}
        fieldwifi.save("Field", "sekrit-pass", s.field_wifi_path)
        records = []
        handler = logging.Handler(level=0)
        handler.emit = lambda rec: records.append(rec.getMessage())
        root = logging.getLogger()
        old_level = root.level
        root.addHandler(handler)
        root.setLevel(0)
        try:
            for url, headers in (("/api/field_wifi/qr", {}), ("/api/field_wifi/qr", {"Authorization": "Bearer wrong"}),
                                 ("/api/field_wifi/qr?tok=operator", {})):
                r = c.get(url, headers=headers)
                assert r.status_code == 401 and "sekrit" not in r.text, (url, r.status_code, r.text)
            r = c.get("/api/field_wifi/qr/")    # a redirect to the gated path, or a 404 when the built console is served
            assert r.status_code in (401, 404) and "sekrit" not in r.text, (r.status_code, r.text)
            assert c.head("/api/field_wifi/qr").status_code == 401
            r = c.get("/api/field_wifi/qr", headers=h)
            assert r.json() == {"payload": "WIFI:T:WPA;S:Field;P:sekrit-pass;;", "ssid": "Field", "open": False}
            assert r.headers["cache-control"] == "no-store"
            # nothing else gives it out: the open reads a spectator board uses, and the console snapshot
            for url in ("/api/state", "/api/recap", "/api/matches"):
                assert "sekrit" not in c.get(url).text and "sekrit" not in c.get(url, headers=h).text, url
            assert "sekrit" not in json.dumps(s.snapshot())
        finally:
            root.removeHandler(handler)
            root.setLevel(old_level)
        assert not [m for m in records if "sekrit" in m]
        # the session kept no copy: every file beside the saved credentials is the credentials file itself
        assert [p.name for p in Path(d).iterdir()] == ["field_wifi.json"]


def test_report_scrubs_a_stray_qr_payload():
    from brx_mcp.mc import report
    from _report import make_evidence, members
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        saved = fieldwifi.save("Muster;Net", 'pa;ss:wo"rd', root / "field_wifi.json")
        evidence, armory, _ = make_evidence(root)
        log = evidence / "mc.log"
        log.write_text(log.read_text() + "\n" + fieldwifi.qr_payload(saved) + "\n")
        result = report.build_report(evidence, root / "out", armory_path=armory,
                                     roster_path=root / "missing.json", field_wifi_path=root / "field_wifi.json")
        for name, data in members(result.zip_path).items():
            for leaked in (b'pa\\;ss', b'wo\\"rd', b"Muster\\;Net", b'pa;ss'):
                assert leaked not in data, (name, leaked)


def test_welcome_is_lan_phone_only_and_is_read_fresh():
    from brx_mcp.mc.net import NetServer, NodeRecord
    class Ws:
        def __init__(self, host):
            self.remote_address = (host, 12345)
            self.request = type("Request", (), {"headers": {}})()
            self.sent = []
        async def send(self, raw): self.sent.append(E.decode(raw, direction="mc")["body"])
        async def close(self, *_): pass
    async def welcome(net, host, kind, ident):
        ws = Ws(host)
        rec = NodeRecord(node_id=ident, node_key="key")
        await net._hello_gate(ws, {"node_id": ident, "node_type": kind, "app_ver": "test", "seq_next": 1,
                                   "secret": "join-secret"}, rec, "")
        return ws.sent[0]
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "field_wifi.json"
        fieldwifi.save("Field", "12345678", path)
        net = NetServer()
        net.field_wifi_path = path
        net._advertised_host = "192.168.1.10"     # the address in MC's QR: its field Wi-Fi /24
        net.set_join(secret="join-secret", armed=True)
        a = asyncio.run(welcome(net, "192.168.1.40", "phone", "lan-1"))
        assert a["field_wifi"] == {"ssid": "Field", "password": "12345678"}
        fieldwifi.save("Field2", "87654321", path)
        b = asyncio.run(welcome(net, "192.168.1.41", "phone", "lan-2"))
        assert b["field_wifi"]["password"] == "87654321"
        assert "field_wifi" not in asyncio.run(welcome(net, "203.0.113.9", "phone", "remote"))
        assert "field_wifi" not in asyncio.run(welcome(net, "192.168.1.42", "utility", "utility"))
        # a VPN or tailnet peer counts as LAN for the join secret, but it is not on the field Wi-Fi
        for host in ("100.101.102.103", "10.8.0.2", "fd7a:115c:a1e0::5", "192.168.2.40"):
            assert "field_wifi" not in asyncio.run(welcome(net, host, "phone", "vpn-" + host)), host
        assert asyncio.run(welcome(net, "::ffff:192.168.1.43", "phone", "mapped"))["field_wifi"]["ssid"] == "Field2"
        fieldwifi.clear(path)
        assert asyncio.run(welcome(net, "192.168.1.44", "phone", "cleared"))["field_wifi"] is None   # the phone drops its copy


def test_report_bundle_and_snapshot_keep_password_out():
    from brx_mcp.mc import report
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    from _report import make_evidence, members
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        # the name equals the password: the password must still count as a secret (an all-digit name is otherwise noise)
        fieldwifi.save("12345678", "12345678", root / "field_wifi.json")
        s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
        assert "12345678" not in json.dumps(s.snapshot())
        evidence, armory, _ = make_evidence(root)
        log = evidence / "mc.log"
        log.write_text(log.read_text() + "\nfield_wifi password: 12345678\n")
        result = report.build_report(evidence, root / "out", armory_path=armory,
                                     roster_path=root / "missing.json", field_wifi_path=root / "field_wifi.json")
        files = members(result.zip_path)
        assert "field_wifi.json" not in files
        assert all(b"12345678" not in data for data in files.values()), [name for name, data in files.items() if b"12345678" in data]


def test_scrub_keeps_every_passphrase_shape():
    from brx_mcp.mc import report
    al = report.Aliaser()
    al.add(report.WIFI, "12345678")
    al.add(report.SECRET, "12345678")       # registered as a name first: still a secret
    al.add(report.SECRET, "[abcdefgh")      # starts like an alias: still a secret
    assert "12345678" in al.guard_values() and "[abcdefgh" in al.guard_values()
    assert al.literal_pattern().search("pw 12345678 and [abcdefgh") is not None


def _raw_http(port, method, path, headers=""):
    """One request with `path` exactly as written: a client library would tidy the `%0A` away."""
    import socket
    with socket.create_connection(("127.0.0.1", port), timeout=10) as c:
        c.sendall(f"{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n{headers}Connection: close\r\n\r\n".encode())
        data = b""
        while chunk := c.recv(65536):
            data += chunk
    return int(data.split(b" ", 2)[1]), data


def test_real_uvicorn_refuses_control_characters_and_gates_the_private_gets():
    try:
        import uvicorn
        import websockets  # noqa: F401
    except ImportError:
        return
    import socket
    import threading
    import time
    from brx_mcp.mc.api import create_app
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    with tempfile.TemporaryDirectory() as d:
        for token in ("operator", None):
            s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
            s.field_wifi_path = Path(d) / "field_wifi.json"
            fieldwifi.save("Field", "sekrit-pass", s.field_wifi_path)
            sock = socket.socket()
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            server = uvicorn.Server(uvicorn.Config(create_app(s, token=token), log_level="warning"))
            thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
            thread.start()
            try:
                end = time.monotonic() + 10
                while not server.started:
                    assert time.monotonic() < end, "uvicorn did not start"
                    time.sleep(0.01)
                paths = ("/api/field_wifi/qr", "/api/field_wifi", "/api/diag/matches", "/api/report/x.zip")
                for path in paths:
                    for tail in ("%0A", "%0D%0A", "%00", "%7F"):
                        for method in ("GET", "HEAD"):
                            status, data = _raw_http(port, method, path + tail)
                            assert status == 400 and b"sekrit" not in data, (token, method, path + tail, status, data)
                    status, _ = _raw_http(port, "GET", "/ui-ws%0A", "Upgrade: websocket\r\nConnection: Upgrade\r\n"
                                          "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n")
                    assert status in (400, 403), status
                    if token:
                        for variant in (path, path + "/", "/" + path, path.replace("/api/", "/api//")):
                            for method in ("GET", "HEAD"):
                                status, data = _raw_http(port, method, variant)
                                assert status in (307, 401, 404) and b"sekrit" not in data, (method, variant, status, data)
                        assert _raw_http(port, "HEAD", path)[0] == 401, path
            finally:
                server.should_exit = True
                thread.join(10)


def test_qr_answers_name_and_open_with_the_payload_and_checks_the_token_itself():
    try:
        from starlette.requests import Request  # noqa: F401
        from starlette.testclient import TestClient
        import httpx  # noqa: F401
    except ImportError:
        return
    from brx_mcp.mc.api import create_app
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    with tempfile.TemporaryDirectory() as d:
        s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
        s.field_wifi_path = Path(d) / "field_wifi.json"
        app = create_app(s, token="operator")
        c = TestClient(app)
        h = {"Authorization": "Bearer operator"}
        assert c.get("/api/field_wifi/qr", headers=h).json() == {"payload": None, "ssid": None, "open": False}
        fieldwifi.save("Open", "", s.field_wifi_path)
        assert c.get("/api/field_wifi/qr", headers=h).json() == {"payload": "WIFI:T:nopass;S:Open;;", "ssid": "Open", "open": True}
        # the second barrier: the handler refuses on its own, with the middleware out of the way
        route = next(r for r in app.routes if getattr(r, "path", "") == "/api/field_wifi/qr")

        def call(headers, query=b""):
            scope = {"type": "http", "method": "GET", "path": "/api/field_wifi/qr", "query_string": query,
                     "headers": headers, "client": ("127.0.0.1", 5000)}
            return asyncio.run(route.endpoint(Request(scope))).status_code
        assert call([]) == 401 and call([], b"tok=operator") == 401
        assert call([(b"authorization", b"Bearer operator")]) == 200


def test_qr_with_auth_off_answers_only_this_computer_and_its_own_page():
    try:
        from starlette.testclient import TestClient
        import httpx  # noqa: F401
    except ImportError:
        return
    from brx_mcp.mc.api import create_app
    from brx_mcp.mc.fakes import FakeArmory, FakeCompiler, FakeNet, demo_armory
    from brx_mcp.mc.state import Session
    with tempfile.TemporaryDirectory() as d:
        s = Session(FakeCompiler(), FakeNet(), FakeArmory(demo_armory()))
        s.field_wifi_path = Path(d) / "field_wifi.json"
        fieldwifi.save("Field", "sekrit-pass", s.field_wifi_path)
        app = create_app(s, token=None)

        def get(peer, host="127.0.0.1:8765", origin=None):
            c = TestClient(app, base_url=f"http://{host}", client=(peer, 5000))
            return c.get("/api/field_wifi/qr", headers={"Origin": origin} if origin else {})
        for peer, host, origin in (("127.0.0.1", "127.0.0.1:8765", None), ("::1", "localhost:8765", "http://localhost:8765"),
                                   ("::ffff:127.0.0.1", "127.0.0.1:8765", None)):
            assert get(peer, host, origin).status_code == 200, (peer, host, origin)
        for peer, host, origin in (("192.168.1.40", "192.168.1.10:8765", None), ("127.0.0.1", "127.0.0.1:8765", "http://evil.example"),
                                   ("127.0.0.1", "127.0.0.1:8765", "null"), ("127.0.0.1", "127.0.0.1:8765", "http://127.0.0.1:9999"),
                                   ("127.0.0.1", "rebound.example:8765", None)):
            r = get(peer, host, origin)
            assert r.status_code == 403 and "sekrit" not in r.text and r.json()["error"], (peer, host, origin, r.text)
        # a proxy on this computer (the Vite dev server with --host) says who it forwards for
        c = TestClient(app, base_url="http://localhost:5173", client=("127.0.0.1", 5000))
        for forwarded, status in (("127.0.0.1", 200), ("::1", 200), ("::ffff:127.0.0.1", 200), ("192.168.1.40", 403),
                                  ("192.168.1.40, 127.0.0.1", 403), ("127.0.0.1, 192.168.1.40", 403), ("unknown", 403)):
            r = c.get("/api/field_wifi/qr", headers={"X-Forwarded-For": forwarded})
            assert r.status_code == status, (forwarded, r.status_code, r.text)


def test_a_real_welcome_at_debug_level_writes_no_password_to_the_log():
    try:
        from websockets.asyncio.client import connect
    except ImportError:
        return
    import logging
    from brx_mcp.mc.net import NetServer
    records = []
    handler = logging.Handler(level=0)
    handler.emit = lambda rec: records.append(f"{rec.name}: {rec.getMessage()}")
    root, ws_log = logging.getLogger(), logging.getLogger("websockets")
    old = root.level, ws_log.level

    async def run(path):
        net = NetServer()
        net.field_wifi_path = path
        net.on_field_wifi = lambda ws: True
        await net.start("127.0.0.1", 0, advertise_host="127.0.0.1")
        try:
            async with connect(f"ws://127.0.0.1:{net.port}/ws") as ws:
                await ws.send(E.encode(E.make_envelope("hello", {"node_id": "n1", "node_type": "phone",
                                                                 "app_ver": "t", "seq_next": 1})))
                return await asyncio.wait_for(ws.recv(), 10)
        finally:
            await net.stop()

    with tempfile.TemporaryDirectory() as d:
        fieldwifi.save("Field", "sekrit-word-123", Path(d) / "w.json")
        root.addHandler(handler)
        root.setLevel(logging.DEBUG)    # `-v`, as scripts/mc.mjs always starts MC
        ws_log.setLevel(logging.NOTSET)
        try:
            welcome = asyncio.run(run(Path(d) / "w.json"))
        finally:
            root.removeHandler(handler)
            root.setLevel(old[0])
            ws_log.setLevel(old[1])
    assert "sekrit-word-123" in welcome
    leaked = [m for m in records if "word-123" in m or "> TEXT" in m or "< TEXT" in m]
    assert not leaked, leaked
    assert any(m.startswith("brx.mc.net: M-NET listening") for m in records), "our own lines must stay"


def test_report_drops_frame_lines_that_hold_an_earlier_password():
    from brx_mcp.mc import report
    from _report import make_evidence, members
    frame = ("2026-12-20 10:00:00.000 DEBUG websockets.server: > TEXT "
             "'{\"v\":1,\"kind\":\"welcome\",\"id\":\"0723\",\"t\"...old-secret-99\"}}}' [306 bytes]")
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        fieldwifi.save("Field", "new-password-1", root / "field_wifi.json")
        evidence, armory, _ = make_evidence(root)
        log = evidence / "mc.log"
        log.write_text(log.read_text() + "\n" + frame + "\n2026-12-20 10:00:01.000 INFO brx.mc.net: kept-line\n")
        result = report.build_report(evidence, root / "out", armory_path=armory,
                                     roster_path=root / "missing.json", field_wifi_path=root / "field_wifi.json")
        files = members(result.zip_path)
        assert all(b"old-secret-99" not in data for data in files.values())
        assert b"kept-line" in files["mc.log"] and b"websocket frame line removed" in files["mc.log"]


def test_the_vite_proxy_names_the_caller():
    """With `--host` a LAN peer reaches MC through the dev proxy, from loopback. `_this_computer` can refuse it only
    when the proxy says who it forwards for."""
    config = (Path(__file__).resolve().parents[2] / "webapp/mc/vite.config.ts").read_text(encoding="utf-8")
    assert any("'/api':" in line and "xfwd: true" in line for line in config.splitlines())
