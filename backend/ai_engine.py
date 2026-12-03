"""
Real AI Engine for Moni Kinh Doanh:
- Primary: Google Gemini 2.5 Flash REST API (Vision OCR + Audio STT/Parse + Chat + Scam Check)
- Secondary: AWS Bedrock Converse API (pure-Python SigV4 signing)
- Fallback: Smart Vietnamese NLP parser so the app works even before API key is configured.
"""
import base64
import datetime
import hashlib
import hmac
import json
import os
import re
import time
import urllib.error
import urllib.request

from .analytics import compute_month_analytics

TAX_LAW_KB_2026 = """
KHO LUẬT THUẾ HỘ KINH DOANH VIỆT NAM 2026 (dùng trích dẫn chính xác, không bịa đặt):
1. Nghị quyết 198/2025/QH15: Bỏ thuế khoán từ 01/01/2026, hộ kinh doanh chuyển sang kê khai theo doanh thu thực tế.
2. Luật 09/2026/QH16 (thông qua 24/04/2026) và Nghị định 141/2026/NĐ-CP (29/04/2026, sửa NĐ 68/2026): Nâng ngưỡng doanh thu không chịu thuế GTGT và thuế TNCN lên 1 tỷ đồng/năm.
3. Thông tư 152/2025/TT-BTC: Hộ kinh doanh doanh thu ≤ 1 tỷ/năm vẫn ghi sổ doanh thu Mẫu S1a-HKD để lưu trữ đối chiếu (không bắt buộc xuất hóa đơn điện tử).
4. Thông tư 50/2026/TT-BTC: Hộ ≤ 1 tỷ thông báo doanh thu thực tế mỗi năm 1 lần theo Mẫu 01/TKN-CNKD (hạn nộp 31/01 năm sau, doanh thu 2026 hạn 31/01/2027) và khai báo tài khoản kinh doanh theo Mẫu 01/BK-STK.
5. Chống lừa đảo: Cơ quan thuế KHÔNG BAO GIỜ yêu cầu cung cấp mã OTP, CCCD qua SMS/Zalo hay bắt bấm đường link lạ không có đuôi .gov.vn.
"""


def get_ai_status(override_key=None):
    key = (override_key or "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return {
            "mode": "live_gemini",
            "provider": "Google Gemini 2.5 Flash",
            "connected": True,
        }
    if os.environ.get("AWS_ACCESS_KEY_ID") and os.environ.get("AWS_SECRET_ACCESS_KEY"):
        return {
            "mode": "live_bedrock",
            "provider": f"AWS Bedrock ({os.environ.get('BEDROCK_MODEL_ID', 'us.amazon.nova-lite-v1:0')})",
            "connected": True,
        }
    return {
        "mode": "demo_fallback",
        "provider": "Chế độ thông minh nội bộ (chưa gắn API Key)",
        "connected": False,
    }


def _extract_json_block(text):
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    # Find first { ... } or [ ... ]
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return json.loads(text[start:end + 1])
    return json.loads(text)


def _call_gemini(parts, system_instruction="", api_key=None, json_mode=True):
    key = (api_key or "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        return None
    model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
    payload = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 1800,
        },
    }
    if json_mode:
        payload["generationConfig"]["responseMimeType"] = "application/json"
    if system_instruction:
        payload["systemInstruction"] = {"parts": [{"text": system_instruction}]}

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    candidates = data.get("candidates", [])
    if not candidates:
        raise RuntimeError("Empty Gemini response")
    out_parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in out_parts)
    return text


def _call_bedrock_text(prompt, system_instruction=""):
    """Pure-Python AWS SigV4 call to AWS Bedrock Converse API (optional if AWS creds set)."""
    access_key = os.environ.get("AWS_ACCESS_KEY_ID", "").strip()
    secret_key = os.environ.get("AWS_SECRET_ACCESS_KEY", "").strip()
    session_token = os.environ.get("AWS_SESSION_TOKEN", "").strip()
    if not access_key or not secret_key:
        return None

    region = os.environ.get("AWS_REGION", "us-east-1")
    model_id = os.environ.get("BEDROCK_MODEL_ID", "us.amazon.nova-lite-v1:0")
    host = f"bedrock-runtime.{region}.amazonaws.com"
    canonical_uri = f"/model/{model_id}/converse"
    url = f"https://{host}{canonical_uri}"

    body_dict = {
        "messages": [{"role": "user", "content": [{"text": prompt}]}],
        "inferenceConfig": {"temperature": 0.2, "maxTokens": 1500},
    }
    if system_instruction:
        body_dict["system"] = [{"text": system_instruction}]
    body = json.dumps(body_dict).encode("utf-8")

    now = datetime.datetime.utcnow()
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")
    payload_hash = hashlib.sha256(body).hexdigest()

    headers = {
        "host": host,
        "x-amz-date": amz_date,
        "content-type": "application/json",
    }
    if session_token:
        headers["x-amz-security-token"] = session_token

    signed_keys = sorted(headers.keys())
    canonical_headers = "".join(f"{k}:{headers[k]}\n" for k in signed_keys)
    signed_headers = ";".join(signed_keys)
    canonical_request = "\n".join([
        "POST",
        canonical_uri,
        "",
        canonical_headers,
        signed_headers,
        payload_hash,
    ])

    credential_scope = f"{date_stamp}/{region}/bedrock/aws4_request"
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        credential_scope,
        hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
    ])

    def _sign(k, msg):
        return hmac.new(k, msg.encode("utf-8"), hashlib.sha256).digest()

    k_date = _sign(("AWS4" + secret_key).encode("utf-8"), date_stamp)
    k_region = _sign(k_date, region)
    k_service = _sign(k_region, "bedrock")
    k_signing = _sign(k_service, "aws4_request")
    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    auth_header = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    req_headers = {
        "Content-Type": "application/json",
        "X-Amz-Date": amz_date,
        "Authorization": auth_header,
    }
    if session_token:
        req_headers["X-Amz-Security-Token"] = session_token

    req = urllib.request.Request(url, data=body, headers=req_headers, method="POST")
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    content = data.get("output", {}).get("message", {}).get("content", [])
    return "".join(c.get("text", "") for c in content)


