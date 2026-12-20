# HƯỚNG DẪN: 3 VIỆC CỦA BẠN

Kho mã nguồn: https://github.com/caxaearieng/qlycvcaxaearieng
Địa chỉ phần mềm: https://qlycvcaxaearieng.vercel.app

## Việc 1. Tạo Firebase và dán tệp quy tắc (khoảng 8 phút)

Vào https://console.firebase.google.com rồi làm lần lượt:

1. **Add project**: đặt tên bất kỳ (ví dụ `qlcv-ea-rieng`), có thể tắt Google Analytics.
2. **Build > Authentication > Get started > Sign-in method**: bật **Google** (chọn email hỗ trợ bất kỳ) và bật **Email/Password**.
3. **Build > Firestore Database > Create database**: chọn **Production mode**, vị trí `asia-southeast1`, bấm Enable. Mở tab **Rules**, xóa nội dung cũ, dán toàn bộ tệp `firestore.rules`, bấm **Publish**.
4. **Không cần bật Storage** (Firebase tính phí gói Blaze). Tệp đính kèm sẽ lưu trên Google Drive của bạn, làm ở phần "Tệp đính kèm trên Google Drive" ngay bên dưới.
5. **Project settings** (bánh răng) **> Your apps > biểu tượng `</>`** (Web), đặt tên ứng dụng, bấm Register app. Trang hiện ra đoạn `const firebaseConfig = { ... }`.

## Tệp đính kèm trên Google Drive (khoảng 3 phút, làm một lần)

Tệp Word, PDF, ảnh cán bộ đính kèm sẽ tự lưu vào một thư mục Drive của bạn (dung lượng 15 GB miễn phí), phần mềm chỉ lưu liên kết. Mỗi tệp tối đa 8 MB.

1. Vào https://drive.google.com, tạo thư mục mới, ví dụ `TaiLieuKiemChung`. Mở thư mục đó, nhìn thanh địa chỉ: đoạn chữ sau `/folders/` chính là **ID thư mục**, hãy sao chép. Bấm chuột phải thư mục > **Chia sẻ** > đổi "Quyền truy cập chung" thành **Bất kỳ ai có đường liên kết** (quyền Người xem), để cán bộ mở được tệp.
2. Vào https://script.google.com > **Dự án mới**. Xóa hết mã có sẵn, dán toàn bộ nội dung tệp `Code.gs`. Sửa 3 dòng đầu: `FOLDER_ID` (ID thư mục ở bước 1), `FIREBASE_API_KEY` (apiKey) và `FIREBASE_PROJECT_ID` (projectId) lấy từ đoạn `firebaseConfig` ở Việc 1, bước 5. Bấm biểu tượng đĩa mềm để lưu.
3. Ở thanh trên, chọn hàm **kiemTra** rồi bấm **Chạy**. Google hỏi cấp quyền: bấm **Xem lại quyền**, chọn tài khoản của bạn. Nếu hiện cảnh báo "Google chưa xác minh ứng dụng này", bấm **Nâng cao > Đi tới ... (không an toàn) > Cho phép**. Cảnh báo này bình thường vì mã do chính bạn viết.
4. Bấm **Triển khai > Tùy chọn triển khai mới**, chọn loại **Ứng dụng web**. Đặt "Thực thi dưới dạng": **Tôi**, "Người có quyền truy cập": **Bất kỳ ai**. Bấm **Triển khai** và sao chép **URL ứng dụng web** (kết thúc bằng `/exec`).
5. Dán URL đó trong tin nhắn Việc 2. Mở thử URL trên trình duyệt: thấy dòng "Máy chủ tải tệp lên Drive đang hoạt động" là đúng.

Lưu ý: chọn "Bất kỳ ai" chỉ để trình duyệt gọi được script. Script tự kiểm tra, chỉ nhận tệp từ người đã đăng nhập phần mềm và đang hoạt động, chỉ nhận Word, Excel, PowerPoint, PDF, ảnh, txt. Sau này nếu sửa `Code.gs`, phải bấm **Triển khai > Quản lý các bản triển khai > Sửa > Phiên bản mới** thì thay đổi mới có hiệu lực.

Nếu chưa muốn làm phần này, bỏ qua: phần mềm sẽ hiện ô dán liên kết Google Drive thay cho nút chọn tệp.

## Việc 2. Gửi cấu hình cho trợ lý

Sao chép nguyên đoạn `firebaseConfig` ở bước 5 và gửi vào cuộc trò chuyện, kèm URL `/exec` của Google Apps Script (nếu đã làm phần Drive). Đây là cấu hình dùng công khai của ứng dụng Web, không phải mật khẩu. Trợ lý sẽ gắn nó vào gói cài đặt và gửi lại một tệp zip hoàn chỉnh.

## Việc 3. Đưa lên GitHub (Vercel tự chạy)

1. **Giải nén** tệp zip nhận được (chuột phải, Extract All). Không tải nguyên tệp `.zip` lên GitHub, vì GitHub không tự giải nén và trang sẽ báo lỗi 404.
2. Vào kho GitHub, bấm **Add file > Upload files**, kéo tất cả tệp và thư mục bên trong vào (kể cả thư mục `api`), bấm **Commit changes**. Nếu kho còn tệp `.zip` cũ thì mở tệp đó và xóa đi.
3. Đợi khoảng 1 phút, Vercel tự triển khai.

