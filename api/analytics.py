from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.analytics import compute_month_analytics, generate_seed_state
from backend.http_utils import read_json_body, send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_POST(self):
        try:
            body = read_json_body(self)
            state = body.get("state") or generate_seed_state()
            month = body.get("month")
            send_json(self, {"analytics": compute_month_analytics(state, month)})
        except Exception as e:
            send_json(self, {"error": str(e)}, status=500)
