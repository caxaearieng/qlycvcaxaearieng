// Trả về cấu hình Firebase Web từ biến môi trường FIREBASE_WEB_CONFIG (JSON một dòng).
// Cấu hình Web của Firebase không phải bí mật, việc bảo vệ dữ liệu nằm ở firestore.rules và storage.rules.
module.exports = (req, res) => {
  const raw = process.env.FIREBASE_WEB_CONFIG;
  if (!raw) return res.status(404).json({ error: "Chưa đặt biến FIREBASE_WEB_CONFIG" });
  try {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(JSON.parse(raw));
  } catch (e) {
    res.status(500).json({ error: "FIREBASE_WEB_CONFIG không phải JSON hợp lệ" });
  }
};
