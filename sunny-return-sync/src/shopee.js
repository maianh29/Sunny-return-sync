// Client goi Shopee Open API v2: tao link uy quyen, doi token, refresh token,
// lay danh sach don hoan. Tu tinh chu ky (sign) bang HMAC-SHA256 nhu Shopee yeu cau.

const crypto = require("crypto");
const fetch = require("node-fetch");

const PARTNER_ID = process.env.SHOPEE_PARTNER_ID;
const PARTNER_KEY = process.env.SHOPEE_PARTNER_KEY;
const REDIRECT_URL = process.env.SHOPEE_REDIRECT_URL;

const BASE_URL =
  process.env.SHOPEE_ENV === "live"
    ? "https://partner.shopeemobile.com"
    : "https://openplatform.sandbox.test-stable.shopee.sg";

function nowSec() {
  return Math.floor(Date.now() / 1000);
}

// base_string quy dinh boi Shopee:
// - API cong khai (chua co shop token): partner_id + path + timestamp
// - API cap shop (da uy quyen): partner_id + path + timestamp + access_token + shop_id
function sign(path, timestamp, { accessToken, shopId } = {}) {
  let base = `${PARTNER_ID}${path}${timestamp}`;
  if (accessToken) base += accessToken;
  if (shopId) base += shopId;
  return crypto.createHmac("sha256", PARTNER_KEY).update(base).digest("hex");
}

function assertConfigured() {
  if (!PARTNER_ID || !PARTNER_KEY) {
    throw new Error(
      "Thieu SHOPEE_PARTNER_ID hoac SHOPEE_PARTNER_KEY trong file .env"
    );
  }
}

// Tao link de nguoi dung dang nhap va uy quyen cho app truy cap shop
function buildAuthUrl() {
  assertConfigured();
  const path = "/api/v2/shop/auth_partner";
  const timestamp = nowSec();
  const s = sign(path, timestamp);
  const params = new URLSearchParams({
    partner_id: PARTNER_ID,
    timestamp,
    sign: s,
    redirect: REDIRECT_URL,
  });
  return `${BASE_URL}${path}?${params.toString()}`;
}

// Doi "code" (tu redirect callback) lay access_token + refresh_token
async function exchangeCodeForToken(code, shopId) {
  assertConfigured();
  const path = "/api/v2/auth/token/get";
  const timestamp = nowSec();
  const s = sign(path, timestamp);
  const url = `${BASE_URL}${path}?partner_id=${PARTNER_ID}&timestamp=${timestamp}&sign=${s}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      shop_id: Number(shopId),
      partner_id: Number(PARTNER_ID),
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(`Shopee tra loi loi: ${data.error} - ${data.message}`);
  return data; // { access_token, refresh_token, expire_in, ... }
}

// Lam moi access_token bang refresh_token (goi truoc khi token het han)
async function refreshAccessToken(shopId, refreshToken) {
  assertConfigured();
  const path = "/api/v2/auth/access_token/get";
  const timestamp = nowSec();
  const s = sign(path, timestamp);
  const url = `${BASE_URL}${path}?partner_id=${PARTNER_ID}&timestamp=${timestamp}&sign=${s}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      shop_id: Number(shopId),
      refresh_token: refreshToken,
      partner_id: Number(PARTNER_ID),
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(`Shopee tra loi loi: ${data.error} - ${data.message}`);
  return data;
}

// Lay danh sach don hoan (co phan trang)
async function getReturnList(shopId, accessToken, { pageNo = 1, pageSize = 20 } = {}) {
  assertConfigured();
  const path = "/api/v2/returns/get_return_list";
  const timestamp = nowSec();
  const s = sign(path, timestamp, { accessToken, shopId });

  const params = new URLSearchParams({
    partner_id: PARTNER_ID,
    timestamp,
    sign: s,
    shop_id: shopId,
    access_token: accessToken,
    page_no: pageNo,
    page_size: pageSize,
  });

  const res = await fetch(`${BASE_URL}${path}?${params.toString()}`);
  const data = await res.json();
  if (data.error) throw new Error(`Shopee tra loi loi: ${data.error} - ${data.message}`);
  return data.response; // { return: [...], more: bool }
}

module.exports = {
  BASE_URL,
  buildAuthUrl,
  exchangeCodeForToken,
  refreshAccessToken,
  getReturnList,
};
