// Dong bo don hoan tu Shopee ve database local.
// Tu dong lam moi access_token neu sap het han truoc khi goi API.

const db = require("./db");
const shopee = require("./shopee");

const TOKEN_SAFETY_MARGIN_SEC = 10 * 60; // lam moi truoc khi het han 10 phut

async function ensureFreshToken(shop) {
  const nowSec = Math.floor(Date.now() / 1000);
  if (shop.token_expire_at && shop.token_expire_at - nowSec > TOKEN_SAFETY_MARGIN_SEC) {
    return shop.access_token;
  }
  const data = await shopee.refreshAccessToken(shop.shop_id, shop.refresh_token);
  const expireAt = nowSec + (data.expire_in || 14400);

  db.prepare(
    `UPDATE shops SET access_token = ?, refresh_token = ?, token_expire_at = ? WHERE id = ?`
  ).run(data.access_token, data.refresh_token, expireAt, shop.id);

  return data.access_token;
}

function upsertReturn(shop, item) {
  const stmt = db.prepare(`
    INSERT INTO returns (
      channel, shop_id, return_sn, order_sn, reason, status, negotiation_status,
      refund_amount, currency, return_create_time, return_update_time, raw_json, synced_at
    ) VALUES (@channel, @shop_id, @return_sn, @order_sn, @reason, @status, @negotiation_status,
      @refund_amount, @currency, @return_create_time, @return_update_time, @raw_json, strftime('%s','now'))
    ON CONFLICT(channel, shop_id, return_sn) DO UPDATE SET
      order_sn = excluded.order_sn,
      reason = excluded.reason,
      status = excluded.status,
      negotiation_status = excluded.negotiation_status,
      refund_amount = excluded.refund_amount,
      currency = excluded.currency,
      return_update_time = excluded.return_update_time,
      raw_json = excluded.raw_json,
      synced_at = strftime('%s','now')
  `);

  stmt.run({
    channel: shop.channel,
    shop_id: shop.shop_id,
    return_sn: item.return_sn,
    order_sn: item.order_sn || null,
    reason: item.reason || null,
    status: item.status || null,
    negotiation_status: item.negotiation_status || null,
    refund_amount: item.refund_amount ?? null,
    currency: item.currency || null,
    return_create_time: item.create_time || null,
    return_update_time: item.update_time || null,
    raw_json: JSON.stringify(item),
  });
}

async function syncShop(shop) {
  const accessToken = await ensureFreshToken(shop);
  let pageNo = 1;
  let more = true;
  let total = 0;

  while (more) {
    const resp = await shopee.getReturnList(shop.shop_id, accessToken, {
      pageNo,
      pageSize: 50,
    });
    const list = resp.return || [];
    list.forEach((item) => upsertReturn(shop, item));
    total += list.length;
    more = !!resp.more;
    pageNo += 1;
  }

  db.prepare(
    `INSERT INTO sync_log (channel, shop_id, status, message) VALUES (?, ?, 'ok', ?)`
  ).run(shop.channel, shop.shop_id, `Dong bo ${total} don hoan`);

  return total;
}

async function syncAllShops() {
  const shops = db.prepare(`SELECT * FROM shops WHERE access_token IS NOT NULL`).all();
  const results = [];
  for (const shop of shops) {
    try {
      const count = await syncShop(shop);
      results.push({ shop_id: shop.shop_id, ok: true, count });
    } catch (err) {
      db.prepare(
        `INSERT INTO sync_log (channel, shop_id, status, message) VALUES (?, ?, 'error', ?)`
      ).run(shop.channel, shop.shop_id, err.message);
      results.push({ shop_id: shop.shop_id, ok: false, error: err.message });
    }
  }
  return results;
}

module.exports = { syncAllShops, syncShop };
