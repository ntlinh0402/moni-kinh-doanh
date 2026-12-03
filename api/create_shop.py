from http.server import BaseHTTPRequestHandler
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.analytics import (
    INDUSTRY_PROFILES,
    compute_month_analytics,
    generate_new_shop_state,
)
from backend.http_utils import read_json_body, send_json, send_options


class handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        send_options(self)

    def do_POST(self):
        try:
            body = read_json_body(self)
            state = generate_new_shop_state(
                shop_name=body.get("shopName", "Quán mới của tôi"),
                owner_name=body.get("ownerName", "Anh/Chị"),
                industry=body.get("industry", "food"),
                location=body.get("location", "TP. Hồ Chí Minh"),
                monthly_rent=body.get("monthlyRent", 0),
                phone=body.get("phone", "0909 000 000"),
            )
            analytics = compute_month_analytics(state)
            send_json(self, {"state": state, "analytics": analytics, "industries": INDUSTRY_PROFILES})
        except Exception as e:
            send_json(self, {"error": str(e)}, status=500)
