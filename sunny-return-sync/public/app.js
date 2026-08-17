let currentPage = 1;
let staffNames = [];

async function loadConfig() {
  const res = await fetch("/api/config");
  const cfg = await res.json();
  staffNames = cfg.staff_names;
}

function formatDate(ts) {
  if (!ts) return "-";
  const d = new Date(ts * 1000);
  return d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

function formatMoney(v, currency) {
  if (v === null || v === undefined) return "-";
  return `${Number(v).toLocaleString("vi-VN")} ${currency || ""}`;
}

async function loadStats() {
  const res = await fetch("/api/returns/stats");
  const data = await res.json();
  const topReason = data.by_reason[0];

  document.getElementById("stats").innerHTML = `
    <div class="stat-card">
      <div class="num">${data.unprocessed}</div>
      <div class="label">Đơn chưa xử lý</div>
    </div>
    <div class="stat-card overdue">
      <div class="num">${data.overdue}</div>
      <div class="label">Đơn quá hạn chưa xử lý</div>
    </div>
    <div class="stat-card">
      <div class="num">${topReason ? topReason.count : 0}</div>
      <div class="label">Lý do phổ biến nhất: ${topReason ? topReason.reason : "-"}</div>
    </div>
  `;
}

function staffSelectHtml(current) {
  const options = staffNames
    .map((n) => `<option value="${n}" ${n === current ? "selected" : ""}>${n}</option>`)
    .join("");
  return `<select class="staff-select"><option value="">--</option>${options}</select>`;
}

async function loadReturns(page = 1) {
  currentPage = page;
  const q = document.getElementById("qSearch").value;
  const status = document.getElementById("fStatus").value;
  const processed = document.getElementById("fProcessed").value;

  const params = new URLSearchParams({ page, page_size: 20 });
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (processed !== "") params.set("processed", processed);

  const res = await fetch(`/api/returns?${params.toString()}`);
  const data = await res.json();

  const tbody = document.getElementById("returnsBody");
  tbody.innerHTML = data.items
    .map((r) => {
      const rowClass = [r.overdue ? "overdue" : "", r.processed ? "processed" : ""]
        .filter(Boolean)
        .join(" ");
      return `
      <tr class="${rowClass}" data-sn="${r.return_sn}">
        <td><input type="checkbox" class="chk-processed" ${r.processed ? "checked" : ""} /></td>
        <td>${r.return_sn} ${r.overdue ? '<span class="badge overdue">Quá hạn</span>' : ""}</td>
        <td>${r.order_sn || "-"}</td>
        <td>${r.reason || "-"}</td>
        <td><span class="badge">${r.status || "-"}</span></td>
        <td>${formatMoney(r.refund_amount, r.currency)}</td>
        <td>${formatDate(r.return_create_time)}</td>
        <td>${staffSelectHtml(r.processed_by)}</td>
        <td><input type="text" class="note-input" placeholder="Ghi chú" value="${r.note || ""}" /></td>
      </tr>`;
    })
    .join("");

  attachRowEvents();
  renderPagination(data.total, data.page, data.page_size);
}

function attachRowEvents() {
  document.querySelectorAll("#returnsBody tr").forEach((row) => {
    const returnSn = row.dataset.sn;
    const chk = row.querySelector(".chk-processed");
    const staffSelect = row.querySelector(".staff-select");
    const noteInput = row.querySelector(".note-input");

    async function save() {
      await fetch(`/api/returns/${encodeURIComponent(returnSn)}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          processed: chk.checked,
          processed_by: staffSelect.value,
          note: noteInput.value,
        }),
      });
      loadStats();
    }

    chk.addEventListener("change", () => {
      row.classList.toggle("processed", chk.checked);
      save();
    });
    staffSelect.addEventListener("change", save);
    noteInput.addEventListener("blur", save);
  });
}

function renderPagination(total, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const el = document.getElementById("pagination");
  let html = "";
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="${i === page ? "active" : ""}" data-page="${i}">${i}</button>`;
  }
  el.innerHTML = html;
  el.querySelectorAll("button").forEach((b) =>
    b.addEventListener("click", () => loadReturns(Number(b.dataset.page)))
  );
}

document.getElementById("btnFilter").addEventListener("click", () => loadReturns(1));
document.getElementById("qSearch").addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadReturns(1);
});
document.getElementById("btnSync").addEventListener("click", async (e) => {
  e.target.disabled = true;
  e.target.textContent = "Đang đồng bộ...";
  try {
    const res = await fetch("/api/returns/sync-now", { method: "POST" });
    const data = await res.json();
    if (!data.ok) alert("Lỗi đồng bộ: " + data.error);
  } catch (err) {
    alert("Lỗi: " + err.message);
  }
  e.target.disabled = false;
  e.target.textContent = "🔄 Đồng bộ ngay";
  loadReturns(currentPage);
  loadStats();
});

(async function init() {
  await loadConfig();
  await loadStats();
  await loadReturns(1);
})();
