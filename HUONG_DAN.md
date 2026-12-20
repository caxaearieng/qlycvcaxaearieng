# HƯỚNG DẪN TRIỂN KHAI PHẦN MỀM QUẢN LÝ CÔNG VIỆC CÔNG AN XÃ EA RIÊNG

Công nghệ: HTML/CSS/JS thuần, Firebase Authentication, Cloud Firestore, Firebase Storage, chạy trên Vercel.
Kho mã nguồn: https://github.com/caxaearieng/qlycvcaxaearieng.git

## Cài đặt nhanh (làm theo đúng thứ tự)

> **Lỗi hay gặp nhất:** không tải nguyên tệp `.zip` lên GitHub. GitHub không tự giải nén, nên Vercel không thấy `index.html` và trang báo lỗi 404. Hãy giải nén trước, rồi tải các tệp BÊN TRONG lên.

1. Giải nén `qlycvcaxaearieng.zip` (chuột phải, Extract All). Mở thư mục vừa giải nén, bạn thấy `index.html`, `app.js`, `setup.html`, thư mục `api`...
2. Vào kho GitHub, chọn **Add file > Upload files**, kéo tất cả tệp và thư mục bên trong vào (kể cả thư mục `api`), bấm **Commit changes**. Nếu kho đang có tệp `.zip` thì mở tệp đó và xóa đi.
3. Vercel tự triển khai lại. Mở `https://<tên dự án>.vercel.app/setup.html` (nhớ tắt Vercel Authentication trong Settings > Deployment Protection để cán bộ vào được).
4. Làm mục 2 (tạo dự án Firebase), dán cấu hình Firebase vào trang `setup.html`, bấm **Kiểm tra kết nối** và xử lý các dấu đỏ cho đến khi tất cả đều xanh. Trang này cũng có nút sao chép sẵn hai tệp quy tắc `firestore.rules` và `storage.rules`.
5. Ở bước 3 của trang thiết lập, chép giá trị vào biến `FIREBASE_WEB_CONFIG` trên Vercel (Settings > Environment Variables).
6. Thêm tiếp `FIREBASE_SERVICE_ACCOUNT` và `ADMIN_EMAIL` (mục 7), rồi bấm **Redeploy**.
7. Mở trang chủ, đăng nhập Quản trị bằng Google, làm theo mục 8.

Muốn chắc chắn nhất, dùng lệnh `git` ở mục 6 thay cho kéo thả.

## 1. Cấu trúc thư mục

| Tệp | Công dụng |
|---|---|
| `index.html`, `style.css`, `app.js`, `logo.png` | Giao diện và toàn bộ chức năng, gồm biểu đồ thống kê (thư viện Chart.js tải từ cdnjs, không cần cài thêm) |
| `firebase.js` | Kết nối Firebase, tự tìm cấu hình từ biến `FIREBASE_WEB_CONFIG` hoặc `firebase-config.js` |
| `setup.html` | Trang thiết lập: kiểm tra kết nối Firebase từng bước, sinh sẵn cấu hình để dán |
| `firebase-config.js` | Cách dự phòng để lưu cấu hình Firebase trong kho GitHub |
| `firestore.rules` | Quy tắc bảo mật Cloud Firestore |
| `storage.rules` | Quy tắc bảo mật Firebase Storage (tệp đính kèm) |
| `api/admin.js` | Hàm chạy trên Vercel: reset mật khẩu, xóa tài khoản cán bộ |
| `api/config.js` | Hàm chạy trên Vercel: đưa cấu hình Firebase từ biến môi trường cho trang web |
| `vercel.json`, `package.json` | Cấu hình Vercel |
| `firebase.json` | Dùng khi triển khai rules bằng Firebase CLI |

## 2. Tạo dự án Firebase

1. Vào https://console.firebase.google.com, chọn **Add project**, đặt tên, ví dụ `qlcv-ea-rieng`.
2. **Project settings** (biểu tượng bánh răng) > **Your apps** > biểu tượng `</>` (Web) > đăng ký ứng dụng.
3. Mở trang `setup.html` của website, dán đoạn `firebaseConfig` vào, trang sẽ đọc, kiểm tra và tạo sẵn giá trị để lưu (bước 3 của trang đó). Không cần sửa mã.
4. Kiểm tra email Quản trị trong `firebase.js` (biến `ADMIN_EMAIL`). Email này phải giống hệt trong `firestore.rules`, `storage.rules` và biến `ADMIN_EMAIL` trên Vercel. Nếu cần đổi email, phải sửa đủ cả 4 nơi.

