"""
Core ledger seed (90 days realistic data for Quán bún cô Lan)
AND blank cold-start state generator for brand-new merchants (any industry),
Smart Cost Spreading, Profit Analytics, Forecasting, and Cold-Start Guardrails.
"""
from datetime import date, timedelta

INDUSTRY_PROFILES = {
    "food": {
        "label": "Ăn uống (Bún, phở, cơm)",
        "defaultNote": "Bán đồ ăn",
        "voiceSamples": [
            "5 ký thịt 650, bún 150, đổi gas 450",
            "Rau thơm 60, giá đỗ 45, hành chanh 40",
            "Chị Hoa nợ 320 tiền cơm tuần này",
        ],
        "closeChips": ["Hết rồi", "Thêm tiền đá 30k", "Thêm rau hành 40k"],
        "leftoverChips": ["Dư 2 ký bún", "Không dư gì", "Dư 1 ký cơm"],
    },
    "cafe": {
        "label": "Cà phê / Trà sữa",
        "defaultNote": "Bán cà phê & đồ uống",
        "voiceSamples": [
            "Nhập 3 ký cà phê hạt 570, 2 thùng sữa tươi 640, ly nhựa 220",
            "Trà lài 180, đường cát 95, đá bi 40",
            "Nợ mối sữa Minh Anh 1 triệu 2 cuối tuần trả",
        ],
        "closeChips": ["Hết rồi", "Thêm đá bi 40k", "Thêm ống hút 35k"],
        "leftoverChips": ["Dư 1 bình trà sữa", "Không dư gì", "Dư 2 hộp topping"],
    },
    "grocery": {
        "label": "Tạp hóa / Bán lẻ",
        "defaultNote": "Bán hàng tạp hóa",
        "voiceSamples": [
            "Nhập 5 thùng nước ngọt 950, mì gói 480, tiền điện 850",
            "Bánh kẹo 620, dầu ăn 380, bọc nilon 50",
            "Chú Ba đầu ngõ mua chịu 280 cuối tháng trả",
        ],
        "closeChips": ["Hết rồi", "Thêm bọc nilon 40k", "Thêm nước đá 25k"],
        "leftoverChips": ["Không dư gì", "Hết 2 thùng nước suối", "Còn dư bánh mì"],
    },
    "market": {
        "label": "Sạp chợ / Trái cây",
        "defaultNote": "Bán hàng tại sạp",
        "voiceSamples": [
            "Lấy 30 ký cam 600, 15 ký xoài 450, tiền xe chở 80",
            "Túi bóng 50, đá ướp 30, tiền sạp 150",
            "Chị Mai lấy sỉ nợ 1 triệu 5 thứ Bảy trả",
        ],
        "closeChips": ["Hết rồi", "Thêm túi bóng 40k", "Thêm tiền gửi xe 20k"],
        "leftoverChips": ["Dư 3 ký cam", "Không dư gì", "Dư 2 ký xoài"],
    },
}


def generate_new_shop_state(
    shop_name="Quán mới của tôi",
    owner_name="Anh/Chị",
    industry="food",
    location="TP. Hồ Chí Minh",
    monthly_rent=0,
    phone="0909 000 000",
):
    """
    Create a clean Day-1 state for a brand-new customer who just opened Moni Kinh Doanh.
    No fake past sales, no fake debts — starts completely fresh with their own shop info
    and optional monthly fixed rent (auto-spread across 30 days).
    """
    today_d = date.today()
    today_str = today_d.isoformat()
    month_start = date(today_d.year, today_d.month, 1).isoformat()
    prof = INDUSTRY_PROFILES.get(industry, INDUSTRY_PROFILES["food"])

    expenses = []
    rent_val = int(monthly_rent or 0)
    if rent_val > 0:
        expenses.append({
            "id": "exp_init_rent",
            "date": month_start,
            "name": "Tiền mặt bằng hàng tháng",
            "category": "rent",
            "qty": 1,
            "unit": "tháng",
            "unitPrice": rent_val,
            "amount": rent_val,
            "vendor": "Chủ mặt bằng",
            "source": "manual",
            "spreadDays": 30,
            "confidence": 1.0,
        })

    return {
        "isDemoProfile": False,
        "shop": {
            "name": shop_name.strip() or "Quán mới của tôi",
            "owner": owner_name.strip() or "Bạn",
            "industry": industry if industry in INDUSTRY_PROFILES else "food",
            "industryLabel": prof["label"],
            "defaultNote": prof["defaultNote"],
            "location": location.strip() or "Việt Nam",
            "phone": phone.strip() or "0909 000 000",
            "annualRevenuePriorMonths": 0,
            "today": today_str,
        },
        "settings": {
            "largeFont": False,
            "syncQrRevenue": False,
            "remindCloseTime": "21:00",
            "hideMoney": False,
            "rentJarBalance": 0,
            "rentJarTarget": rent_val if rent_val > 0 else 5000000,
            "stockJarBalance": 0,
            "stockJarTarget": 3000000,
        },
        "expenses": expenses,
        "revenues": [],
        "leftovers": [],
        "debts": [],
        "personalTxs": [],
        "closedToday": False,
    }


