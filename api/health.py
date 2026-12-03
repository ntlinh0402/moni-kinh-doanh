from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.ai_engine import get_ai_status
from backend.http_utils import send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_GET(self):
        override = self.headers.get("X-AI-Key", "")
        send_json(self, {"ok": True, "product": "Moni Kinh Doanh", "ai": get_ai_status(override)})
