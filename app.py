"""
Vercel Python (Flask) entrypoint for Moni Kinh Doanh.
Serves the MoMo 2026 Mobile Web App (public/) and all AI + Excel APIs (/api/*).
"""
import os
from flask import Flask, Response, jsonify, request, send_from_directory

from backend.ai_engine import (
    chat_with_moni,
    check_scam_message,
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

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(ROOT_DIR, "public")

app = Flask(__name__, static_folder=PUBLIC_DIR, static_url_path="")


@app.route("/api/health", methods=["GET"])
def api_health():
    override = request.headers.get("X-AI-Key", "")
    return jsonify({"ok": True, "product": "Moni Kinh Doanh", "ai": get_ai_status(override)})


@app.route("/api/seed", methods=["GET"])
def api_seed():
    state = generate_seed_state()
    return jsonify({"state": state, "analytics": compute_month_analytics(state, "2026-11")})


@app.route("/api/create_shop", methods=["POST"])
def api_create_shop():
    body = request.get_json(silent=True) or {}
    state = generate_new_shop_state(
        shop_name=body.get("shopName", "Quán mới của tôi"),
        owner_name=body.get("ownerName", "Anh/Chị"),
        industry=body.get("industry", "food"),
        location=body.get("location", "TP. Hồ Chí Minh"),
        monthly_rent=body.get("monthlyRent", 0),
        phone=body.get("phone", "0909 000 000"),
    )
    return jsonify({
        "state": state,
        "analytics": compute_month_analytics(state),
        "industries": INDUSTRY_PROFILES,
    })


@app.route("/api/analytics", methods=["POST"])
def api_analytics():
    body = request.get_json(silent=True) or {}
    state = body.get("state") or generate_seed_state()
    return jsonify({"analytics": compute_month_analytics(state, body.get("month"))})


@app.route("/api/parse_voice", methods=["POST"])
def api_parse_voice():
    body = request.get_json(silent=True) or {}
    api_key = request.headers.get("X-AI-Key", "")
    res = parse_voice_or_text(
        text=body.get("text", ""),
        audio_b64=body.get("audioBase64"),
        audio_mime=body.get("audioMime", "audio/webm"),
        state=body.get("state"),
        api_key=api_key,
    )
    return jsonify(res)


@app.route("/api/scan_receipt", methods=["POST"])
def api_scan_receipt():
    body = request.get_json(silent=True) or {}
    api_key = request.headers.get("X-AI-Key", "")
    res = scan_receipt_image(
        image_b64=body.get("imageBase64"),
        mime_type=body.get("mimeType", "image/jpeg"),
        sample_id=body.get("sampleId"),
        api_key=api_key,
    )
    return jsonify(res)


@app.route("/api/chat", methods=["POST"])
def api_chat():
    body = request.get_json(silent=True) or {}
    api_key = request.headers.get("X-AI-Key", "")
    state = body.get("state") or generate_seed_state()
    res = chat_with_moni(
        mode=body.get("mode", "ask"),
        message=body.get("message", ""),
        history=body.get("history", []),
        state=state,
        api_key=api_key,
    )
    return jsonify(res)


@app.route("/api/check_scam", methods=["POST"])
def api_check_scam():
    body = request.get_json(silent=True) or {}
    api_key = request.headers.get("X-AI-Key", "")
    state = body.get("state") or generate_seed_state()
    res = check_scam_message(
        message=body.get("message", ""),
        state=state,
        api_key=api_key,
    )
    return jsonify(res)


@app.route("/api/export_excel", methods=["POST"])
def api_export_excel():
    body = request.get_json(silent=True) or {}
    state = body.get("state") or generate_seed_state()
    month = body.get("month") or state.get("shop", {}).get("today", "2026-11-23")[:7]
    data = build_excel_bytes(
        state,
        month_prefix=month,
        include_s1a=bool(body.get("includeS1a", True)),
        include_expenses=bool(body.get("includeExpenses", True)),
        include_summary=bool(body.get("includeSummary", True)),
    )
    m_num = month.split("-")[1]
    fname = f"MoniKinhDoanh_T{m_num}.xlsx"
    return Response(
        data,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path):
    if path and os.path.isfile(os.path.join(PUBLIC_DIR, path)):
        return send_from_directory(PUBLIC_DIR, path)
    return send_from_directory(PUBLIC_DIR, "index.html")