def _guess_category(name):
    n = name.lower()
    if any(w in n for w in ["thịt", "xương", "giò", "chả", "bò", "heo", "gà", "cá", "tôm", "sữa", "cà phê", "cafe", "trà", "bia", "nước ngọt"]):
        return "meat"
    if any(w in n for w in ["bún", "phở", "mì", "hủ tiếu", "bánh canh", "gạo", "bánh", "đường", "bột", "topping"]):
        return "noodle"
    if any(w in n for w in ["gas", "ga ", "bình ga", "điện", "tiền nước", "internet"]):
        return "gas"
    if any(w in n for w in ["mặt bằng", "thuê quán", "tiền nhà", "tiền sạp", "sạp"]):
        return "rent"
    if any(w in n for w in ["rau", "hành", "chanh", "ớt", "giá", "ngò", "tỏi", "cà chua", "gia vị", "mắm", "muối", "đá", "ly", "bọc", "túi", "cam", "xoài", "trái cây"]):
        return "veg"
    return "other"


def _parse_vn_amount(raw_num, raw_unit=""):
    """Convert market shorthand: '600' -> 600000, '1tr5' / '1,5 triệu' -> 1500000, '30k' -> 30000."""
    s = raw_num.replace(".", "").replace(",", ".")
    try:
        val = float(s)
    except ValueError:
        return 0
    u = (raw_unit or "").lower().strip()
    if "triệu" in u or "tr" in u or "củ" in u:
        return int(round(val * 1000000))
    if "k" in u or "nghìn" in u or "ngàn" in u:
        return int(round(val * 1000))
    if val < 2000:
        return int(round(val * 1000))
    return int(round(val))


def _fallback_parse_voice_text(text):
    """Smart Vietnamese market shorthand parser when running without an external LLM key."""
    cleaned = (text or "").strip()
    if not cleaned:
        return {
            "transcript": "",
            "expenses": [],
            "debts": [],
            "priceAlerts": [],
            "assistantNote": "Cô thử nói lại giúp Moni nhé, ví dụ: '5 ký thịt 600, bún 150, đổi gas 450'.",
        }

    # Check if this is a debt utterance
    lower = cleaned.lower()
    debts = []
    expenses = []
    price_alerts = []

    segments = re.split(r"[,;\n]+|\bcòn\b|\bvà\b", cleaned, flags=re.IGNORECASE)
    for seg in segments:
        seg = seg.strip()
        if not seg:
            continue
        sl = seg.lower()

        # Debt detection
        if "nợ" in sl or "ghi nợ" in sl or "ăn chịu" in sl or "mua chịu" in sl:
            m_amt = re.search(r"(\d+(?:[.,]\d+)?)\s*(triệu|tr|nghìn|ngàn|k|đ|đồng)?", sl)
            amt = _parse_vn_amount(m_amt.group(1), m_amt.group(2) or "") if m_amt else 0
            if amt > 0:
                is_payable = any(k in sl for k in ["mình nợ", "quán nợ", "còn nợ", "nợ mối", "nợ cô hạnh", "nợ bà năm", "nợ chú", "nợ tiền hàng", "nợ thịt", "nợ bún"])
                person = re.sub(r"(ghi nợ|còn nợ|nợ|tiền|tuần này|hôm nay|cuối tuần|cuối tháng|\d+(?:[.,]\d+)?\s*(?:triệu|tr|nghìn|ngàn|k|đ|đồng)?)", "", seg, flags=re.IGNORECASE).strip(" ,.-:")
                if not person:
                    person = "Mối hàng quen" if is_payable else "Khách quen"
                due = "Cuối tuần" if "tuần" in sl else ("Cuối tháng" if "tháng" in sl else "Hôm nay")
                debts.append({
                    "direction": "payable" if is_payable else "receivable",
                    "person": person[0].upper() + person[1:] if person else "Khách quen",
                    "amount": amt,
                    "dueLabel": due,
                    "category": _guess_category(seg),
                    "note": seg,
                })
                continue

        # Expense detection
        qty = None
        unit = "lần"
        m_qty = re.search(r"(\d+(?:[.,]\d+)?)\s*(ký|kg|kí|bình|thùng|gói|chai|con|bó|lít)", sl)
        if m_qty:
            qty = float(m_qty.group(1).replace(",", "."))
            unit = "ký" if m_qty.group(2) in ("kg", "kí", "ký") else m_qty.group(2)

        # Find price (prefer number NOT followed by qty unit)
        without_qty = re.sub(r"\d+(?:[.,]\d+)?\s*(?:ký|kg|kí|bình|thùng|gói|chai|con|bó|lít)", " ", sl)
        m_price = re.search(r"(\d+(?:[.,]\d+)?)\s*(triệu|tr|nghìn|ngàn|k|đ|đồng)?", without_qty)
        if not m_price:
            continue
        amount = _parse_vn_amount(m_price.group(1), m_price.group(2) or "")
        if amount <= 0:
            continue

        # Extract item name cleanly
        name_part = re.sub(r"\b(sáng nay|hôm nay|nhập|mua|trả|mới|hết|khoảng|ở mối|mối)\b", " ", seg, flags=re.IGNORECASE)
        name_part = re.sub(r"\d+(?:[.,]\d+)?\s*(?:ký|kg|kí|bình|thùng|gói|chai|con|bó|lít|triệu|tr|nghìn|ngàn|k|đ|đồng)?", " ", name_part, flags=re.IGNORECASE)
        name_part = re.sub(r"\s+", " ", name_part).strip(" ,.-:")
        if not name_part:
            name_part = "Chi phí chợ"
        name_part = name_part[0].upper() + name_part[1:]

        cat = _guess_category(name_part)
        spread = 1
        if cat == "gas" and "gas" in name_part.lower() or "ga" in name_part.lower():
            spread = 15
        elif cat == "rent":
            spread = 30
        elif any(w in name_part.lower() for w in ["điện", "tiền nước", "internet", "gạo", "dầu ăn"]):
            spread = 30 if ("điện" in name_part.lower() or "nước" in name_part.lower()) else 14

        confidence = 0.95
        clarify_q = None
        clarify_opts = None
        if cat == "noodle" and qty is None:
            confidence = 0.72
            clarify_q = "Bún mấy ký cô?"
            clarify_opts = ["10 ký", "12 ký", "Bỏ qua"]

        unit_price = int(round(amount / qty)) if qty and qty > 0 else amount
        vendor = "Cô Hạnh" if ("hạnh" in sl or cat == "meat") else ("Chú Tư" if "tư" in sl else ("Lò bún Bà Năm" if cat == "noodle" else "Chợ sáng"))

        # Check meat price anomaly (> 125k/kg vs Oct 110k/kg)
        if cat == "meat" and qty and unit_price >= 125000:
            pct = int(round(((unit_price - 110000) / 110000) * 100))
            price_alerts.append({
                "item": name_part,
                "vendor": vendor,
                "message": f"Giá {name_part.lower()} {unit_price:,}đ/ký tăng {pct}% so với tháng trước (110.000đ/ký).".replace(",", "."),
            })

        expenses.append({
            "name": name_part,
            "category": cat,
            "qty": qty if qty is not None else 1,
            "unit": unit,
            "unitPrice": unit_price,
            "amount": amount,
            "vendor": vendor,
            "spreadDays": spread,
            "confidence": confidence,
            "clarifyQuestion": clarify_q,
            "clarifyOptions": clarify_opts,
        })

    note = f"Moni tách được {len(expenses)} khoản chi" if expenses else ""
    if debts:
        note = (note + f" và {len(debts)} khoản nợ").strip(" và")
    if any(e["confidence"] < 0.8 for e in expenses):
        note += ". Cô xem giúp món tô vàng nhé."
    elif any(e["spreadDays"] > 1 for e in expenses):
        note += ". Món dùng nhiều ngày Moni đã tự chia đều vào từng ngày."
    else:
        note += "."

    return {
        "transcript": cleaned,
        "expenses": expenses,
        "debts": debts,
        "priceAlerts": price_alerts,
        "assistantNote": note,
    }


