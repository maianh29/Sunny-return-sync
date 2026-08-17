const express = require("express");
const db = require("../db");
const { syncAllShops } = require("../sync");

const router = express.Router();
const OVERDUE_DAYS = Number(process.env.OVERDUE_DAYS || 3);

// GET /api/returns?status=&reason=&processed=&channel=&q=&page=1&page_size=20
router.get("/", (req, res) => {
  const { status, reason, processed, channel, q } = req.query;
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(200, Number(req.query.page_size || 20));

  const where = [];
  const params = {};

  if (status) {
    where.push("status = @status");
    params.status = status;
  }
  if (reason) {
    where.push("reason = @reason");
    params.reason = reason;
  }
  if (channel) {
    where.push("channel = @channel");
    params.channel = channel;
  }
  if (processed === "0" || processed === "1") {
    where.push("processed = @processed");
    params.processed = Number(processed);
  }
  if (q) {
    where.push("(return_sn LIKE @q OR order_sn LIKE @q)");
    params.q = `%${q}%`;
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const total = db
    .prepare(`SELECT COUNT(*) AS c FROM returns ${whereSql}`)
    .get(params).c;

  const rows = db
    .prepare(
      `SELECT * FROM returns ${whereSql}
       ORDER BY return_create_time DESC
       LIMIT @limit OFFSET @offset`
    )
    .all({ ...params, limit: pageSize, offset: (page - 1) * pageSize });

  const nowSec = Math.floor(Date.now() / 1000);
  const overdueThreshold = OVERDUE_DAYS * 86400;
  const enriched = rows.map((r) => ({
    ...r,
    overdue:
      !r.processed &&
      r.return_create_time &&
      nowSec - r.return_create_time > overdueThreshold,
  }));

  res.json({ total, page, page_size: pageSize, items: enriched });
});

// Thong ke tong quan: ly do pho bien nhat, so don chua xu ly, so don qua han
router.get("/stats", (req, res) => {
  const byReason = db
    .prepare(
      `SELECT reason, COUNT(*) AS count FROM returns
       WHERE reason IS NOT NULL GROUP BY reason ORDER BY count DESC`
    )
    .all();

  const unprocessed = db
    .prepare(`SELECT COUNT(*) AS c FROM returns WHERE processed = 0`)
    .get().c;

  const nowSec = Math.floor(Date.now() / 1000);
  const overdueThreshold = OVERDUE_DAYS * 86400;
  const overdue = db
    .prepare(
      `SELECT COUNT(*) AS c FROM returns
       WHERE processed = 0 AND return_create_time IS NOT NULL
       AND (@now - return_create_time) > @threshold`
    )
    .get({ now: nowSec, threshold: overdueThreshold }).c;

  res.json({ by_reason: byReason, unprocessed, overdue });
});

// Tick xu ly / bo tick 1 don hoan
router.post("/:return_sn/process", (req, res) => {
  const { return_sn } = req.params;
  const { processed, processed_by, note } = req.body;

  db.prepare(
    `UPDATE returns SET
       processed = @processed,
       processed_by = @processed_by,
       processed_at = CASE WHEN @processed = 1 THEN strftime('%s','now') ELSE NULL END,
       note = @note
     WHERE return_sn = @return_sn`
  ).run({
    processed: processed ? 1 : 0,
    processed_by: processed_by || null,
    note: note || null,
    return_sn,
  });

  res.json({ ok: true });
});

// Kich hoat dong bo thu cong ngay lap tuc (ngoai lich cron)
router.post("/sync-now", async (req, res) => {
  try {
    const results = await syncAllShops();
    res.json({ ok: true, results });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
