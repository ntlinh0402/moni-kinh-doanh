from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.excel_export import build_excel_bytes
from backend.analytics import generate_seed_state
from backend.http_utils import read_json_body, send_bytes, send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_POST(self):
        try:
            body = read_json_body(self)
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
            send_bytes(
                self,
                data,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                filename=fname,
            )
        except Exception as e:
            send_json(self, {"error": str(e)}, status=500)
