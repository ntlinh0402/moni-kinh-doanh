#!/usr/bin/env python3
"""
Local server for Moni Kinh Doanh (serves public/ + all /api/* routes).
Usage: python3 server.py [port]
"""
import mimetypes
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(ROOT, "public")
sys.path.insert(0, ROOT)

# Load .env if present
env_path = os.path.join(ROOT, ".env")
if os.path.exists(env_path):
    with open(env_path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

from backend.ai_engine import (
    check_scam_message,
    chat_with_moni,
    get_ai_status,
    parse_voice_or_text,
    scan_receipt_image,
)
from backend.analytics import (
    INDUSTRY_PROFILES,
    compute_month_analytics,
    generate_new_shop_state,
    generate_seed_state,
)
from backend.excel_export import build_excel_bytes
from backend.http_utils import read_json_body, send_bytes, send_json, send_options


class LocalAppHandler(BaseHTTPRequestHandler):
    def address_string(self):
        return self.client_address[0]

    def log_message(self, fmt, *args):
        sys.stdout.write(f"[Moni] {self.client_address[0]} - {fmt % args}\n")
        sys.stdout.flush()

    def do_OPTIONS(self):
        send_options(self)

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/health":
            override = self.headers.get("X-AI-Key", "")
            return send_json(self, {"ok": True, "product": "Moni Kinh Doanh", "ai": get_ai_status(override)})

        if path == "/api/seed":
            state = generate_seed_state()
            return send_json(self, {"state": state, "analytics": compute_month_analytics(state, "2026-11")})

        # Static file serving from public/
        rel = "index.html" if path in ("/", "") else path.lstrip("/")
        full = os.path.normpath(os.path.join(PUBLIC_DIR, rel))
        if not full.startswith(PUBLIC_DIR) or not os.path.isfile(full):
            full = os.path.join(PUBLIC_DIR, "index.html")
        ctype, _ = mimetypes.guess_type(full)
        with open(full, "rb") as f:
            data = f.read()
        return send_bytes(self, data, ctype or "application/octet-stream")

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        api_key = self.headers.get("X-AI-Key", "")
        try:
            body = read_json_body(self)
            if path == "/api/create_shop":
                st = generate_new_shop_state(
                    shop_name=body.get("shopName", "Quán mới của tôi"),
                    owner_name=body.get("ownerName", "Anh/Chị"),
                    industry=body.get("industry", "food"),
                    location=body.get("location", "TP. Hồ Chí Minh"),
                    monthly_rent=body.get("monthlyRent", 0),
                    phone=body.get("phone", "0909 000 000"),
                )
                return send_json(self, {"state": st, "analytics": compute_month_analytics(st), "industries": INDUSTRY_PROFILES})

            if path == "/api/analytics":
                state = body.get("state") or generate_seed_state()
                return send_json(self, {"analytics": compute_month_analytics(state, body.get("month"))})

            if path == "/api/parse_voice":
                res = parse_voice_or_text(
                    text=body.get("text", ""),
                    audio_b64=body.get("audioBase64"),
                    audio_mime=body.get("audioMime", "audio/webm"),
                    state=body.get("state"),
                    api_key=api_key,
                )
                return send_json(self, res)

            if path == "/api/scan_receipt":
                res = scan_receipt_image(
                    image_b64=body.get("imageBase64"),
                    mime_type=body.get("mimeType", "image/jpeg"),
                    sample_id=body.get("sampleId"),
                    api_key=api_key,
                )
                return send_json(self, res)

            if path == "/api/chat":
                state = body.get("state") or generate_seed_state()
                res = chat_with_moni(
                    mode=body.get("mode", "ask"),
                    message=body.get("message", ""),
                    history=body.get("history", []),
                    state=state,
                    api_key=api_key,
                )
                return send_json(self, res)

            if path == "/api/check_scam":
                state = body.get("state") or generate_seed_state()
                res = check_scam_message(
                    message=body.get("message", ""),
                    state=state,
                    api_key=api_key,
                )
                return send_json(self, res)

            if path == "/api/export_excel":
                state = body.get("state") or generate_seed_state()
                month = body.get("month", "2026-11")
                data = build_excel_bytes(
                    state,
                    month_prefix=month,
                    include_s1a=bool(body.get("includeS1a", True)),
                    include_expenses=bool(body.get("includeExpenses", True)),
                    include_summary=bool(body.get("includeSummary", True)),
                )
                m_num = month.split("-")[1]
                fname = f"MoniKinhDoanh_QuanBunCoLan_T{m_num}.xlsx"
                return send_bytes(
                    self,
                    data,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    filename=fname,
                )

            return send_json(self, {"error": "Not found"}, status=404)
        except Exception as e:
            return send_json(self, {"error": str(e)}, status=500)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), LocalAppHandler)
    print(f"Moni Kinh Doanh running at http://localhost:{port} | AI: {get_ai_status()['provider']}", flush=True)
    server.serve_forever()
