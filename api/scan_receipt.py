from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.ai_engine import scan_receipt_image
from backend.http_utils import read_json_body, send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_POST(self):
        try:
            body = read_json_body(self)
            api_key = self.headers.get("X-AI-Key", "")
            res = scan_receipt_image(
                image_b64=body.get("imageBase64"),
                mime_type=body.get("mimeType", "image/jpeg"),
                sample_id=body.get("sampleId"),
                api_key=api_key,
            )
            send_json(self, res)
        except Exception as e:
            send_json(self, {"error": str(e)}, status=500)
