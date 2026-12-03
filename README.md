# Moni Kinh Doanh — Ứng dụng AI trên MoMo cho Tiểu thương

Sản phẩm trực tuyến **Moni Kinh Doanh** dành cho hộ kinh doanh nhỏ (doanh thu ≤ 1 tỷ/năm):
- Ghi tiền chợ trong 3 giây bằng **giọng nói 1 mạch** & **chụp hóa đơn chợ viết tay** (AI Vision + Smart Cost Spreading tự chia đều chi phí dài ngày như gas, mặt bằng).
- **Chốt sổ 30 giây mỗi tối** dạng hội thoại với AI để biết **lời thật tính đến hôm nay** & dự báo cuối tháng.
- **Sổ nợ 2 chiều** (Khách nợ quán & Quán nợ mối) kèm **Thiệp nhắc nợ khéo có QR** gửi Zalo.
- **Hỏi Moni** (tra cứu dữ liệu sổ thật + kho luật thuế hộ kinh doanh 2026), **Kiểm tra tin nhắn lừa đảo thuế**, **Tách tiền cá nhân**, và **Xuất file Excel (`.xlsx`) + Mẫu S1a-HKD thật**.

## Chạy thử cục bộ (không cần cài thêm thư viện)

```bash
cd moni-kinh-doanh
export GEMINI_API_KEY="AIza..."   # Tùy chọn — có thể dán trực tiếp trong mục Công cụ -> Cài đặt AI
python3 server.py 8080
```

Mở trình duyệt tại: `http://127.0.0.1:8080`

## Triển khai trực tuyến lên Vercel (để BGK tự dùng thử qua HTTPS)

1. Push thư mục `moni-kinh-doanh/` lên GitHub (hoặc chọn Root Directory = `moni-kinh-doanh`).
2. Vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repo.
3. Trong **Environment Variables**, thêm:
   - `GEMINI_API_KEY` = key lấy miễn phí từ [aistudio.google.com](https://aistudio.google.com/apikey) *(khuyên dùng — hỗ trợ trực tiếp Vision OCR + Voice Audio + Chat)*.
   - *(Hoặc)* `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` nếu dùng AWS Bedrock.
4. Bấm **Deploy** (~15 giây, không cần cài npm hay pip package) → nhận link HTTPS dùng được cả Camera & Micro trên điện thoại thật!
