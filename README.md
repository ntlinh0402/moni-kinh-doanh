# Moni Kinh Doanh — Ứng dụng AI trên MoMo cho Tiểu thương

> **Ghi tiền chợ trong 3 giây · Biết lời thật mỗi tối · Xuất sổ S1a-HKD trong 1 chạm.**  
> Sản phẩm web app trực tuyến (Mobile-first PWA) dành cho **2,6 triệu hộ kinh doanh nhỏ (doanh thu ≤ 1 tỷ/năm)** trên hệ sinh thái MoMo.

---

## 1. Truy cập & Dùng thử trực tuyến

* **Live Web App (HTTPS):** `https://moni-kinh-doanh.vercel.app` *(mở trực tiếp trên điện thoại để dùng full-screen như ứng dụng thật, hoặc trên máy tính kèm Bảng kịch bản cho Ban giám khảo)*.
* **Hỗ trợ 2 chế độ dùng thử độc lập theo từng trình duyệt (nhiều giám khảo test cùng lúc không ghi đè dữ liệu nhau):**
  1. **✨ Khách hàng mới (Ngày đầu tiên · 30 giây):** Chọn 1 trong 4 ngành (*Ăn uống, Cà phê/Trà sữa, Tạp hóa, Sạp chợ*), nhập tên quán & tiền mặt bằng để trải nghiệm luồng *Cold-Start* thật từ `0đ`.
  2. **🍜 Hồ sơ mẫu 90 ngày — Quán bún cô Lan:** Trải nghiệm đầy đủ 3 tháng dữ liệu lịch sử (344 khoản chi, 83 ngày doanh thu, 5 khoản nợ) để kiểm chứng AI dự báo, phát hiện dư hàng theo thứ và cảnh báo tăng giá mối hàng.

---

## 2. Bài toán & Insight cốt lõi

### Bối cảnh pháp lý & thị trường 2026
* **Nghị quyết 198/2025/QH15:** Chính thức bỏ thuế khoán từ 01/01/2026.
* **Nghị định 141/2026/NĐ-CP:** Nâng ngưỡng miễn thuế GTGT & TNCN lên **1 tỷ đồng/năm** (~2,6 triệu hộ thuộc nhóm này).
* **Thông tư 152/2025/TT-BTC & TT 50/2026/TT-BTC:** Hộ ≤ 1 tỷ dù được miễn thuế vẫn phải ghi **Sổ doanh thu Mẫu S1a-HKD** và thông báo doanh thu 1 lần/năm.

### Pain point ẩn & Nước đi tâm lý “Cost-First”
* **Vấn đề thực tế:** Tiểu thương biết tiền về cuối ngày, nhưng **không biết lời thật của hôm nay**. Chi phí đi chợ phát sinh rải rác bằng tiền mặt/hóa đơn viết tay, cuối tháng mới cộng lại nên dễ sót khoản nhỏ và biết lời mỏng quá trễ.
* **Rào cản lớn nhất:** Tiểu thương **sợ lộ doanh thu** và **ngại nhập liệu từng đơn bán** (nên không dùng được phần mềm POS nặng như KiotViet/MISA).
* **Giải pháp của Moni Kinh Doanh:** Tiếp cận **Cost-First (Bắt đầu từ chi phí)** — dữ liệu tiểu thương không ngại chia sẻ. Doanh thu chỉ cần 1 con số tổng cuối ngày (luôn có nút **Bỏ qua**), dữ liệu lưu riêng trên thiết bị và **không tự động nộp cho bất kỳ bên thứ ba nào**.

---

## 3. AI là cốt lõi tạo ra giá trị ở đâu?

