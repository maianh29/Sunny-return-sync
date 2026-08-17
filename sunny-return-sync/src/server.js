require("dotenv").config();
const path = require("path");
const express = require("express");
const cron = require("node-cron");

const authRoutes = require("./routes/auth");
const returnsRoutes = require("./routes/returns");
const { syncAllShops } = require("./sync");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.use("/api/auth", authRoutes);
app.use("/api/returns", returnsRoutes);

app.get("/api/config", (req, res) => {
  res.json({
    staff_names: (process.env.STAFF_NAMES || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    overdue_days: Number(process.env.OVERDUE_DAYS || 3),
  });
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`\n✅ He thong dang chay tai http://localhost:${PORT}`);
  console.log(`   (May khac trong mang/Tailscale truy cap qua IP cua may nay:${PORT})\n`);
});

// Lich dong bo tu dong
const intervalMin = Number(process.env.SYNC_INTERVAL_MINUTES || 30);
const cronExpr = `*/${intervalMin} * * * *`;
cron.schedule(cronExpr, async () => {
  console.log(`[${new Date().toISOString()}] Dong bo don hoan tu dong...`);
  try {
    const results = await syncAllShops();
    console.log("Ket qua:", results);
  } catch (err) {
    console.error("Loi dong bo:", err.message);
  }
});
console.log(`⏰ Tu dong dong bo moi ${intervalMin} phut`);