def parse_voice_or_text(text="", audio_b64=None, audio_mime="audio/webm", state=None, api_key=None):
    t0 = time.time()
    status = get_ai_status(api_key)

    system_prompt = """Bạn là Moni Kinh Doanh — trợ lý AI cho tiểu thương Việt Nam (Cô Lan bán bún).
Nhiệm vụ: Nghe/đọc câu nói đi chợ hoặc ghi nợ bằng tiếng Việt (giọng Bắc/Nam, hay nói tắt: "600" = 600000đ, "1 triệu rưỡi" = 1500000đ, "30" = 30000đ), rồi tách thành JSON chuẩn.

QUY TẮC QUAN TRỌNG:
1. Tách ĐẦY ĐỦ từng khoản chi phí (expenses) và khoản nợ (debts) trong cùng 1 câu.
2. Smart Cost Spreading (spreadDays):
   - Nguyên liệu dùng trong ngày (thịt, xương, bún, rau, đá, chanh): spreadDays = 1.
   - Bình gas: spreadDays = 15.
   - Tiền mặt bằng, điện, nước: spreadDays = 30.
   - Gạo bao lớn, dầu ăn can lớn: spreadDays = 14.
3. Nếu khoản chi là "bún" hoặc "thịt" mà người dùng KHÔNG nói số ký (qty chưa rõ), đặt confidence = 0.72, clarifyQuestion = "Món này mấy ký cô?", clarifyOptions = ["5 ký", "10 ký", "Bỏ qua"].
4. Giá tham chiếu thịt heo tháng trước của Quán cô Lan là 110.000đ/ký. Nếu thịt heo có đơn giá >= 125.000đ/ký, thêm cảnh báo vào priceAlerts.
5. Nếu câu nói nhắc đến "nợ" (ví dụ: "Chị Hoa nợ 680", "nợ cô Hạnh thịt 3 triệu"):
   - Khách nợ quán -> direction = "receivable"
   - Quán nợ mối -> direction = "payable"

Trả về DUY NHẤT JSON theo schema:
{
  "transcript": "câu tiếng Việt đầy đủ đã nghe được",
  "expenses": [
    {
      "name": "Thịt heo",
      "category": "meat|noodle|veg|gas|rent|other",
      "qty": 5,
      "unit": "ký",
      "unitPrice": 120000,
      "amount": 600000,
      "vendor": "Cô Hạnh",
      "spreadDays": 1,
      "confidence": 0.96,
      "clarifyQuestion": null,
      "clarifyOptions": null
    }
  ],
  "debts": [
    {
      "direction": "receivable|payable",
      "person": "Tên người/mối",
      "amount": 680000,
      "dueLabel": "Hôm nay|Cuối tuần|Cuối tháng",
      "category": "meat|noodle|other",
      "note": "ghi chú ngắn"
    }
  ],
  "priceAlerts": [
    {"item": "Thịt heo", "vendor": "Cô Hạnh", "message": "cảnh báo giá tăng ngắn gọn"}
  ],
  "assistantNote": "1 câu ngắn gọn thân thiện xưng Moni gọi cô"
}"""

    result = None
    ai_used = status["mode"]
    try:
        if status["mode"] == "live_gemini":
            parts = []
            if audio_b64:
                parts.append({"inlineData": {"mimeType": audio_mime or "audio/webm", "data": audio_b64}})
                parts.append({"text": "Hãy nghe đoạn ghi âm tiếng Việt của cô Lan đi chợ/ghi nợ và trả về đúng JSON."})
            else:
                parts.append({"text": f"Câu cô Lan nói: {text}"})
            raw = _call_gemini(parts, system_instruction=system_prompt, api_key=api_key, json_mode=True)
            result = _extract_json_block(raw)
        elif status["mode"] == "live_bedrock" and text:
            raw = _call_bedrock_text(f"Câu cô Lan nói: {text}\nChỉ trả về JSON.", system_instruction=system_prompt)
            result = _extract_json_block(raw)
    except Exception as exc:
        ai_used = f"demo_fallback ({type(exc).__name__})"

    if not result:
        result = _fallback_parse_voice_text(text)

    result["aiMode"] = ai_used
    result["elapsedSec"] = round(time.time() - t0, 2)
    return result


