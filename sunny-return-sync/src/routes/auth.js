const express = require("express");
const db = require("../db");
const shopee = require("../shopee");

const router = express.Router();

// Buoc 1: bam vao day de mo trang dang nhap Shopee va uy quyen
router.get("/start", (req, res) => {
  try {
    const url = shopee.buildAuthUrl();
    res.redirect(url);
  } catch (err) {
    res.status(500).send(`Loi: ${err.message}`);
  }
});

// Buoc 2: Shopee redirect ve day sau khi nguoi dung uy quyen xong,
// kem theo "code" va "shop_id" trong query string
router.get("/callback", async (req, res) => {
  const { code, shop_id } = req.query;
  if (!code || !shop_id) {
    return res
      .status(400)
      .send("Thieu code hoac shop_id trong URL callback. Kiem tra lai Redirect URL da cau hinh dung chua.");
  }

  try {
    const tokenData = await shopee.exchangeCodeForToken(code, shop_id);
    const expireAt = Math.floor(Date.now() / 1000) + (tokenData.expire_in || 14400);

    db.prepare(
      `INSERT INTO shops (channel, shop_id, access_token, refresh_token, token_expire_at)
       VALUES ('shopee', ?, ?, ?, ?)
       ON CONFLICT(channel, shop_id) DO UPDATE SET
         access_token = excluded.access_token,
         refresh_token = excluded.refresh_token,
         token_expire_at = excluded.token_expire_at`
    ).run(shop_id, tokenData.access_token, tokenData.refresh_token, expireAt);

    res.send(`
      <h2>Uy quyen thanh cong cho shop ${shop_id}!</h2>
      <p>Ban co the dong tab nay va quay lai ung dung.</p>
      <p><a href="/">Ve trang chinh</a></p>
    `);
  } catch (err) {
    res.status(500).send(`Loi khi doi token: ${err.message}`);
  }
});

// Xem danh sach shop da ket noi
router.get("/shops", (req, res) => {
  const shops = db
    .prepare(`SELECT id, channel, shop_id, shop_name, token_expire_at, created_at FROM shops`)
    .all();
  res.json(shops);
});

module.exports = router;