def generate_seed_state():
    """
    Generate deterministic, realistic 3-month (Sept, Oct, Nov up to Mon 23/11/2026)
    ledger data for Quán bún cô Lan so judges can immediately inspect trends & forecasts.
    """
    today_str = "2026-11-23"
    today_d = date(2026, 11, 23)
    start_d = date(2026, 9, 1)

    expenses = []
    revenues = []
    leftovers = []

    exp_id = 1
    d = start_d
    while d <= today_d:
        ds = d.isoformat()
        dow = d.weekday()
        day_num = (d - start_d).days

        jitter = ((day_num * 37 + d.day * 13) % 11) - 5
        if dow == 0:
            rev = 1920000 + jitter * 18000
        elif dow >= 5:
            rev = 2580000 + jitter * 25000
        else:
            rev = 2210000 + jitter * 22000
        rev = int(round(rev / 10000) * 10000)

        if d < today_d:
            revenues.append({
                "id": f"rev_{ds}",
                "date": ds,
                "amount": rev,
                "note": "Bán bún",
                "source": "self_reported",
            })

        if d.day == 1:
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Tiền mặt bằng sạp 42",
                "category": "rent",
                "qty": 1,
                "unit": "tháng",
                "unitPrice": 6000000,
                "amount": 6000000,
                "vendor": "Ban quản lý chợ",
                "source": "momo_auto",
                "spreadDays": 30,
                "confidence": 1.0,
            })
            exp_id += 1

        if day_num % 15 == 8 and d < today_d:
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Đổi bình gas lớn",
                "category": "gas",
                "qty": 1,
                "unit": "bình",
                "unitPrice": 450000,
                "amount": 450000,
                "vendor": "Đại lý gas Minh",
                "source": "voice",
                "spreadDays": 15,
                "confidence": 0.98,
            })
            exp_id += 1

        if d < today_d:
            if d >= date(2026, 11, 2):
                weeks_up = (d - date(2026, 11, 2)).days // 7
                meat_price = 115000 + min(weeks_up, 3) * 5000
            else:
                meat_price = 110000
            meat_qty = 5 if dow < 5 else 6
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Thịt heo",
                "category": "meat",
                "qty": meat_qty,
                "unit": "ký",
                "unitPrice": meat_price,
                "amount": meat_qty * meat_price,
                "vendor": "Cô Hạnh",
                "source": "momo_auto" if dow % 2 == 0 else "voice",
                "spreadDays": 1,
                "confidence": 0.96,
            })
            exp_id += 1

            bone_amt = 280000 if dow < 5 else 340000
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Xương ống",
                "category": "meat",
                "qty": 4,
                "unit": "ký",
                "unitPrice": bone_amt // 4,
                "amount": bone_amt,
                "vendor": "Chú Tư",
                "source": "momo_auto",
                "spreadDays": 1,
                "confidence": 0.99,
            })
            exp_id += 1

            bun_qty = 14 if dow >= 5 else 10
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Bún tươi",
                "category": "noodle",
                "qty": bun_qty,
                "unit": "ký",
                "unitPrice": 15000,
                "amount": bun_qty * 15000,
                "vendor": "Lò bún Bà Năm",
                "source": "voice",
                "spreadDays": 1,
                "confidence": 0.95,
            })
            exp_id += 1

            veg_amt = 175000 if dow < 5 else 210000
            expenses.append({
                "id": f"exp_{exp_id}",
                "date": ds,
                "name": "Rau thơm, giá đỗ, hành chanh",
                "category": "veg",
                "qty": 1,
                "unit": "lần",
                "unitPrice": veg_amt,
                "amount": veg_amt,
                "vendor": "Chợ sáng",
                "source": "receipt",
                "spreadDays": 1,
                "confidence": 0.92,
            })
            exp_id += 1

            if dow == 0:
                leftovers.append({
                    "id": f"lo_{ds}",
                    "date": ds,
                    "item": "Bún tươi",
                    "qty": 3.0 if d.day != 2 else 2.8,
                    "unit": "ký",
                    "estimatedLoss": 45000,
                })
            elif dow in (2, 4):
                leftovers.append({
                    "id": f"lo_{ds}",
                    "date": ds,
                    "item": "Bún tươi",
                    "qty": 0.4,
                    "unit": "ký",
                    "estimatedLoss": 6000,
                })

        d += timedelta(days=1)

    today_items = [
        {
            "id": f"exp_{exp_id}",
            "date": today_str,
            "name": "Thịt heo",
            "category": "meat",
            "qty": 5,
            "unit": "ký",
            "unitPrice": 130000,
            "amount": 650000,
            "vendor": "Cô Hạnh",
            "source": "voice",
            "spreadDays": 1,
            "confidence": 0.97,
        },
        {
            "id": f"exp_{exp_id + 1}",
            "date": today_str,
            "name": "Xương ống",
            "category": "meat",
            "qty": 4,
            "unit": "ký",
            "unitPrice": 80000,
            "amount": 320000,
            "vendor": "Chú Tư",
            "source": "momo_auto",
            "spreadDays": 1,
            "confidence": 1.0,
        },
        {
            "id": f"exp_{exp_id + 2}",
            "date": today_str,
            "name": "Rau thơm, giá, hành, chanh",
            "category": "veg",
            "qty": 1,
            "unit": "lần",
            "unitPrice": 185000,
            "amount": 185000,
            "vendor": "Chợ sáng",
            "source": "receipt",
            "spreadDays": 1,
            "confidence": 0.91,
        },
        {
            "id": f"exp_{exp_id + 3}",
            "date": today_str,
            "name": "Bún tươi",
            "category": "noodle",
            "qty": 10,
            "unit": "ký",
            "unitPrice": 15000,
            "amount": 150000,
            "vendor": "Lò bún Bà Năm",
            "source": "voice",
            "spreadDays": 1,
            "confidence": 0.95,
        },
    ]
    expenses.extend(today_items)

    debts = [
        {
            "id": "debt_1",
            "direction": "receivable",
            "person": "Chị Hoa sạp vải",
            "phone": "0908 123 456",
            "amount": 680000,
            "note": "20 tô bún trưa tuần này (17/11 – 21/11)",
            "dueDate": "2026-11-23",
            "dueLabel": "Đến hạn hôm nay",
            "status": "due_today",
            "paid": False,
        },
        {
            "id": "debt_2",
            "direction": "receivable",
            "person": "Cô Bảy đặt bún đám",
            "phone": "0913 888 221",
            "amount": 420000,
            "note": "Đặt 12 phần bún đặc biệt",
            "dueDate": "2026-11-30",
            "dueLabel": "Hẹn cuối tháng",
            "status": "upcoming",
            "paid": False,
        },
        {
            "id": "debt_3",
            "direction": "receivable",
            "person": "Anh Tuấn xe ôm",
            "phone": "0937 441 902",
            "amount": 245000,
            "note": "7 bữa sáng",
            "dueDate": "2026-11-11",
            "dueLabel": "Quá hạn 12 ngày",
            "status": "overdue",
            "paid": False,
        },
        {
            "id": "debt_4",
            "direction": "payable",
            "person": "Cô Hạnh · thịt heo",
            "category": "meat",
            "phone": "0903 555 789",
            "amount": 3000000,
            "note": "Tiền thịt giao gối đầu tuần này",
            "dueDate": "2026-11-28",
            "dueLabel": "Thứ Bảy 28/11",
            "status": "upcoming",
            "paid": False,
            "momoStreak": [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1],
        },
        {
            "id": "debt_5",
            "direction": "payable",
            "person": "Lò bún Bà Năm",
            "category": "noodle",
            "phone": "0909 777 333",
            "amount": 1800000,
            "note": "Kết sổ bún tuần",
            "dueDate": "2026-11-29",
            "dueLabel": "Chủ Nhật 29/11",
            "status": "upcoming",
            "paid": False,
            "momoStreak": [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        },
    ]

    personal_txs = [
        {
            "id": "ptx_1",
            "date": "2026-11-22",
            "time": "21:14",
            "sender": "NGUYEN MINH TUAN",
            "note": "ck gui me",
            "amount": 5000000,
            "reason": None,
            "excluded": False,
        },
        {
            "id": "ptx_2",
            "date": "2026-11-18",
            "time": "19:40",
            "sender": "TRAN THI MAI",
            "note": "tra tien choi hui",
            "amount": 3000000,
            "reason": "Tiền hụi / vay mượn",
            "excluded": True,
        },
    ]

    return {
        "isDemoProfile": True,
        "shop": {
            "name": "Quán bún cô Lan",
            "owner": "Cô Lan",
            "industry": "food",
            "industryLabel": INDUSTRY_PROFILES["food"]["label"],
            "defaultNote": "Bán bún",
            "location": "Chợ Bà Chiểu · Sạp 42",
            "phone": "0900 000 123",
            "annualRevenuePriorMonths": 548000000,
            "today": today_str,
        },
        "settings": {
            "largeFont": False,
            "syncQrRevenue": False,
            "remindCloseTime": "21:00",
            "hideMoney": False,
            "rentJarBalance": 3600000,
            "rentJarTarget": 6000000,
            "stockJarBalance": 1400000,
            "stockJarTarget": 4000000,
        },
        "expenses": expenses,
        "revenues": revenues,
        "leftovers": leftovers,
        "debts": debts,
        "personalTxs": personal_txs,
        "closedToday": False,
    }


def _parse_date(s):
    y, m, d = s.split("-")
    return date(int(y), int(m), int(d))


def compute_daily_amortized_cost(expenses, target_date_str):
    td = _parse_date(target_date_str)
    direct = 0
    amortized = 0
    for e in expenses:
        ed = _parse_date(e["date"])
        spread = int(e.get("spreadDays", 1) or 1)
        if spread <= 1:
            if ed == td:
                direct += int(e["amount"])
        else:
            delta = (td - ed).days
            if 0 <= delta < spread:
                amortized += int(round(e["amount"] / spread))
    return direct, amortized


def compute_month_analytics(state, month_prefix=None):
    expenses = state.get("expenses", [])
    revenues = state.get("revenues", [])
    leftovers = state.get("leftovers", [])
    today_str = state.get("shop", {}).get("today", date.today().isoformat())
    today_d = _parse_date(today_str)

    if not month_prefix:
        month_prefix = today_str[:7]

    y, m = [int(x) for x in month_prefix.split("-")]
    days_in_month = 31 if m == 12 else (date(y, m + 1, 1) - date(y, m, 1)).days

    rev_by_day = {}
    for r in revenues:
        if r["date"].startswith(month_prefix):
            rev_by_day[r["date"]] = rev_by_day.get(r["date"], 0) + int(r["amount"])

    days_recorded_total = len({r["date"] for r in revenues} | {e["date"] for e in expenses if int(e.get("spreadDays", 1)) <= 1})
    can_forecast = len({r["date"] for r in revenues}) >= 14
    is_cold_start = not state.get("isDemoProfile", False) and days_recorded_total < 14

    daily_series = []
    total_rev = 0
    total_direct = 0
    total_amortized = 0
    actual_profits = []

    for day_idx in range(1, days_in_month + 1):
        d = date(y, m, day_idx)
        ds = d.isoformat()
        dow = d.weekday()
        is_future = d > today_d
        if not is_future:
            direct, amort = compute_daily_amortized_cost(expenses, ds)
            rev = rev_by_day.get(ds, 0)
            if rev > 0:
                profit = rev - direct - amort
                total_rev += rev
                total_direct += direct
                total_amortized += amort
                actual_profits.append(profit)
            else:
                profit = 0
            daily_series.append({
                "day": day_idx,
                "date": ds,
                "dow": dow,
                "revenue": rev,
                "directCost": direct,
                "amortizedCost": amort,
                "profit": profit,
                "isForecast": False,
                "isToday": ds == today_str,
            })
        else:
            est_p = 0
            if can_forecast and actual_profits:
                avg_p = int(sum(actual_profits) / len(actual_profits))
                factor = 0.72 if dow == 0 else (1.22 if dow >= 5 else 1.0)
                est_p = int(round((avg_p * factor) / 10000) * 10000)
            daily_series.append({
                "day": day_idx,
                "date": ds,
                "dow": dow,
                "revenue": 0,
                "directCost": 0,
                "amortizedCost": 0,
                "profit": est_p,
                "isForecast": True,
                "isToday": False,
            })

    net_profit = total_rev - total_direct - total_amortized
    if can_forecast:
        remaining_forecast = sum(x["profit"] for x in daily_series if x["isForecast"])
        if rev_by_day.get(today_str, 0) == 0:
            remaining_forecast += int(sum(actual_profits) / max(len(actual_profits), 1))
        forecast_mid = net_profit + remaining_forecast
        forecast_low = int(round((forecast_mid * 0.96) / 100000) * 100000)
        forecast_high = int(round((forecast_mid * 1.04) / 100000) * 100000)
    else:
        forecast_low = 0
        forecast_high = 0

    today_direct, today_amort = compute_daily_amortized_cost(expenses, today_str)
    today_rev = rev_by_day.get(today_str, 0)
    today_count = sum(1 for e in expenses if e["date"] == today_str and int(e.get("spreadDays", 1)) <= 1)
    today_momo_auto = sum(1 for e in expenses if e["date"] == today_str and e.get("source") == "momo_auto")

    cat_totals = {"meat": 0, "noodle": 0, "rent": 0, "veg": 0, "gas": 0, "other": 0}
    for e in expenses:
        spread = int(e.get("spreadDays", 1) or 1)
        cat = e.get("category", "other")
        if cat not in cat_totals:
            cat = "other"
        if spread <= 1:
            if e["date"].startswith(month_prefix):
                cat_totals[cat] += int(e["amount"])
        else:
            ed = _parse_date(e["date"])
            for day_idx in range(1, days_in_month + 1):
                cd = date(y, m, day_idx)
                if cd <= today_d and 0 <= (cd - ed).days < spread:
                    cat_totals[cat] += int(round(e["amount"] / spread))

    # Price hike only if we actually have prior month meat records
    oct_meat = [e["unitPrice"] for e in expenses if e.get("category") == "meat" and "thịt" in e.get("name", "").lower() and e["date"].startswith("2026-10") and e.get("unitPrice")]
    nov_meat = [e["unitPrice"] for e in expenses if e.get("category") == "meat" and "thịt" in e.get("name", "").lower() and e["date"].startswith("2026-11") and e.get("unitPrice")]
    meat_pct = 0
    if oct_meat and nov_meat:
        oct_avg = sum(oct_meat) / len(oct_meat)
        if oct_avg > 0:
            meat_pct = int(round(((nov_meat[-1] - oct_avg) / oct_avg) * 100))

    prior = int(state.get("shop", {}).get("annualRevenuePriorMonths", 0))
    all_recorded_rev = sum(int(r["amount"]) for r in revenues)
    ytd_revenue = prior + all_recorded_rev
    if prior > 0:
        est_annual_rev = int(round((ytd_revenue / 326.0 * 365.0) / 1000000) * 1000000)
    elif len(revenues) > 0:
        avg_daily_rev = all_recorded_rev / len(revenues)
        est_annual_rev = int(round((avg_daily_rev * 365.0) / 1000000) * 1000000)
    else:
        est_annual_rev = 0

    mon_leftovers = [l["qty"] for l in leftovers if _parse_date(l["date"]).weekday() == 0][-4:]
    has_leftover_pattern = len(mon_leftovers) >= 3
    avg_mon_bun = round(sum(mon_leftovers) / len(mon_leftovers), 1) if mon_leftovers else 0

    debts = state.get("debts", [])
    receivable_total = sum(int(d["amount"]) for d in debts if d["direction"] == "receivable" and not d.get("paid"))
    payable_total = sum(int(d["amount"]) for d in debts if d["direction"] == "payable" and not d.get("paid"))

    return {
        "month": month_prefix,
        "isColdStart": is_cold_start,
        "canForecast": can_forecast,
        "daysRecorded": days_recorded_total,
        "revenueDaysCount": len({r["date"] for r in revenues}),
        "netProfit": net_profit,
        "totalRevenue": total_rev,
        "totalDirectCost": total_direct,
        "totalAmortizedCost": total_amortized,
        "forecastLow": forecast_low,
        "forecastHigh": forecast_high,
        "todayDirectCost": today_direct,
        "todayAmortizedCost": today_amort,
        "todayRevenue": today_rev,
        "todayProfit": (today_rev - today_direct - today_amort) if today_rev > 0 else 0,
        "todayExpenseCount": today_count,
        "todayMomoAutoCount": today_momo_auto,
        "dailySeries": daily_series,
        "categoryTotals": cat_totals,
        "meatPriceChangePct": meat_pct,
        "hasLeftoverPattern": has_leftover_pattern,
        "avgMondayLeftoverBun": avg_mon_bun,
        "ytdRevenue": ytd_revenue,
        "estAnnualRevenue": est_annual_rev,
        "receivableTotal": receivable_total,
        "payableTotal": payable_total,
    }