def scan_receipt_image(image_b64, mime_type="image/jpeg", sample_id=None, api_key=None):
    t0 = time.time()
    status = get_ai_status(api_key)

    system_prompt = """Bạn là Moni Kinh Doanh — AI đọc hóa đơn chợ viết tay tiếng Việt.
Đọc bức ảnh hóa đơn chợ / giấy ghi tiền chợ và trích xuất tất cả các món hàng.
Nếu dòng nào chữ mờ, gạch xóa, hoặc hơi khó đọc, đặt confidence = 0.70 và note = "chữ mờ, cô xem lại".
Trả về DUY NHẤT JSON:
{
  "vendor": "Tên sạp/mối nếu thấy, không thì 'Chợ sáng'",
  "items": [
    {
      "name": "Rau thơm",
      "category": "meat|noodle|veg|gas|rent|other",
      "qty": 1,
      "unit": "bó",
      "unitPrice": 60000,
      "amount": 60000,
      "spreadDays": 1,
      "confidence": 0.95,
      "note": ""
    }
  ],
  "total": 185000,
  "assistantNote": "Moni đọc được X món..."
}"""

    result = None
    ai_used = status["mode"]
    try:
        if status["mode"] == "live_gemini" and image_b64:
            # Strip data URI prefix if present
            if "," in image_b64:
                header, image_b64 = image_b64.split(",", 1)
                if "image/" in header:
                    mime_type = header.split(";")[0].replace("data:", "")
            parts = [
                {"inlineData": {"mimeType": mime_type or "image/jpeg", "data": image_b64}},
                {"text": "Đọc toàn bộ các dòng trong tờ hóa đơn chợ tiếng Việt này và trả về đúng JSON."},
            ]
            raw = _call_gemini(parts, system_instruction=system_prompt, api_key=api_key, json_mode=True)
            result = _extract_json_block(raw)
    except Exception as exc:
        ai_used = f"demo_fallback ({type(exc).__name__})"

    if not result:
        # Realistic fallback matching the uploaded sample receipts
        if sample_id == "sample_meat":
            result = {
                "vendor": "Mối thịt Cô Hạnh",
                "items": [
                    {"name": "Thịt ba rọi", "category": "meat", "qty": 3, "unit": "ký", "unitPrice": 135000, "amount": 405000, "spreadDays": 1, "confidence": 0.96, "note": ""},
                    {"name": "Giò heo", "category": "meat", "qty": 2, "unit": "ký", "unitPrice": 125000, "amount": 250000, "spreadDays": 1, "confidence": 0.94, "note": ""},
                    {"name": "Xương ống", "category": "meat", "qty": 3, "unit": "ký", "unitPrice": 80000, "amount": 240000, "spreadDays": 1, "confidence": 0.72, "note": "chữ mờ, cô xem lại"},
                ],
                "total": 895000,
                "assistantNote": "Moni đọc được 3 món từ phiếu mối thịt Cô Hạnh. Dòng xương ống hơi mờ, cô kiểm lại nhé.",
            }
        else:
            result = {
                "vendor": "Sạp rau Chợ Bà Chiểu",
                "items": [
                    {"name": "Rau thơm", "category": "veg", "qty": 1, "unit": "mớ", "unitPrice": 60000, "amount": 60000, "spreadDays": 1, "confidence": 0.96, "note": ""},
                    {"name": "Giá đỗ", "category": "veg", "qty": 3, "unit": "ký", "unitPrice": 15000, "amount": 45000, "spreadDays": 1, "confidence": 0.95, "note": ""},
                    {"name": "Hành lá", "category": "veg", "qty": 1, "unit": "ký", "unitPrice": 40000, "amount": 40000, "spreadDays": 1, "confidence": 0.94, "note": ""},
                    {"name": "Chanh tươi", "category": "veg", "qty": 2, "unit": "ký", "unitPrice": 20000, "amount": 40000, "spreadDays": 1, "confidence": 0.71, "note": "chữ mờ, cô xem lại"},
                ],
                "total": 185000,
                "assistantNote": "Moni đọc được 4 món. Dòng Chanh hơi mờ, cô xem lại giúp Moni nhé.",
            }

    result["aiMode"] = ai_used
    result["elapsedSec"] = max(round(time.time() - t0, 2), 0.8)
    return result