## 3. Bật Authentication

1. **Build > Authentication > Get started > Sign-in method**.
2. Bật **Google** (chọn email hỗ trợ dự án) và **Email/Password**.
3. **Authentication > Settings > Authorized domains**: thêm tên miền Vercel của bạn (xem mục 7), ví dụ `quanlycv-caxaearieng.vercel.app`. Nếu không thêm, đăng nhập Google sẽ báo lỗi `auth/unauthorized-domain`.

Cán bộ đăng nhập bằng tên đăng nhập và mật khẩu. Hệ thống tự quy đổi thành email nội bộ `<tên đăng nhập>@caxaearieng.local`, cán bộ không cần có email thật.

## 4. Tạo Firestore và Storage, dán rules

1. **Build > Firestore Database > Create database**, chọn vị trí (ví dụ `asia-southeast1`), chế độ **Production**.
2. Tab **Rules**: xóa nội dung cũ, dán toàn bộ tệp `firestore.rules`, bấm **Publish**.
3. **Build > Storage > Get started**, chọn cùng vị trí. Tab **Rules**: dán tệp `storage.rules`, bấm **Publish**.
   Lưu ý: tùy chính sách hiện hành của Firebase, Storage có thể yêu cầu nâng dự án lên gói Blaze (trả theo mức dùng, có hạn mức miễn phí). Hãy xem thông báo trong Console.

Cách khác, dùng Firebase CLI (đã cài `firebase-tools`):

```
firebase login
firebase use --add            # chọn dự án
firebase deploy --only firestore:rules,storage
```

## 5. Lấy khóa dịch vụ cho `api/admin.js`

1. **Project settings > Service accounts > Generate new private key**, tải về một tệp JSON.
2. Tuyệt đối không đưa tệp này lên GitHub (`.gitignore` đã chặn các tên thông dụng). Nội dung tệp sẽ dán vào Vercel ở mục 7.

## 6. Đẩy mã nguồn lên GitHub

Giải nén tệp zip, mở terminal trong thư mục dự án:

```
git init
git add .
git commit -m "Khởi tạo phần mềm quản lý công việc CAX Ea Riêng"
git branch -M main
git remote add origin https://github.com/caxaearieng/qlycvcaxaearieng.git
git push -u origin main
```

Nếu kho đã có nội dung, dùng `git pull origin main --allow-unrelated-histories` trước khi push. Lần đầu GitHub sẽ yêu cầu đăng nhập hoặc Personal Access Token.

## 7. Triển khai lên Vercel

1. https://vercel.com > **Add New > Project** > chọn kho `caxaearieng/qlycvcaxaearieng` > **Import**.
2. Framework Preset: **Other**. Không cần Build Command hay Output Directory.
3. **Environment Variables** (thêm trước khi Deploy):
   - `FIREBASE_WEB_CONFIG`: cấu hình Firebase dạng JSON một dòng, lấy từ bước 3 của trang `setup.html`.
   - `FIREBASE_SERVICE_ACCOUNT`: dán toàn bộ nội dung tệp JSON ở mục 5.
   - `ADMIN_EMAIL`: email Quản trị.
4. Bấm **Deploy**. Mỗi lần `git push` lên nhánh `main`, Vercel tự triển khai lại.

**Về tên miền `quanlycv.caxaearieng.vercel.app`:** đây là tên miền 2 cấp dưới `vercel.app`. Chứng chỉ của Vercel cho `*.vercel.app` chỉ phủ 1 cấp, nên thường không dùng được. Hai cách:
- Đặt tên dự án 1 cấp: **Project > Settings > Domains**, thêm `quanlycv-caxaearieng.vercel.app` (hoặc đổi tên dự án).
- Hoặc dùng tên miền riêng của đơn vị (ví dụ `quanlycv.tenmien.vn`): thêm trong **Settings > Domains**, rồi tạo bản ghi DNS (CNAME) theo hướng dẫn Vercel hiển thị.

Sau khi có tên miền, quay lại mục 3 thêm vào **Authorized domains**.

## 8. Sử dụng lần đầu

