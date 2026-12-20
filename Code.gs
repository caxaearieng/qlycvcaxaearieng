/**
 * MÁY CHỦ TẢI TỆP LÊN GOOGLE DRIVE
 * Phần mềm Quản lý công việc Công an xã Ea Riêng
 *
 * CHỈ CẦN SỬA 3 DÒNG DƯỚI ĐÂY (xem hướng dẫn trong HUONG_DAN.md):
 */
const FOLDER_ID = "DAN_ID_THU_MUC_DRIVE";          // ID thư mục Drive chứa tài liệu (đoạn sau /folders/ trên thanh địa chỉ)
const FIREBASE_API_KEY = "AIzaSyAgIU_xxdh9cRbEPYJeIE-Nbs6o-eT5EZ8";             // apiKey trong firebaseConfig
const FIREBASE_PROJECT_ID = "qlcvcaxearieng";       // projectId trong firebaseConfig

// Các thiết lập còn lại, thường không cần sửa
const ADMIN_EMAIL = "nguyenngoctuancaxearieng@gmail.com";
const MAX_BYTES = 8 * 1024 * 1024;                  // tối đa 8 MB mỗi tệp
const OK_EXT = /\.(pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|webp)$/i;

/** Mở địa chỉ /exec trên trình duyệt sẽ thấy dòng này nếu script đã chạy */
function doGet() {
  return json_({ ok: true, message: "Máy chủ tải tệp lên Drive đang hoạt động" });
}

/** Nhận tệp từ phần mềm, lưu vào Drive, trả về liên kết */
function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    const user = xacThuc_(b.token);
    if (!b.fileName || !b.data) throw new Error("Thiếu dữ liệu tệp");
    if (!OK_EXT.test(b.fileName)) throw new Error("Loại tệp không được phép (chỉ nhận Word, Excel, PowerPoint, PDF, ảnh, txt)");
    const bytes = Utilities.base64Decode(b.data);
    if (bytes.length > MAX_BYTES) throw new Error("Tệp quá lớn, tối đa 8 MB");

    const safe = String(b.fileName).replace(/[\\\/:*?"<>|]+/g, "_");
    const stamp = Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyyMMdd-HHmmss");
    const blob = Utilities.newBlob(bytes, b.mimeType || "application/octet-stream", stamp + "_" + safe);
    const file = DriveApp.getFolderById(FOLDER_ID).createFile(blob);
    file.setDescription("Tải lên bởi " + user.email + " cho nhiệm vụ " + (b.taskId || ""));
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) { /* chính sách tổ chức có thể chặn, khi đó chia sẻ qua thư mục */ }

    return json_({ ok: true, id: file.getId(), url: file.getUrl(), name: safe, size: bytes.length, mime: blob.getContentType() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

/** Chỉ nhận tệp từ người đã đăng nhập phần mềm và đang hoạt động */
function xacThuc_(token) {
  if (!token) throw new Error("Chưa đăng nhập phần mềm");
  const r = UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_API_KEY, {
    method: "post", contentType: "application/json", payload: JSON.stringify({ idToken: token }), muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) throw new Error("Phiên đăng nhập không hợp lệ, hãy đăng nhập lại");
  const u = (JSON.parse(r.getContentText()).users || [])[0];
  if (!u) throw new Error("Không xác định được tài khoản");
  if (u.email === ADMIN_EMAIL && u.emailVerified) return { uid: u.localId, email: u.email };

  // Cán bộ: phải có hồ sơ cán bộ và đang ở trạng thái "Đang hoạt động"
  const d = UrlFetchApp.fetch(
    "https://firestore.googleapis.com/v1/projects/" + FIREBASE_PROJECT_ID + "/databases/(default)/documents/users/" + u.localId,
    { headers: { Authorization: "Bearer " + token }, muteHttpExceptions: true });
  if (d.getResponseCode() !== 200) throw new Error("Tài khoản chưa được cấp quyền");
  const st = ((JSON.parse(d.getContentText()).fields || {}).trangThai || {}).stringValue;
  if (st !== "Đang hoạt động") throw new Error("Tài khoản đã bị khóa");
  return { uid: u.localId, email: u.email || "" };
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Chạy hàm này MỘT LẦN trong trình soạn thảo để cấp quyền (Drive và kết nối mạng) */
function kiemTra() {
  Logger.log("Thư mục Drive: " + DriveApp.getFolderById(FOLDER_ID).getName());
  UrlFetchApp.fetch("https://www.google.com");
  Logger.log("Đã cấp quyền thành công. Có thể bấm Deploy.");
}
