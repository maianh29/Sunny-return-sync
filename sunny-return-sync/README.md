# Sunny Return Sync

Web quản lý đơn hoàn/trả hàng Shopee — chạy local trên máy tính cá nhân, miễn phí,
nhiều người trong nhóm có thể truy cập từ xa qua Tailscale.

## Yêu cầu trước khi chạy

- Đã cài [Node.js](https://nodejs.org) (bản 18 trở lên) trên máy
- Đã có Partner ID + Partner Key từ Shopee Open Platform (open.shopee.com)

## Bước 1 — Cài đặt

Mở Terminal (Mac) hoặc Command Prompt/PowerShell (Windows) tại thư mục dự án:

```bash
npm install
```

## Bước 2 — Cấu hình

Copy file `.env.example` thành `.env`:

```bash
cp .env.example .env
```

Mở file `.env` bằng bất kỳ trình soạn thảo nào, điền:

- `SHOPEE_PARTNER_ID` — Partner ID của app bạn tạo trên open.shopee.com
- `SHOPEE_PARTNER_KEY` — Partner Key tương ứng
- `SHOPEE_ENV` — để `sandbox` lúc test, đổi thành `live` khi dùng shop thật
- `STAFF_NAMES` — tên các nhân viên, cách nhau bằng dấu phẩy

## Bước 3 — Chạy thử

```bash
npm start
```

Mở trình duyệt vào `http://localhost:3000` — bạn sẽ thấy giao diện quản lý đơn hoàn
(lúc đầu danh sách sẽ trống vì chưa kết nối shop nào).

## Bước 4 — Kết nối shop Shopee (ủy quyền OAuth)

Vì bước ủy quyền cần Shopee gửi phản hồi về đúng `SHOPEE_REDIRECT_URL` bạn khai báo,
mà máy bạn đang chạy local nên cần một bước tạm thời để "lộ" máy ra internet **chỉ
trong lúc ủy quyền**:

1. Cài [ngrok](https://ngrok.com) (miễn phí), chạy: `ngrok http 3000`
2. Ngrok cho bạn 1 link dạng `https://xxxx.ngrok-free.app`
3. Vào `open.shopee.com` → App của bạn → Redirect URL, điền:
   `https://xxxx.ngrok-free.app/api/auth/callback`
4. Cập nhật `SHOPEE_REDIRECT_URL` trong file `.env` giống vậy, khởi động lại server
   (`Ctrl+C` rồi `npm start` lại)
5. Vào `http://localhost:3000`, bấm nút **"+ Kết nối shop mới"**
6. Đăng nhập bằng tài khoản shop thật (hoặc tài khoản sandbox nếu đang test),
   xác nhận ủy quyền
7. Xong bước này, bạn có thể tắt ngrok đi — các lần đồng bộ sau không cần nó nữa
   (chỉ cần lại khi ủy quyền hết hạn, ví dụ sau 365 ngày)

## Bước 5 — Đồng bộ dữ liệu

- Hệ thống tự động đồng bộ đơn hoàn mới mỗi `SYNC_INTERVAL_MINUTES` phút (mặc định 30)
  khi server đang chạy
- Có thể bấm nút **"🔄 Đồng bộ ngay"** trên giao diện để đồng bộ thủ công bất cứ lúc nào

## Bước 6 — Cho nhân viên truy cập từ xa (Tailscale)

1. Đăng ký tài khoản miễn phí tại [tailscale.com](https://tailscale.com), cài lên máy
   đang chạy server này
2. Mời từng nhân viên qua email trong trang quản lý Tailscale, họ cài app trên
   máy/điện thoại và đăng nhập
3. Máy bạn sẽ có 1 địa chỉ IP cố định dạng `100.x.x.x` — gửi địa chỉ này kèm cổng
   (`100.x.x.x:3000`) cho nhân viên, họ gõ vào trình duyệt là dùng được

## Giữ server luôn chạy

- **Windows**: có thể dùng Task Scheduler để tự chạy `npm start` khi khởi động máy
- **Mac**: dùng `launchd`, hoặc đơn giản nhất là mở Terminal chạy `npm start` và
  để cửa sổ đó chạy nền
- Nếu muốn chuyên nghiệp hơn, cài PM2 (`npm install -g pm2`) rồi chạy
  `pm2 start src/server.js --name return-sync` — PM2 sẽ tự khởi động lại nếu app
  bị lỗi/crash

## Sao lưu dữ liệu (backup)

Toàn bộ dữ liệu nằm trong 1 file duy nhất: `data.sqlite` (ở thư mục gốc dự án).
Định kỳ copy file này ra ổ cứng ngoài hoặc Google Drive để phòng trường hợp máy hỏng.

## Cấu trúc thư mục

```
src/
  server.js       — khởi động server, lịch đồng bộ tự động
  db.js           — kết nối & tạo bảng SQLite
  shopee.js       — gọi API Shopee (ký chữ ký, đổi token, lấy đơn hoàn)
  sync.js         — logic đồng bộ dữ liệu về database
  routes/
    auth.js       — luồng OAuth (ủy quyền, callback)
    returns.js    — API danh sách, tick xử lý, thống kê
public/
  index.html      — giao diện chính
  app.js          — logic frontend
  style.css       — giao diện
```

## Mở rộng thêm TikTok Shop sau này

Cấu trúc database đã có sẵn cột `channel` để phân biệt `shopee` / `tiktok`.
Khi có TikTok Partner Center API key, tạo thêm file `src/tiktok.js` tương tự
`shopee.js`, rồi gọi trong `sync.js`.