| Năng lực AI | Đầu vào thực tế | Giá trị cốt lõi AI tạo ra |
| :--- | :--- | :--- |
| **1. Nói 1 mạch cả giỏ chợ & Ghi nợ** (`/api/parse_voice`) | Ghi âm giọng Bắc/Nam hoặc câu nói tắt (*"5 ký thịt cô Hạnh 680, bún 150, đổi gas 450"*) | • Tách đồng thời nhiều khoản chi & khoản nợ 2 chiều trong 1 câu.<br>• **Smart Cost Spreading:** Tự nhận diện chi phí dài ngày (bình gas chia 15 ngày = 30k/ngày, mặt bằng chia 30 ngày) để lời hôm nay không bị âm ảo.<br>• **Cảnh báo giá bất thường tức thì:** Đối chiếu lịch sử 90 ngày, bật cờ đỏ khi giá thịt tăng bất thường. |
| **2. AI Vision đọc hóa đơn chợ viết tay** (`/api/scan_receipt`) | Chụp ảnh giấy tiền chợ viết tay thật (hoặc 2 hóa đơn mẫu tích hợp sẵn) | Đọc chữ viết tay tiếng Việt, bóc tách từng dòng JSON trong ~2 giây; dòng có độ tin cậy `< 0.8` tự động **tô vàng** để chủ quán xác nhận 1 chạm. |
| **3. Chốt sổ hội thoại 30 giây & Dự báo** (`/api/chat`) | Hội thoại 3 câu ngắn lúc 21:00 (khoản sót → hàng dư → tổng thu) | Cập nhật trực tiếp vào sổ cái, tính **Lời thật hôm nay**, phát hiện quy luật dư hàng (*4 Thứ Hai gần nhất dư 3kg bún → tiết kiệm 200k/tháng*). **Cold-Start Guardrail:** Chỉ bật dự báo cuối tháng khi có ≥ 14 ngày dữ liệu. |
| **4. Hỏi Moni (Ledger + RAG Luật 2026)** (`/api/chat`) | Câu hỏi tự nhiên về lời lỗ, mối hàng, thuế 2026 | Truy vấn trực tiếp dữ liệu sổ thật của quán kết hợp kho văn bản luật thuế 2026 có trích dẫn nguồn, ưu tiên gợi ý **tối ưu chi phí trước — không khuyên tăng giá trước**. |
| **5. AI Chống lừa đảo giả danh thuế** (`/api/check_scam`) | Tin nhắn SMS / Zalo bất kỳ người dùng dán vào | Phân tích dấu hiệu lừa đảo, **tô đỏ cụm từ đáng ngờ** (link `.top`, đòi OTP/CCCD, dọa phạt 24h) và đối chiếu doanh thu thực của quán (`< 1 tỷ = miễn thuế`). |
| **6. Sổ nợ 2 chiều & Xuất S1a-HKD thật** (`/api/export_excel`) | Dữ liệu chốt sổ & công nợ | Tạo **Thiệp nhắc nợ khéo có mã QR MoMo** (3 giọng nhắc gửi Zalo) và xuất file **Excel `.xlsx` thật 3 sheet** đúng chuẩn **Mẫu S1a-HKD (TT 152/2025)**. |

---

## 4. Why MoMo? & Mô hình Kinh doanh

Khác với phần mềm kế toán truyền thống phải thu phí SaaS hằng năm, **Moni Kinh Doanh miễn phí 100% cho tiểu thương** và tạo vòng tăng trưởng khép kín cho MoMo:

1. **Ngày 1 — Tăng TPV & Giữ chân (365 ngày/năm):** Chủ quán quét **VietQR trả mối sỉ & đóng điện nước ngay trên MoMo** để sổ tự động ghi khỏi phải chụp/nói.
2. **Tháng 1 — Tăng CASA (Số dư sinh lời):** Nút gạt 1 chạm **“Cất tiền lời vào Hũ Mặt Bằng trên Túi Thần Tài (+4%/năm)”** ngay sau khi chốt sổ giúp giữ tiền ở lại hệ sinh thái MoMo, doanh thu số dư đủ bù đắp 100% chi phí AI (~2.000–3.000đ/quán/tháng ở quy mô lớn).
3. **Giai đoạn mở rộng — Dữ liệu Tín dụng (Mô hình MYbank):** Chuỗi **Lãi ròng thật + Lịch sử trả mối đúng hạn qua MoMo (11/12 tuần)** trở thành dữ liệu chấm điểm tín dụng chính xác để phân phối **Vay Nhanh / Ứng vốn nhập hàng** qua đối tác tài chính với tỷ lệ nợ xấu thấp.

