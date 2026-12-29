"""Mission Control tunnel lan routes."""
from __future__ import annotations

from urllib.parse import urlsplit

from starlette.responses import JSONResponse
from starlette.routing import BaseRoute, Route

from ..tunnel import TunnelError
from .. import fieldwifi
from ..net import peer_class

def _this_computer(req) -> bool:
    """A loopback client, addressed by a loopback name (a rebound DNS name is not one), from no other page, and
    forwarded for nobody else: the Vite proxy makes a LAN caller look like loopback."""
    forwarded = [a.strip() for v in req.headers.getlist("x-forwarded-for") for a in v.split(",")]
    if any(peer_class(a) != "loopback" for a in forwarded):
        return False
    host = req.headers.get("host", "")
    origin = req.headers.get("origin")
    return (req.client is not None and peer_class(req.client.host) == "loopback"
            and peer_class(urlsplit("//" + host).hostname) == "loopback"
            and (origin is None or urlsplit(origin).netloc == host))

def routes(ctx) -> list[BaseRoute]:
    s = ctx.s
    body = ctx.body
    _err = ctx.err

    async def tunnel(req):
        """A28.1: start / stop the public node socket. `lan.public` is the answer in every case."""
        b = await body(req)
        on = b.get("on")
        if not isinstance(on, bool):
            return _err("on must be true or false")
        try:
            return JSONResponse(await s.set_tunnel(on))
        except TunnelError as e:
            return _err(str(e), e.status)

    def field_wifi_shape():
        saved = fieldwifi.load(s.field_wifi_path)
        return {"ssid": saved["ssid"] if saved else None, "set": saved is not None,
                "open": bool(saved is not None and saved["password"] == "")}

    async def field_wifi_get(req):
        return JSONResponse(field_wifi_shape())

    async def field_wifi_qr(req):
        """The join payload, password inside; never cached. `api.py` gates the path, and this checks again on its
        own: the header token, or with auth off only this computer's own browser."""
        if ctx.token:
            if not ctx.header_operator(req):
                return _err("operator token required", 401)
        elif not _this_computer(req):
            return _err("With --no-auth, show the Wi-Fi code on the Mission Control computer itself "
                        "(open http://127.0.0.1 there), or restart without --no-auth", 403)
        saved = fieldwifi.load(s.field_wifi_path)   # one read, so the name and the line match the code
        return JSONResponse({"payload": fieldwifi.qr_payload(saved) if saved else None,
                             "ssid": saved["ssid"] if saved else None,
                             "open": bool(saved is not None and saved["password"] == "")},
                            headers={"Cache-Control": "no-store"})

    async def field_wifi_put(req):
        b = await body(req)
        password = b.get("password")
        if password is None:    # no password sent: keep the saved one, but only for the same network
            saved = fieldwifi.load(s.field_wifi_path)
            if saved and b.get("ssid") != saved["ssid"]:
                return _err("Type the password for this Wi-Fi name (empty only for an open network)")
            password = saved["password"] if saved else None
        try:
            fieldwifi.save(b.get("ssid"), password, s.field_wifi_path)
        except ValueError as e:
            return _err(str(e))
        return JSONResponse(field_wifi_shape())

    async def field_wifi_delete(req):
        fieldwifi.clear(s.field_wifi_path)
        return JSONResponse(field_wifi_shape())


    return [
        Route("/api/tunnel", tunnel, methods=["POST"]),
        Route("/api/field_wifi", field_wifi_get, methods=["GET"]),
        Route("/api/field_wifi/qr", field_wifi_qr, methods=["GET"]),
        Route("/api/field_wifi", field_wifi_put, methods=["PUT"]),
        Route("/api/field_wifi", field_wifi_delete, methods=["DELETE"]),
    ]
