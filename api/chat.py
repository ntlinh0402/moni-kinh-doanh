from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.ai_engine import chat_with_moni
from backend.analytics import generate_seed_state
from backend.http_utils import read_json_body, send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_POST(self):
        try:
            body = read_json_body(self)
            api_key = self.headers.get("X-AI-Key", "")
            state = body.get("state") or generate_seed_state()
            res = chat_with_moni(
                mode=body.get("mode", "ask"),
                message=body.get("message", ""),
                history=body.get("history", []),
                state=state,
                api_key=api_key,
            )
            send_json(self, res)
        except Exception as e:
            send_json(self, {"error": str(e)}, status=500)
