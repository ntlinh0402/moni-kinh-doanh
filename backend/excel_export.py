"""
Pure-Python real Microsoft Excel (.xlsx) workbook generator using stdlib zipfile.
Generates a genuine 3-sheet .xlsx file:
  1. So_S1a_HKD (Official Mẫu số S1a-HKD per Thông tư 152/2025/TT-BTC)
  2. Chi_Phi_Tung_Khoan (Itemized market & operating costs + Smart Cost Spreading)
  3. Tong_Hop_Loi_Thang (Monthly P&L Summary & Daily Profit Ledger)
Zero external dependencies — works identically locally and on Vercel Python Serverless!
"""
import io
import zipfile
from xml.sax.saxutils import escape

from .analytics import compute_month_analytics


def _col_letter(idx):
    """1-indexed column number to Excel column letters (1 -> A, 27 -> AA)."""
    res = ""
    while idx > 0:
        idx, rem = divmod(idx - 1, 26)
        res = chr(65 + rem) + res
    return res


def _build_sheet_xml(rows, col_widths=None):
    """
    rows: list of list of cells. Each cell is either:
      - tuple (value, style_id) where style_id: 0=normal, 1=bold, 2=header_pink, 3=header_green, 4=currency, 5=currency_bold, 6=title
      - plain str/int/float
    """
    cols_xml = ""
    if col_widths:
        cols = []
        for i, w in enumerate(col_widths, start=1):
            cols.append(f'<col min="{i}" max="{i}" width="{w}" customWidth="1"/>')
        cols_xml = f"<cols>{''.join(cols)}</cols>"

    sheet_rows = []
    for r_idx, row in enumerate(rows, start=1):
        cells_xml = []
        for c_idx, cell in enumerate(row, start=1):
            if isinstance(cell, tuple):
                val, style = cell
            else:
                val, style = cell, 0
            ref = f"{_col_letter(c_idx)}{r_idx}"
            if val is None or val == "":
                continue
            if isinstance(val, (int, float)):
                cells_xml.append(f'<c r="{ref}" s="{style}"><v>{val}</v></c>')
            else:
                txt = escape(str(val))
                cells_xml.append(f'<c r="{ref}" t="inlineStr" s="{style}"><is><t>{txt}</t></is></c>')
        sheet_rows.append(f'<row r="{r_idx}">{"".join(cells_xml)}</row>')

    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f"{cols_xml}"
        f'<sheetData>{"".join(sheet_rows)}</sheetData>'
        "</worksheet>"
    )