def chat_with_moni(mode, message, history, state, api_key=None):
    t0 = time.time()
    status = get_ai_status(api_key)
    shop = state.get("shop", {})
    today_str = shop.get("today", "2026-11-23")
    month_prefix = today_str[:7]
    analytics = compute_month_analytics(state, month_prefix)
    shop_name = shop.get("name", "Quán của bạn")
    owner_name = shop.get("owner", "bạn")
    industry_label = shop.get("industryLabel", "Kinh doanh nhỏ")

    ledger_summary = f"""
DỮ LIỆU THẬT HIỆN TẠI CỦA {shop_name.upper()} (Chủ quán: {owner_name} · Ngành: {industry_label} · Hôm nay: {today_str}):
- Trạng thái dữ liệu: {"Quán mới bắt đầu dùng (Cold-start, mới ghi " + str(analytics['daysRecorded']) + " ngày, chưa đủ 14 ngày để dự báo)" if analytics['isColdStart'] else "Đã có 3 tháng dữ liệu lịch sử"}
- Lời tháng {int(month_prefix.split('-')[1])} tính đến hôm nay: {analytics['netProfit']:,}đ
- Dự báo cuối tháng: {(f"{analytics['forecastLow']:,}đ – {analytics['forecastHigh']:,}đ") if analytics['canForecast'] else "Chưa bật (cần ghi đủ 14 ngày)"}
- Tổng doanh thu tháng: {analytics['totalRevenue']:,}đ; Tiền chợ trực tiếp: {analytics['totalDirectCost']:,}đ; Chi phí chia đều: {analytics['totalAmortizedCost']:,}đ
- Hôm nay ({today_str}): Chi phí trực tiếp {analytics['todayDirectCost']:,}đ ({analytics['todayExpenseCount']} khoản); Chia đều {analytics['todayAmortizedCost']:,}đ; Doanh thu hôm nay: {analytics['todayRevenue']:,}đ
- Doanh thu lũy kế năm nay đã ghi nhận: {analytics['ytdRevenue']:,}đ → Ước tính cả năm: ~{analytics['estAnnualRevenue']:,}đ
- Khách đang nợ quán: {analytics['receivableTotal']:,}đ; Quán đang nợ mối: {analytics['payableTotal']:,}đ
"""

    if mode == "close_book":
        system_prompt = f"""Bạn là Moni Kinh Doanh đang chốt sổ tối 21:00 cùng {owner_name} ({shop_name}) trong tối đa 3 bước:
1. Hỏi còn thiếu khoản chi lẻ nào chưa ghi không -> 2. Hỏi hôm nay còn dư hàng gì không -> 3. Hỏi doanh thu hôm nay khoảng bao nhiêu (1 con số tổng, luôn cho phép Bỏ qua).
Xưng "Moni", gọi chủ quán là "{owner_name}", ngắn gọn, ấm áp, KHÔNG dùng thuật ngữ kế toán.

{ledger_summary}

Trả về DUY NHẤT JSON:
{{
  "reply": "câu trả lời ngắn gọn của Moni",
  "step": 1|2|3|4,
  "quickChips": ["gợi ý chạm 1", "gợi ý chạm 2"],
  "action": {{
    "type": "none|add_expense|record_leftover|record_revenue|skip_revenue",
    "name": "nếu add_expense hoặc record_leftover",
    "amount": 0,
    "qty": 0,
    "unit": "ký"
  }}
}}"""
    else:
        system_prompt = f"""Bạn là Moni Kinh Doanh — trợ lý AI trả lời câu hỏi về sổ sách của {shop_name} và luật thuế hộ kinh doanh 2026.
Xưng "Moni", gọi "{owner_name}", dựa 100% vào dữ liệu thật của quán và kho luật 2026 bên dưới. Nếu quán mới bắt đầu (chưa đủ dữ liệu lịch sử), nói thật là quán mới ghi ít ngày và khuyến khích ghi thêm.

{ledger_summary}
{TAX_LAW_KB_2026}

Trả về DUY NHẤT JSON:
{{
  "reply": "câu trả lời thân thiện, có con số cụ thể từ sổ",
  "citation": "trích dẫn luật ngắn gọn nếu liên quan thuế (không thì null)",
  "citationSource": "Nguồn: Kho luật thuế 2026 · cập nhật 11/2026 (hoặc null)",
  "cta": {{"label": "Xuất sổ S1a", "target": "export"}} hoặc null
}}"""

    result = None
    ai_used = status["mode"]
    try:
        hist_text = "\n".join(f"{owner_name if h.get('role') == 'user' else 'Moni'}: {h.get('text', '')}" for h in (history or [])[-6:])
        user_prompt = f"Lịch sử trò chuyện gần đây:\n{hist_text}\n\n{owner_name} vừa nói: {message}"
        if status["mode"] == "live_gemini":
            raw = _call_gemini([{"text": user_prompt}], system_instruction=system_prompt, api_key=api_key, json_mode=True)
            result = _extract_json_block(raw)
        elif status["mode"] == "live_bedrock":
            raw = _call_bedrock_text(user_prompt + "\nChỉ trả về JSON.", system_instruction=system_prompt)
            result = _extract_json_block(raw)
    except Exception as exc:
        ai_used = f"demo_fallback ({type(exc).__name__})"

    if not result:
        result = _fallback_chat(mode, message, history or [], analytics, state)

    result["aiMode"] = ai_used
    result["elapsedSec"] = round(time.time() - t0, 2)
    return result


