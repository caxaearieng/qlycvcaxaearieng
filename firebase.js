import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import * as A from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import * as D from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import * as SG from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// Cấu hình Firebase được tìm tự động theo thứ tự:
//   1. Biến môi trường FIREBASE_WEB_CONFIG trên Vercel (qua /api/config), cách dễ nhất, không cần sửa mã
//   2. Tệp firebase-config.js trong kho GitHub
// Chưa có cả hai thì hiện màn hình hướng dẫn dẫn tới setup.html
async function loadCfg() {
  try {
    const r = await fetch("/api/config", { cache: "no-store" });
    if (r.ok) { const j = await r.json(); if (j && j.apiKey && j.projectId) return j; }
  } catch (e) { /* bỏ qua, thử cách 2 */ }
  try {
    const c = (await import("./firebase-config.js")).default;
    if (c && c.apiKey && c.projectId && !/DAN_/.test(c.apiKey + c.projectId)) return c;
  } catch (e) { /* chưa có tệp */ }
  return null;
}
export const cfg = await loadCfg();

if (!cfg) {
  document.body.innerHTML = '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:10vh auto;padding:24px;text-align:center"><img src="logo.png" height="90" alt=""><h2>Chưa kết nối Firebase</h2><p>Phần mềm cần thông tin kết nối Firebase để hoạt động. Việc này chỉ làm một lần, mất khoảng 5 phút.</p><p><a href="setup.html" style="background:#13954a;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">Mở trang thiết lập kết nối</a></p></div>';
  await new Promise(() => {}); // dừng, không chạy tiếp ứng dụng
}

// Email Quản trị duy nhất (phải trùng với firestore.rules, storage.rules và biến ADMIN_EMAIL trên Vercel)
export const ADMIN_EMAIL = "nguyenngoctuancaxearieng@gmail.com";

export const app = initializeApp(cfg);
export const auth = A.getAuth(app);
export const db = D.initializeFirestore(app, { ignoreUndefinedProperties: true });
export const storage = SG.getStorage(app);
export { A, D, SG };

// Cán bộ đăng nhập bằng "tên đăng nhập + mật khẩu": quy ước email nội bộ <tên đăng nhập>@caxaearieng.local
export const toEmail = (u) => `${String(u).trim().toLowerCase()}@caxaearieng.local`;

// Tạo tài khoản bằng app phụ để Quản trị không bị đăng xuất
export async function createAccount(username, password) {
  const sec = initializeApp(cfg, "sec" + Date.now());
  try {
    const a = A.getAuth(sec);
    const r = await A.createUserWithEmailAndPassword(a, toEmail(username), password);
    await A.signOut(a);
    return r.user.uid;
  } finally { await deleteApp(sec); }
}