---

## 5. Kiến trúc hệ thống & Bảo mật

```mermaid
flowchart LR
    U["Tiểu thương / BGK<br/>(Mobile PWA · MoMo 2026 UI)"] -->|"HTTPS · Không chứa API Key"| V["Vercel Serverless<br/>Flask app.py"]
    V --> A["backend/analytics.py<br/>Smart Cost Spreading & Forecast"]
    V --> E["backend/excel_export.py<br/>Pure-Python OpenXML .xlsx"]
    V --> AI["backend/ai_engine.py<br/>Backend Proxy bảo mật"]
    AI -->|"GEMINI_API_KEY (Server Env)"| G["Google Gemini 2.5 Flash<br/>(Vision + Audio + Agent)"]
    AI -.->|"Tùy chọn AWS Env"| B["AWS Bedrock Converse<br/>(Nova Lite / Claude)"]
```

### Bảo mật & Công nghệ
* **Backend Proxy 100% an toàn:** API Key (`GEMINI_API_KEY` / AWS Credentials) chỉ lưu trong Environment Variables phía máy chủ Vercel, **tuyệt đối không xuất hiện ở trình duyệt hay mã nguồn Git**.
* **Frontend:** Mobile-first PWA (`public/`), thiết kế đồng bộ theme **MoMo 2026** (`#EB228B`, nền xanh pastel `#EDF7E4`, hồng phấn `#FCEAF3`), bộ icon màu đặc trưng cho từng nhóm chức năng, hỗ trợ **Chế độ Chữ lớn `Aa`** cho người lớn tuổi.
* **Backend:** Python 3 + Flask (`app.py`) trên Vercel; toàn bộ logic tính toán, sinh file Excel `.xlsx` 3 sheet và gọi REST AI viết bằng thư viện chuẩn Python nên build siêu nhẹ (~15 giây).
* **Tổ chức dữ liệu (7 thực thể):** `shop`, `settings`, `expenses[]` (có `spreadDays`), `revenues[]`, `leftovers[]`, `debts[]` (có `momoStreak`), `personalTxs[]`. Hiện lưu cô lập theo phiên trình duyệt (`localStorage`) giúp nhiều BGK dùng thử song song không xung đột và giữ đúng cam kết bảo mật doanh thu; sẵn sàng kết nối PostgreSQL / DynamoDB theo `momo_user_id` khi tích hợp vào MoMo Production.

### Danh sách API Endpoints
| Method | Endpoint | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Kiểm tra trạng thái sống của server & AI Provider |
| `GET` | `/api/seed` | Khởi tạo dữ liệu mẫu 90 ngày (Quán bún cô Lan) |
| `POST` | `/api/create_shop` | Khởi tạo hồ sơ quán mới (Cold-Start Day 1 theo ngành) |
| `POST` | `/api/analytics` | Tính lời thật, chia đều chi phí, dự báo & cơ cấu chi phí |
| `POST` | `/api/parse_voice` | AI tách giọng nói / văn bản 1 mạch thành chi phí & nợ |
| `POST` | `/api/scan_receipt` | AI Vision đọc hóa đơn chợ viết tay & đánh dấu chữ mờ |
| `POST` | `/api/chat` | Agent Chốt sổ 30s (Tool Action) & Hỏi Moni (RAG Luật 2026) |
| `POST` | `/api/check_scam` | AI phát hiện tin nhắn lừa đảo thuế & tô đỏ cụm từ rủi ro |
| `POST` | `/api/export_excel` | Sinh và tải file `.xlsx` thật (S1a-HKD + Chi phí + Tổng hợp) |