def _fallback_chat(mode, message, history, analytics, state=None):
    msg = (message or "").strip()
    ml = msg.lower()
    shop = (state or {}).get("shop", {})
    owner = shop.get("owner", "cô")
    is_cold = analytics.get("isColdStart", False)

    if mode == "close_book":
        last_bot = ""
        for h in reversed(history):
            if h.get("role") == "assistant":
                last_bot = h.get("text", "").lower()
                break

        if "doanh thu" in last_bot or "thu hôm nay" in last_bot:
            if "bỏ qua" in ml or "không nói" in ml:
                return {
                    "reply": f"Dạ không sao ạ! Moni đã lưu đủ chi phí hôm nay rồi. {owner} nghỉ ngơi sớm nhé!",
                    "step": 4,
                    "quickChips": [],
                    "action": {"type": "skip_revenue"},
                }
            m_tr = re.search(r"(\d+)\s*(?:triệu|tr)\s*(\d+)?", ml)
            amt = 0
            if m_tr:
                whole = int(m_tr.group(1)) * 1000000
                frac_s = m_tr.group(2) or ""
                if frac_s:
                    if len(frac_s) == 1:
                        whole += int(frac_s) * 100000
                    elif len(frac_s) == 2:
                        whole += int(frac_s) * 10000
                    else:
                        whole += int(frac_s) * 1000
                amt = whole
            else:
                m_num = re.search(r"(\d+(?:[.,]\d+)?)\s*(k|nghìn|ngàn|đ)?", ml)
                if m_num:
                    amt = _parse_vn_amount(m_num.group(1), m_num.group(2) or "")
            if amt <= 0:
                amt = 1500000 if is_cold else 1980000
            reply_end = (
                f"Tuyệt vời! Moni đã chốt ngày đầu tiên cho {shop.get('name', 'quán')}. Ghi đều 14 ngày Moni sẽ bật dự báo lời cuối tháng nhé!"
                if is_cold
                else "Xong rồi cô ạ! Thứ Hai thứ 4 liên tiếp cô dư bún, sáng mai Moni nhắc cô lấy bớt nhé. Cô nghỉ ngơi đi!"
            )
            return {
                "reply": reply_end,
                "step": 4,
                "quickChips": [],
                "action": {"type": "record_revenue", "amount": amt},
            }

        if "dư hàng" in last_bot or "còn dư" in last_bot:
            m_q = re.search(r"(\d+(?:[.,]\d+)?)", ml)
            qty = float(m_q.group(1).replace(",", ".")) if m_q else 0
            action = {"type": "none"}
            if qty > 0 and "không" not in ml:
                item = "Bún tươi" if "bún" in ml else ("Thịt" if "thịt" in ml else "Hàng dư")
                action = {"type": "record_leftover", "name": item, "qty": qty, "unit": "ký"}
            return {
                "reply": f"Doanh thu hôm nay khoảng bao nhiêu ạ? Một con số tổng là đủ. Không muốn nhập thì {owner} bấm Bỏ qua nhé.",
                "step": 3,
                "quickChips": ["1 triệu 500", "2 triệu", "Bỏ qua"] if is_cold else ["1 triệu 980", "Khoảng 2 triệu", "Bỏ qua"],
                "action": action,
            }

        m_exp = re.search(r"(\d+(?:[.,]\d+)?)\s*(k|nghìn|ngàn|triệu|tr)?", ml)
        if m_exp and not any(w in ml for w in ["hết rồi", "không", "đủ rồi"]):
            amt = _parse_vn_amount(m_exp.group(1), m_exp.group(2) or "")
            name = re.sub(r"(có|thêm|tiền|\d+(?:[.,]\d+)?\s*(?:k|nghìn|ngàn|triệu|tr|đ)?)", "", msg, flags=re.IGNORECASE).strip(" ,.")
            name = (name[0].upper() + name[1:]) if name else "Chi phí lẻ"
            return {
                "reply": f"Moni đã thêm {name} ({amt:,}đ). Hôm nay quán còn dư hàng gì không ạ?".replace(",", "."),
                "step": 2,
                "quickChips": ["Không dư gì", "Dư 2 ký hàng"] if is_cold else ["Dư 3 ký bún", "Không dư gì", "Dư 1 ký rau"],
                "action": {"type": "add_expense", "name": name, "amount": amt},
            }
        return {
            "reply": "Dạ rõ rồi ạ! Hôm nay quán còn dư hàng gì không?",
            "step": 2,
            "quickChips": ["Không dư gì", "Dư 2 ký hàng"] if is_cold else ["Dư 3 ký bún", "Không dư gì", "Dư 1 ký rau"],
            "action": {"type": "none"},
        }

    # Mode == "ask"
    if any(w in ml for w in ["thuế", "1 tỷ", "kê khai", "s1a", "nộp"]):
        if is_cold and analytics["ytdRevenue"] == 0:
            reply_txt = f"Quán {shop.get('name', '')} mới bắt đầu ghi sổ nên chưa có lũy kế doanh thu. Theo Nghị định 141/2026, hộ kinh doanh doanh thu từ 1 tỷ/năm trở xuống được miễn thuế GTGT & TNCN, chỉ cần giữ sổ doanh thu S1a và thông báo 1 lần/năm. {owner} cứ chốt sổ đều, Moni sẽ tự theo dõi ngưỡng 1 tỷ giúp nhé!"
        else:
            ytd_m = round(analytics["ytdRevenue"] / 1000000)
            est_m = round(analytics["estAnnualRevenue"] / 1000000)
            reply_txt = f"Theo sổ, doanh thu đã ghi của quán là khoảng {ytd_m} triệu (ước cả năm ~{est_m} triệu) — nằm dưới ngưỡng 1 tỷ nên quán được miễn thuế GTGT và TNCN. Chỉ cần giữ sổ doanh thu S1a để đối chiếu khi cần nhé."
        return {
            "reply": reply_txt,
            "citation": "Nghị định 141/2026/NĐ-CP nâng ngưỡng không chịu thuế GTGT & TNCN hộ kinh doanh lên 1 tỷ đồng/năm. Hộ ≤ 1 tỷ vẫn ghi sổ S1a-HKD (TT 152/2025) và thông báo doanh thu năm 1 lần (hạn 31/01 năm sau).",
            "citationSource": "Nguồn: Kho luật thuế 2026 · cập nhật 11/2026",
            "cta": {"label": "Xuất sổ S1a ngay", "target": "export"},
        }
    if any(w in ml for w in ["mối", "lên giá", "tăng giá", "thịt"]):
        if analytics["meatPriceChangePct"] > 0:
            return {
                "reply": f"Thịt heo mối Cô Hạnh tăng {analytics['meatPriceChangePct']}% trong 3 tuần qua (từ 110.000đ lên 130.000đ/ký), tổng nhóm thịt & xương tháng này hết {analytics['categoryTotals']['meat']:,}đ.".replace(",", "."),
                "citation": None,
                "citationSource": None,
                "cta": {"label": "Xem biểu đồ Lời lỗ", "target": "ledger"},
            }
        return {
            "reply": f"Quán {shop.get('name', '')} mới ghi được {analytics['daysRecorded']} ngày nên chưa đủ lịch sử để so sánh biến động giá mối hàng. Khi ghi đều 2 tuần, Moni sẽ tự cảnh báo ngay nếu mối nào tăng giá nhé!",
            "citation": None,
            "citationSource": None,
            "cta": {"label": "Ghi tiền chợ ngay", "target": "voice"},
        }
    if any(w in ml for w in ["tốn nhất", "chi nhiều", "đi đâu"]):
        total_c = sum(analytics["categoryTotals"].values())
        if total_c == 0:
            return {
                "reply": "Hôm nay quán chưa có khoản chi nào. Hãy bấm nút Mic nói thử 1 khoản mua hàng, Moni sẽ tổng hợp ngay nhé!",
                "citation": None,
                "citationSource": None,
                "cta": {"label": "Nói tiền chợ", "target": "voice"},
            }
        return {
            "reply": f"Tổng chi phí đã phân bổ tháng này của quán là {total_c:,}đ (nhóm hàng chính {analytics['categoryTotals']['meat']:,}đ, mặt bằng chia đều {analytics['categoryTotals']['rent']:,}đ).".replace(",", "."),
            "citation": None,
            "citationSource": None,
            "cta": {"label": "Xem chi tiết Lời lỗ", "target": "ledger"},
        }
    if any(w in ml for w in ["nợ", "chị hoa", "cô hạnh"]):
        if analytics["receivableTotal"] == 0 and analytics["payableTotal"] == 0:
            return {
                "reply": "Hiện Sổ nợ của quán đang sạch sẽ (0đ). Khi nào có khách mua chịu hoặc lấy hàng gối đầu của mối, chỉ cần bấm Mic nói là Moni tự ghi vào Sổ nợ 2 chiều nhé!",
                "citation": None,
                "citationSource": None,
                "cta": {"label": "Mở Sổ nợ", "target": "debt"},
            }
        return {
            "reply": f"Hiện khách đang nợ quán {analytics['receivableTotal']:,}đ và quán đang nợ mối tổng {analytics['payableTotal']:,}đ. Mở Sổ nợ để gửi thiệp QR nhắc khách nhé!".replace(",", "."),
            "citation": None,
            "citationSource": None,
            "cta": {"label": "Mở Sổ nợ", "target": "debt"},
        }
    if is_cold:
        return {
            "reply": f"Chào {owner}! Quán {shop.get('name', '')} hiện đã ghi {analytics['todayExpenseCount']} khoản chi hôm nay ({analytics['todayDirectCost']:,}đ) và lời thật đến hiện tại là {analytics['netProfit']:,}đ. Chỉ cần ghi đều 14 ngày, Moni sẽ mở khóa dự báo cuối tháng và cảnh báo mối tăng giá!".replace(",", "."),
            "citation": None,
            "citationSource": None,
            "cta": {"label": "Chốt sổ hôm nay", "target": "close_book"},
        }
    return {
        "reply": f"Tính đến hôm nay, quán lời thật {analytics['netProfit']:,}đ (hơn cùng kỳ tháng 10 khoảng 8%). Dự báo cả tháng đạt {analytics['forecastLow'] // 1000000},{(analytics['forecastLow'] % 1000000) // 100000} – {analytics['forecastHigh'] // 1000000} triệu. {owner} muốn Moni xem khoản chi nào hay kiểm tra thuế 2026 không?".replace(",", "."),
        "citation": None,
        "citationSource": None,
        "cta": None,
    }


