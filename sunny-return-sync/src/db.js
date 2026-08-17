// Quan ly database SQLite - luu tren dia dang 1 file, khong can server rieng.
// Tat may khong mat du lieu, mo lai la doc lai duoc ngay.

const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "..", "data.sqlite");
const db = new Database(DB_PATH);

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS shops (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL DEFAULT 'shopee',
  shop_id TEXT NOT NULL,
  shop_name TEXT,
  access_token TEXT,
  refresh_token TEXT,
  token_expire_at INTEGER,
  created_at INTEGER DEFAULT (strftime('%s','now')),
  UNIQUE(channel, shop_id)
);

CREATE TABLE IF NOT EXISTS returns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL DEFAULT 'shopee',
  shop_id TEXT NOT NULL,
  return_sn TEXT NOT NULL,
  order_sn TEXT,
  reason TEXT,
  status TEXT,
  negotiation_status TEXT,
  refund_amount REAL,
  currency TEXT,
  return_create_time INTEGER,
  return_update_time INTEGER,
  processed INTEGER DEFAULT 0,
  processed_by TEXT,
  processed_at INTEGER,
  note TEXT,
  raw_json TEXT,
  synced_at INTEGER DEFAULT (strftime('%s','now')),
  UNIQUE(channel, shop_id, return_sn)
);

CREATE TABLE IF NOT EXISTS sync_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT,
  shop_id TEXT,
  status TEXT,
  message TEXT,
  ran_at INTEGER DEFAULT (strftime('%s','now'))
);
`);

module.exports = db;
