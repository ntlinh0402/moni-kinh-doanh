from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.analytics import generate_seed_state, compute_month_analytics
from backend.http_utils import send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_GET(self):
        state = generate_seed_state()
        analytics = compute_month_analytics(state, "2026-11")
        send_json(self, {"state": state, "analytics": analytics})