Sau đó làm thêm 2 thao tác, mỗi thao tác một lần:
- **Vercel** > dự án > **Settings > Deployment Protection**: tắt **Vercel Authentication**, để cán bộ mở được link.
- **Firebase** > Authentication > **Settings > Authorized domains**: thêm `qlycvcaxaearieng.vercel.app`, để đăng nhập Google hoạt động.

## Dùng lần đầu

1. Mở phần mềm, bấm **Đăng nhập Quản trị bằng Google** bằng đúng email Quản trị `nguyenngoctuancaxearieng@gmail.com` (chỉ email này được vào quyền Quản trị).
2. **Cán bộ & Phân quyền > Khởi tạo 16 vị trí định biên**, rồi bấm **Cấp tài khoản** cho từng vị trí: họ tên, ngày sinh (dd/mm/yyyy), số CCCD (là mã cán bộ và là tên đăng nhập mặc định), chức vụ, mật khẩu.
3. **Nhóm nhiệm vụ > Tạo 3 nhóm mẫu** (hoặc tự thêm nhóm).
4. Trưởng và Phó Trưởng CAX đăng nhập, bấm **Giao nhiệm vụ mới**. Cán bộ đăng nhập bằng CCCD và mật khẩu để cập nhật tiến độ, đính kèm tài liệu.

Trang `https://qlycvcaxaearieng.vercel.app/setup.html` kiểm tra nhanh kết nối Firebase nếu có sự cố (không bắt buộc).

## Phân quyền

| Vai trò | Quyền chính |
|---|---|
| Quản trị (Google) | Cấp, sửa, khóa tài khoản; xem Nhật ký; mọi quyền nghiệp vụ |
| Trưởng CAX, Phó Trưởng CAX | Giao, sửa, xóa nhiệm vụ; quản lý nhóm; xác nhận hoàn thành; xem toàn bộ |
| Cán bộ | Xem việc được giao; cập nhật tiến độ; đính kèm tài liệu. Đạt 100% thì chuyển "Chờ xác nhận kết quả" |

Quy tắc màu: **Xanh** khi đã hoàn thành. **Vàng** khi chưa hoàn thành và còn 1 đến 3 ngày. **Đỏ** khi quá hạn, đến hạn hôm nay hoặc còn hơn 3 ngày. Ngày đối chiếu tự lấy theo giờ Việt Nam.

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Mở link thấy 404 | Kho GitHub đang chứa tệp `.zip` thay vì tệp đã giải nén. Làm lại Việc 3 |
| Mở link bị hỏi đăng nhập Vercel | Tắt Vercel Authentication (Việc 3) |
| Nút Google báo tên miền chưa được phép | Thêm tên miền vào Authorized domains (Việc 3) |
| Báo "Không đủ quyền" | Chưa dán `firestore.rules` (Việc 1, bước 3), hoặc tài khoản đã bị khóa |
| Cấp tài khoản báo tên đăng nhập đã từng được cấp | Dùng tên đăng nhập khác, ví dụ thêm chữ `a` ở cuối |
| Đính kèm tệp báo lỗi | Kiểm tra URL Apps Script, và đã Deploy với "Người có quyền truy cập: Bất kỳ ai"; tệp phải dưới 8 MB và đúng loại cho phép |

## Nâng cao (tùy chọn): Reset mật khẩu và Xóa hẳn tài khoản

Hai chức năng này cần một máy chủ nhỏ trên Vercel. Nếu không bật, phần mềm vẫn dùng đầy đủ các chức năng khác:
- Thay cho Reset mật khẩu: cán bộ tự đổi mật khẩu bằng nút **Đổi MK**, hoặc Quản trị **Khóa** tài khoản và cấp tài khoản mới.
- Thay cho Xóa hẳn: nút Xóa vẫn xóa hồ sơ cán bộ, tài khoản đó không đăng nhập được nữa (tên đăng nhập cũ không dùng lại được).

Để bật: Firebase > Project settings > **Service accounts > Generate new private key** (tải tệp JSON, tuyệt đối không gửi cho ai và không đưa lên GitHub). Vào Vercel > **Settings > Environment Variables**, thêm `FIREBASE_SERVICE_ACCOUNT` (dán toàn bộ nội dung tệp JSON) và `ADMIN_EMAIL` (email Quản trị), rồi bấm **Redeploy**.

## Lưu ý bảo mật

- CCCD, ngày sinh, số điện thoại lưu ở nơi riêng, chỉ Quản trị và chính chủ đọc được.
- Cán bộ chỉ sửa được tiến độ, ghi chú, trạng thái của việc mình chủ trì hoặc phối hợp, và không tự đặt được "Đã hoàn thành". Quy tắc này nằm ở `firestore.rules`.
- Giao diện chỉ hiện việc liên quan đến từng người, nhưng quy tắc hiện cho mọi tài khoản đang hoạt động đọc toàn bộ nhiệm vụ.
- Tệp đính kèm lưu ở Google Drive của bạn, ai có liên kết đều xem được. Không đính kèm tài liệu mật.
- Nên định kỳ sao lưu dữ liệu Firestore theo quy định của đơn vị.