---

## 6. Kịch bản trải nghiệm nhanh cho Ban giám khảo (2 phút)

1. **Khách hàng mới (Day 1):** Bấm **`✨ Bắt đầu quán mới ngay`** → chọn ngành *Cà phê / Tạp hóa* → nhập mặt bằng → kiểm chứng trạng thái Cold-Start trung thực (`0/14 ngày`).
2. **Nói 1 mạch cả giỏ chợ:** Quay về **Quán bún cô Lan** → bấm nút **Mic hồng** → chọn câu mẫu `"5 ký thịt cô Hạnh 680, bún 150, đổi gas 450"` → xem cảnh báo giá thịt tăng + thanh chia đều gas 15 ngày → bấm **Xác nhận**.
3. **Chụp hóa đơn viết tay:** Bấm **`Chụp bill`** → chụp tờ giấy viết tay thật hoặc bấm **`📄 Phiếu rau chợ`** → xem AI Vision bóc tách & tô vàng dòng chữ mờ.
4. **Chốt sổ 30 giây & Lời lỗ:** Bấm **`Chốt sổ tối nay`** → trả lời 3 bước (thử nút **Bỏ qua** hoặc nhập `1 triệu 980`) → gạt cất 200k vào **Hũ Mặt Bằng** → mở tab **`Lời lỗ`** bấm vào cột vàng Thứ Hai.
5. **Sổ nợ, Chống lừa đảo & Xuất S1a:** Mở tab **`Sổ nợ`** → bấm **`Nhắc QR`** tạo thiệp gửi Zalo; vào **`Công cụ`** kiểm tra tin nhắn lừa đảo thuế & bấm **`Tải file Excel (.xlsx)`**.

---

## 7. Cấu trúc thư mục & Hướng dẫn chạy Local

```text
moni-kinh-doanh/
├── app.py                  # Entrypoint Flask cho Vercel Serverless
├── vercel.json             # Cấu hình header & triển khai Vercel
├── requirements.txt        # Phụ thuộc Python (Flask)
├── backend/
│   ├── ai_engine.py        # AI Core (Gemini 2.5 Flash / AWS Bedrock + Fallback)
│   ├── analytics.py        # Seed 90 ngày, Cold-Start, Smart Cost Spreading & Forecast
│   ├── excel_export.py     # Trình sinh file .xlsx OpenXML 3 sheet chuẩn S1a-HKD
│   └── http_utils.py       # Tiện ích HTTP
├── public/
│   ├── index.html          # Mobile PWA Shell + Bảng điều khiển BGK trên Desktop
│   ├── manifest.json       # Cấu hình PWA (Add to Home Screen)
│   ├── css/app.css         # Hệ thống giao diện MoMo 2026 & chế độ Chữ lớn Aa
│   └── js/
│       ├── app.js          # Toàn bộ 21 màn hình & luồng tương tác
│       ├── api.js          # Kết nối API & quản lý phiên dữ liệu
│       └── icons.js        # Bộ icon màu đặc trưng MoMo, Mascot Moni & QR
└── scripts/
    └── local_dev.py        # Server chạy local không cần cài đặt thêm thư viện
```

### Chạy cục bộ (Local Development)
```bash
cd moni-kinh-doanh
export GEMINI_API_KEY="AIza..."   # Tùy chọn — chạy AI Live Gemini 2.5 Flash
python3 scripts/local_dev.py 8080
# Mở trình duyệt tại: http://localhost:8080
```

### Triển khai trực tuyến (Vercel)
1. Import repository vào [Vercel](https://vercel.com/new) (giữ cấu hình mặc định).
2. Thêm Environment Variable: `GEMINI_API_KEY` = key Gemini của bạn *(hoặc `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` nếu dùng AWS Bedrock)*.
3. Bấm **Deploy** — hệ thống tự build và phát hành link HTTPS trong ~15 giây.