1. Mở trang, ở khung đăng nhập chọn **Đăng nhập Quản trị bằng Google** bằng đúng email Quản trị.
2. Vào **Cán bộ & Phân quyền** > **Khởi tạo 16 vị trí định biên** (1 Trưởng, 4 Phó, 11 cán bộ).
3. Với từng vị trí bấm **Cấp tài khoản**: nhập họ tên, ngày sinh (dd/mm/yyyy), số CCCD (dùng làm mã cán bộ và là tên đăng nhập mặc định), cấp bậc, chức vụ, tổ công tác, mật khẩu.
4. Vào **Nhóm nhiệm vụ** tạo các nhóm (tham mưu tổng hợp, trinh sát an ninh, phòng chống tội phạm...).
5. Trưởng và Phó Trưởng CAX đăng nhập, bấm **Giao nhiệm vụ mới**. Cán bộ đăng nhập để cập nhật tiến độ và đính kèm tài liệu kiểm chứng.

## 9. Phân quyền

| Vai trò | Quyền chính |
|---|---|
| Quản trị (Google) | Cấp, sửa, khóa, reset mật khẩu, xóa tài khoản; xem Nhật ký; mọi quyền nghiệp vụ |
| Trưởng CAX, Phó Trưởng CAX | Giao, sửa, xóa nhiệm vụ; quản lý nhóm; xác nhận hoàn thành; xem toàn bộ |
| Cán bộ | Xem việc được giao; cập nhật tiến độ; đính kèm tài liệu. Khi đạt 100% chuyển sang "Chờ xác nhận kết quả" |

Quy tắc màu: **Xanh** khi đã hoàn thành. **Vàng** khi chưa hoàn thành và còn 1 đến 3 ngày. **Đỏ** khi quá hạn, đến hạn hôm nay hoặc còn hơn 3 ngày. Ngày đối chiếu tự lấy theo giờ Việt Nam (UTC+7).

## 10. Lưu ý bảo mật

- CCCD, ngày sinh, số điện thoại được lưu ở collection riêng `userPrivate`, chỉ Quản trị và chính chủ đọc được. Cán bộ khác chỉ thấy họ tên, chức vụ.
- Cán bộ chỉ được sửa tiến độ, ghi chú và trạng thái (không được tự đặt "Đã hoàn thành") ở nhiệm vụ mình chủ trì hoặc phối hợp. Quy tắc này nằm trong `firestore.rules`, không chỉ ở giao diện.
- Giao diện chỉ hiện nhiệm vụ liên quan đến từng cán bộ, nhưng quy tắc hiện cho phép mọi tài khoản đang hoạt động đọc toàn bộ nhiệm vụ. Nếu cần chặn hẳn ở tầng dữ liệu, phải đổi cách truy vấn; hãy liên hệ người phát triển.
- Tệp đính kèm lưu ở Firebase Storage, ai đăng nhập cũng mở được nếu có đường dẫn. Không đính kèm tài liệu mật.
- Không đưa tệp khóa dịch vụ (JSON) và `apiKey` mật lên nơi công khai ngoài những gì Firebase yêu cầu cho ứng dụng Web. `apiKey` Web không phải bí mật, bảo vệ nằm ở rules.
- Nên định kỳ xuất dữ liệu Firestore (Firebase CLI: `gcloud firestore export`) hoặc sao lưu theo chính sách của đơn vị.

## 11. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Mở link thấy 404 NOT_FOUND | Kho GitHub đang chứa tệp `.zip` thay vì các tệp đã giải nén. Làm lại bước 1 và 2 của phần Cài đặt nhanh |
| Mở link bị yêu cầu đăng nhập Vercel | Tắt Vercel Authentication: Settings > Deployment Protection |
| Màn hình "Chưa kết nối Firebase" | Mở `setup.html`, làm theo 5 bước, nhớ đặt `FIREBASE_WEB_CONFIG` rồi Redeploy |
| `auth/unauthorized-domain` khi đăng nhập Google | Thêm tên miền vào Authorized domains (mục 3) |
| `Missing or insufficient permissions` | Chưa dán rules, hoặc tài khoản bị khóa, hoặc không đủ quyền |
| Cấp tài khoản báo `auth/email-already-in-use` | Tên đăng nhập hoặc CCCD đã có tài khoản |
| Reset mật khẩu hoặc xóa tài khoản báo lỗi 500 | Kiểm tra biến `FIREBASE_SERVICE_ACCOUNT` và `ADMIN_EMAIL` trên Vercel, rồi Redeploy |
| Đính kèm tệp báo lỗi quyền | Chưa dán `storage.rules`, hoặc tệp quá 10 MB, hoặc sai loại tệp |
| Đổi mật khẩu báo "Phiên đăng nhập đã cũ" | Đăng xuất, đăng nhập lại rồi đổi |