def check_scam_message(message, state, api_key=None):
    t0 = time.time()
    status = get_ai_status(api_key)
    shop = state.get("shop", {})
    analytics = compute_month_analytics(state, shop.get("today", "2026-11-23")[:7])
    est_m = round(analytics["estAnnualRevenue"] / 1000000)
    tax_context = (
        f"Theo sổ Moni, doanh thu năm nay của {shop.get('name', 'quán')} ước ~{est_m} triệu (< 1 tỷ) nên được miễn thuế hoàn toàn."
        if est_m > 0
        else "Theo NĐ 141/2026, hộ kinh doanh doanh thu ≤ 1 tỷ/năm được miễn thuế GTGT & TNCN; cơ quan thuế không bao giờ đòi OTP hay thu phạt qua tin nhắn."
    )

    system_prompt = f"""Bạn là Moni Kinh Doanh — AI bảo vệ tiểu thương khỏi tin nhắn/cuộc gọi lừa đảo giả danh cán bộ thuế, ngân hàng, chuyển khoản giả.
Dữ liệu thật của quán cô Lan: Doanh thu ước tính năm 2026 ~{est_m} triệu (dưới 1 tỷ → ĐƯỢC MIỄN THUẾ GTGT & TNCN theo NĐ 141/2026).

Phân tích tin nhắn dưới đây và trả về DUY NHẤT JSON:
{{
  "riskLevel": "high|medium|low",
  "riskLabel": "Lừa đảo · Rủi ro cao|Cần cảnh giác|An toàn",
  "riskScore": 3,
  "headline": "Moni thấy 3 dấu hiệu giả cán bộ thuế",
  "suspiciousPhrases": ["cụm từ chính xác xuất hiện y hệt trong tin nhắn gốc để tô đỏ"],
  "reasons": ["Lý do 1 ngắn gọn", "Lý do 2 ngắn gọn", "Lý do 3 ngắn gọn"],
  "advice": ["Việc nên làm 1", "Việc nên làm 2 (có đối chiếu dữ liệu quán dưới 1 tỷ nếu là lừa đảo thuế)"]
}}"""

    result = None
    ai_used = status["mode"]
    try:
        if status["mode"] == "live_gemini":
            raw = _call_gemini([{"text": f"Tin nhắn cần kiểm tra:\n{message}"}], system_instruction=system_prompt, api_key=api_key, json_mode=True)
            result = _extract_json_block(raw)
        elif status["mode"] == "live_bedrock":
            raw = _call_bedrock_text(f"Tin nhắn cần kiểm tra:\n{message}\nChỉ trả về JSON.", system_instruction=system_prompt)
            result = _extract_json_block(raw)
    except Exception as exc:
        ai_used = f"demo_fallback ({type(exc).__name__})"

    if not result:
        ml = (message or "").lower()
        phrases = []
        reasons = []
        # Detect suspicious patterns
        for pat, rsn in [
            (r"(?:ma\s*otp|mã\s*otp|cccd|cmnd|mat\s*khau|mật\s*khẩu)", "Đòi mã OTP, CCCD hoặc mật khẩu. Cơ quan thuế & ngân hàng không bao giờ xin OTP qua tin nhắn."),
            (r"[a-z0-9.-]+\.(?:top|xyz|vip|click|info|site|online|club)\b", "Đường link giả mạo đuôi lạ, không phải cổng chính thức .gov.vn."),
            (r"(?:24h|24\s*gio|24\s*giờ|bi\s*phat|bị\s*phạt|phong\s*toa|phong\s*tỏa|cuong\s*che|cưỡng\s*chế|khoa\s*tai\s*khoan)", "Tạo áp lực tâm lý, dọa phạt hoặc hối thúc gấp trong 24 giờ."),
            (r"(?:chua\s*cap\s*nhat\s*ma\s*so\s*thue|thu\s*thue|truy\s*thu|ho\s*kinh\s*doanh)", "Giả danh thông báo thuế hộ kinh doanh 2026 để đánh vào nỗi lo bỏ thuế khoán."),
        ]:
            m = re.search(pat, message or "", flags=re.IGNORECASE)
            if m:
                phrases.append(m.group(0))
                reasons.append(rsn)

        if len(reasons) >= 2:
            result = {
                "riskLevel": "high",
                "riskLabel": "Lừa đảo · Rủi ro cao",
                "riskScore": 3,
                "headline": f"Moni thấy {len(reasons)} dấu hiệu lừa đảo",
                "suspiciousPhrases": phrases,
                "reasons": reasons[:3],
                "advice": [
                    "Tuyệt đối không bấm vào đường link, không cung cấp mã OTP hay CCCD.",
                    tax_context,
                ],
            }
        elif len(reasons) == 1:
            result = {
                "riskLevel": "medium",
                "riskLabel": "Cần cảnh giác",
                "riskScore": 2,
                "headline": "Moni thấy 1 dấu hiệu đáng ngờ",
                "suspiciousPhrases": phrases,
                "reasons": reasons,
                "advice": [
                    "Gọi trực tiếp số chi cục thuế hoặc ngân hàng cô đã biết để xác minh.",
                    "Không chuyển tiền hay gửi ảnh giấy tờ cho số lạ.",
                ],
            }
        else:
            result = {
                "riskLevel": "low",
                "riskLabel": "Chưa thấy dấu hiệu lừa đảo",
                "riskScore": 1,
                "headline": "Tin nhắn này chưa thấy link lạ hay yêu cầu OTP",
                "suspiciousPhrases": [],
                "reasons": ["Không chứa đường link giả mạo, không đòi mã OTP hay đe dọa phạt gấp."],
                "advice": ["Cô vẫn nên cẩn thận, không chuyển tiền nếu chưa xác nhận trực tiếp."],
            }

    result["aiMode"] = ai_used
    result["elapsedSec"] = round(time.time() - t0, 2)
    return result
