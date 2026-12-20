// Vercel Serverless Function: các thao tác chỉ Firebase Admin SDK làm được (reset mật khẩu, xóa tài khoản).
// Biến môi trường: FIREBASE_SERVICE_ACCOUNT (nội dung JSON khóa dịch vụ) và ADMIN_EMAIL.
const admin = require("firebase-admin");

function init() {
  if (admin.apps.length) return;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("Chưa đặt biến FIREBASE_SERVICE_ACCOUNT trên Vercel (xem trang setup.html)");
  let cred;
  try { cred = JSON.parse(raw); } catch (e) { throw new Error("FIREBASE_SERVICE_ACCOUNT không phải JSON hợp lệ"); }
  admin.initializeApp({ credential: admin.credential.cert(cred) });
}

module.exports = async (req, res) => {
  try {
    // Kiểm tra cấu hình (dùng cho trang setup.html), không tiết lộ giá trị nào
    if (req.method === "GET") {
      return res.status(200).json({ ok: true, serviceAccount: !!process.env.FIREBASE_SERVICE_ACCOUNT, adminEmail: !!process.env.ADMIN_EMAIL });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    init();
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    const who = await admin.auth().verifyIdToken(token);
    const adminEmail = process.env.ADMIN_EMAIL || "nguyenngoctuancaxearieng@gmail.com";
    if (who.email !== adminEmail || !who.email_verified) return res.status(403).json({ error: "Không có quyền Quản trị" });

    const { action, uid, password } = req.body || {};
    if (!uid) return res.status(400).json({ error: "Thiếu uid" });

    if (action === "resetPassword") {
      if (!password || password.length < 6) return res.status(400).json({ error: "Mật khẩu tối thiểu 6 ký tự" });
      await admin.auth().updateUser(uid, { password });
    } else if (action === "deleteUser") {
      await admin.auth().deleteUser(uid);
      const db = admin.firestore();
      await db.doc("users/" + uid).delete();
      await db.doc("userPrivate/" + uid).delete();
    } else {
      return res.status(400).json({ error: "Action không hợp lệ" });
    }
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