def build_excel_bytes(state, month_prefix="2026-11", include_s1a=True, include_expenses=True, include_summary=True):
    analytics = compute_month_analytics(state, month_prefix)
    shop = state.get("shop", {})
    shop_name = shop.get("name", "Quán bún cô Lan")
    location = shop.get("location", "Chợ Bà Chiểu · Sạp 42")
    y, m = month_prefix.split("-")

    sheets = []

    if include_s1a:
        s1a_rows = [
            [(f"HỘ KINH DOANH: {shop_name.upper()}", 1)],
            [(f"Địa chỉ: {location}", 0)],
            [("SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ (MẪU SỐ S1a-HKD)", 6)],
            [(f"Ban hành kèm theo Thông tư 152/2025/TT-BTC · Kỳ: Tháng {int(m)}/{y}", 0)],
            [],
            [("Ngày", 3), ("Chứng từ / Nguồn", 3), ("Diễn giải doanh thu", 3), ("Số tiền (VNĐ)", 3)],
        ]
        revs = [r for r in state.get("revenues", []) if r["date"].startswith(month_prefix)]
        revs.sort(key=lambda x: x["date"])
        total_s1a = 0
        for r in revs:
            dd = r["date"].split("-")
            d_fmt = f"{dd[2]}/{dd[1]}/{dd[0]}"
            src = "Tự ghi cuối ngày" if r.get("source") == "self_reported" else "Đồng bộ MoMo QR"
            amt = int(r["amount"])
            total_s1a += amt
            s1a_rows.append([(d_fmt, 0), (src, 0), (r.get("note", "Bán bún"), 0), (amt, 4)])
        s1a_rows.append([("", 1), ("", 1), ("TỔNG CỘNG DOANH THU THÁNG", 1), (total_s1a, 5)])
        s1a_rows.append([])
        s1a_rows.append([("Ghi chú: File do Moni Kinh Doanh tổng hợp và lưu trên máy chủ quán, không tự động nộp.", 0)])
        sheets.append(("So_S1a_HKD", _build_sheet_xml(s1a_rows, [14, 22, 34, 20])))

    if include_expenses:
        exp_rows = [
            [(f"CHI TIẾT CHI PHÍ THÁNG {int(m)}/{y} — {shop_name.upper()}", 6)],
            [],
            [("Ngày", 2), ("Tên khoản chi", 2), ("Nhóm", 2), ("SL", 2), ("ĐVT", 2), ("Số tiền (VNĐ)", 2), ("Mối hàng", 2), ("Chia đều (ngày)", 2), ("Nguồn ghi", 2)],
        ]
        cat_map = {"meat": "Thịt & xương", "noodle": "Bún tươi", "veg": "Rau & gia vị", "gas": "Gas / Điện nước", "rent": "Mặt bằng", "other": "Khác"}
        src_map = {"voice": "Giọng nói AI", "receipt": "Chụp hóa đơn AI", "momo_auto": "Tự vào từ MoMo", "manual": "Nhập tay"}
        exps = [e for e in state.get("expenses", []) if e["date"].startswith(month_prefix)]
        exps.sort(key=lambda x: x["date"])
        total_exp = 0
        for e in exps:
            dd = e["date"].split("-")
            d_fmt = f"{dd[2]}/{dd[1]}"
            amt = int(e["amount"])
            total_exp += amt
            exp_rows.append([
                (d_fmt, 0),
                (e.get("name", ""), 0),
                (cat_map.get(e.get("category", "other"), "Khác"), 0),
                (e.get("qty", 1), 0),
                (e.get("unit", "lần"), 0),
                (amt, 4),
                (e.get("vendor", ""), 0),
                (int(e.get("spreadDays", 1)), 0),
                (src_map.get(e.get("source", "voice"), "Moni AI"), 0),
            ])
        exp_rows.append([("", 1), ("TỔNG CHI PHÁT SINH TRONG THÁNG", 1), ("", 0), ("", 0), ("", 0), (total_exp, 5)])
        sheets.append(("Chi_Phi_Tung_Khoan", _build_sheet_xml(exp_rows, [10, 28, 16, 8, 10, 18, 20, 16, 18])))

    if include_summary:
        sum_rows = [
            [(f"TỔNG HỢP LỜI LỖ THÁNG {int(m)}/{y} — {shop_name.upper()}", 6)],
            [],
            [("Chỉ tiêu", 2), ("Giá trị (VNĐ)", 2)],
            [("Tổng doanh thu đã chốt", 0), (analytics["totalRevenue"], 4)],
            [("Tiền chợ & nguyên liệu trực tiếp", 0), (-analytics["totalDirectCost"], 4)],
            [("Chi phí chia đều (mặt bằng, gas)", 0), (-analytics["totalAmortizedCost"], 4)],
            [("LỜI THẬT TÍNH ĐẾN HÔM NAY", 1), (analytics["netProfit"], 5)],
            [("Dự báo lời cả tháng (thấp)", 0), (analytics["forecastLow"], 4)],
            [("Dự báo lời cả tháng (cao)", 0), (analytics["forecastHigh"], 4)],
            [],
            [("CHI TIẾT LỜI LỖ THEO NGÀY", 1)],
            [("Ngày", 3), ("Doanh thu", 3), ("Tiền chợ", 3), ("Chia đều", 3), ("Lời thật", 3), ("Ghi chú", 3)],
        ]
        for day in analytics["dailySeries"]:
            if not day["isForecast"] and day["revenue"] > 0:
                dd = day["date"].split("-")
                sum_rows.append([
                    (f"{dd[2]}/{dd[1]}", 0),
                    (day["revenue"], 4),
                    (day["directCost"], 4),
                    (day["amortizedCost"], 4),
                    (day["profit"], 5),
                    ("Thứ Hai" if day["dow"] == 0 else "", 0),
                ])
        sheets.append(("Tong_Hop_Loi_Thang", _build_sheet_xml(sum_rows, [34, 20, 18, 16, 20, 18])))

    if not sheets:
        sheets.append(("Moni_Kinh_Doanh", _build_sheet_xml([[("Không có sheet nào được chọn", 1)]])))

    # Assemble OpenXML package
    styles_xml = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><name val="Arial"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font>
    <font><b/><sz val="14"/><color rgb="FFEB228B"/><name val="Arial"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEB228B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF059669"/></patternFill></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="7">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"/>
  </cellXfs>
</styleSheet>'''

    sheet_entries = []
    rel_entries = []
    override_entries = []
    for i, (name, _) in enumerate(sheets, start=1):
        sheet_entries.append(f'<sheet name="{escape(name)}" sheetId="{i}" r:id="rId{i}"/>')
        rel_entries.append(f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>')
        override_entries.append(f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>')

    rel_entries.append(f'<Relationship Id="rId{len(sheets)+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>')

    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        f'{"".join(override_entries)}'
        '</Types>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
        '</Relationships>'
    )
    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        f'<sheets>{"".join(sheet_entries)}</sheets>'
        '</workbook>'
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        f'{"".join(rel_entries)}'
        '</Relationships>'
    )

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", root_rels)
        z.writestr("xl/workbook.xml", workbook_xml)
        z.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
        z.writestr("xl/styles.xml", styles_xml)
        for i, (_, xml_str) in enumerate(sheets, start=1):
            z.writestr(f"xl/worksheets/sheet{i}.xml", xml_str)
    return buf.getvalue()
