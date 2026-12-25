let state = loadState();
let currentFilter = "all";
let calOffset = 0;
let modalTileIndex = null;
let editingChartId = null;
let editingTxId = null;
let lockedRandomWeights = null;
let lockedRandomKey = "";
let pressTimer = null;
let triggeredLong = false;

const I18N = {
  ur: {
    welcomeSub: "خوش آمدید • ذاتی بچت",
    totalSavingsAll: "مجموعی چارٹ بچت",
    targetLbl: "ہدف:",
    remLbl: "باقی:",
    activeChartLbl: "فعال چارٹ",
    walletBalance: "والٹ بیلنس",
    todaySaved: "آج کی بچت",
    newChart: "نیا چارٹ",
    randomPick: "رینڈم",
    wallet: "والٹ",
    undo: "ان ڈو",
    edit: "ایڈٹ",
    changeChart: "بدلیں",
    gridHint: "ٹیپ: ٹک/ان مارک | لمبا دبانے پر جزوی رقم و نوٹ",
    goals: "اہداف",
    envelopes: "انویلپس",
    add: "شامل",
    recentTx: "حالیہ ٹرانزیکشنز",
    viewAll: "سب",
    myCharts: "چارٹس",
    create: "بنائیں",
    all: "سب",
    preset: "پری سیٹ",
    custom: "کسٹم",
    completed: "مکمل",
    archived: "آرکائیو",
    createChartTitle: "نیا چارٹ بنائیں",
    saveChart: "چارٹ محفوظ کریں",
    history: "ہسٹری و کیلنڈر",
    statistics: "انسائٹس و اہداف",
    settings: "سیٹنگز",
    pinTitle: "ایپ لاک",
    pinPrompt: "4 ہندسوں کا PIN درج کریں",
    unlock: "کھولیں",
    navHome: "ہوم",
    navCharts: "چارٹس",
    navCreate: "کریئیٹ",
    navHistory: "ہسٹری",
    navInsights: "انسائٹس",
    updateAvailable: "نیا ورژن دستیاب ہے",
    updateNow: "اپ ڈیٹ"
  },
  en: {
    welcomeSub: "Welcome • Personal Savings",
    totalSavingsAll: "Total Chart Savings",
    targetLbl: "Target:",
    remLbl: "Left:",
    activeChartLbl: "Active Chart",
    walletBalance: "Wallet Balance",
    todaySaved: "Today Saved",
    newChart: "New Chart",
    randomPick: "Random",
    wallet: "Wallet",
    undo: "Undo",
    edit: "Edit",
    changeChart: "Switch",
    gridHint: "Tap: Tick/Clear | Long press: Partial & Note",
    goals: "Goals",
    envelopes: "Envelopes",
    add: "Add",
    recentTx: "Recent Transactions",
    viewAll: "All",
    myCharts: "Charts",
    create: "Create",
    all: "All",
    preset: "Preset",
    custom: "Custom",
    completed: "Completed",
    archived: "Archived",
    createChartTitle: "Create Savings Chart",
    saveChart: "Save Chart",
    history: "History & Calendar",
    statistics: "Insights & Goals",
    settings: "Settings",
    pinTitle: "App Lock",
    pinPrompt: "Enter 4-digit PIN",
    unlock: "Unlock",
    navHome: "Home",
    navCharts: "Charts",
    navCreate: "Create",
    navHistory: "History",
    navInsights: "Insights",
    updateAvailable: "Update available",
    updateNow: "Update"
  }
};

function fmt(n) { return "Rs. " + Math.round(Number(n) || 0).toLocaleString("en-PK"); }
function t(k) { return (I18N[state.settings.lang] || I18N.ur)[k] || k; }
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(window._t);
  window._t = setTimeout(() => el.classList.add("hidden"), 2300);
}

function recordTx(type, chart, tile, amount, prevAmount, newAmount, note = "") {
  state.transactions.unshift({
    id: "tx_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    date: localDateISO(),
    time: new Date().toTimeString().slice(0, 5),
    chartId: chart ? chart.id : "",
    chartTitle: chart ? chart.title : "Wallet",
    boxId: tile ? tile.index : null,
    type,
    amount: Math.max(0, Math.round(amount)),
    prevAmount: Math.max(0, Math.round(prevAmount)),
    newAmount: Math.max(0, Math.round(newAmount)),
    note: safeText(note)
  });
}

function switchTab(tab) {
  document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  const targetView = document.getElementById("tab-" + tab);
  if (targetView) targetView.classList.add("active");
  const navBtn = document.querySelector(`.nav-btn[data-tab="${tab}"]`);
  if (navBtn) navBtn.classList.add("active");
  if (tab === "home") renderHome();
  if (tab === "charts") renderCharts();
  if (tab === "create") { populateCategorySelects(); toggleManualBuilder(); updateCustomPreview(); }
  if (tab === "history") { renderCalendar(); renderHistory(); }
  if (tab === "stats") renderStats();
}

function renderHome() {
  const profileName = safeText(state.settings.profileName || "دوست").slice(0, 32) || "دوست";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صبح بخیر" : hour < 17 ? "دوپہر بخیر" : "شام بخیر";
  const greetEl = document.getElementById("home-greeting");
  const nameEl = document.getElementById("home-profile-name");
  const avatarEl = document.getElementById("profile-avatar");
  const dateEl = document.getElementById("home-date");
  if (greetEl) greetEl.textContent = state.settings.lang === "ur" ? `السلام علیکم • ${greeting}` : (hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
  if (nameEl) nameEl.textContent = profileName;
  if (avatarEl) avatarEl.textContent = profileName.slice(0, 1).toUpperCase();
  if (dateEl) dateEl.textContent = new Intl.DateTimeFormat(state.settings.lang === "ur" ? "ur-PK" : "en-PK", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const profileLabel = document.getElementById("settings-profile-label");
  if (profileLabel) profileLabel.textContent = profileName;
  const sum = Engine.computeSummary(state);
  const pct = sum.totalPlannedTarget ? Math.min(100, Math.round((sum.totalChartSavings / sum.totalPlannedTarget) * 100)) : 0;

  document.getElementById("home-total-saved").textContent = fmt(sum.totalChartSavings);
  document.getElementById("home-total-target").textContent = fmt(sum.totalPlannedTarget);
  document.getElementById("home-total-rem").textContent = fmt(sum.totalRemaining);
  document.getElementById("home-percent-badge").textContent = pct + "%";
  document.getElementById("home-progress-fill").style.width = pct + "%";

  document.getElementById("home-active-saved").textContent = fmt(sum.activeChartSaved);
  document.getElementById("home-wallet-bal").textContent = fmt(sum.walletBalance);
  document.getElementById("home-today-saved").textContent = fmt(sum.todaySaved);

  const ch = sum.activeChart;
  if (!ch) return;
  const chSaved = Engine.chartSaved(ch);
  const chTarget = Engine.chartTarget(ch);
  const chPct = chTarget ? Math.min(100, Math.round((chSaved / chTarget) * 100)) : 0;
  const doneCount = ch.tiles.filter(x => x.status === "tick").length;

  document.getElementById("active-chart-title").textContent = ch.title;
  document.getElementById("active-chart-meta").textContent = `${doneCount}/${ch.tiles.length} • ${fmt(chSaved)} / ${fmt(chTarget)} (${fmt(Math.max(0, chTarget - chSaved))} left)`;
  document.getElementById("active-chart-progress").style.width = chPct + "%";
  document.getElementById("smart-suggestion-box").textContent = Engine.smartSuggestion(ch, sum);

  const grid = document.getElementById("active-chart-grid");
  grid.classList.toggle("compact", ch.tiles.length >= 50);

  const frag = document.createDocumentFragment();
  ch.tiles.forEach(tile => {
    const saved = Engine.tileSaved(tile);
    const cls = tile.status === "tick" ? "tick" : tile.status === "cross" ? "cross" : saved > 0 ? "partial" : "";
    const div = document.createElement("div");
    div.className = "tile " + cls;
    div.tabIndex = 0;
    div.dataset.index = tile.index;
    const sub = saved > 0 && tile.status !== "tick" ? `${Math.round((saved / Math.max(1, tile.amount)) * 100)}%` : tile.status === "tick" ? "✓" : tile.status === "cross" ? "✕" : "";
    div.innerHTML = `<span class="t-idx">${tile.label}</span><span class="t-amt">${tile.amount}</span><span class="t-sub">${sub}</span>`;
    frag.appendChild(div);
  });
  grid.replaceChildren(frag);

  document.getElementById("home-goals-list").innerHTML = state.goals.slice(0, 3).map(g => {
    const s = Engine.goalSaved(state, g);
    const p = g.target ? Math.min(100, Math.round((s / g.target) * 100)) : 0;
    return `<div class="mini-row"><span><strong>${g.name}</strong> <small>${fmt(s)}/${fmt(g.target)}</small></span><span class="badge">${p}%</span></div>`;
  }).join("") || "<small>—</small>";

  document.getElementById("home-envelopes-list").innerHTML = state.envelopes.length ? state.envelopes.map(e => {
    const p = e.target ? Math.min(100, Math.round((e.savedAmount / e.target) * 100)) : 0;
    return `<div class="mini-row"><div><strong>${e.name}</strong> <small>${fmt(e.savedAmount)}/${fmt(e.target)} (${p}%)</small></div><button type="button" class="btn small outline" onclick="depositEnvelope('${e.id}')">+500</button></div>`;
  }).join("") : "<small>—</small>";

  document.getElementById("home-recent-tx").innerHTML = state.transactions.slice(0, 5).map(tx =>
    `<div class="mini-row"><span><small>${tx.date}</small> [${tx.type}] ${tx.chartTitle} ${tx.boxId ? "#" + tx.boxId : ""}</span><strong>${fmt(tx.amount)}</strong></div>`
  ).join("") || "<small>—</small>";
}

function bindGridEvents() {
  const g = document.getElementById("active-chart-grid");
  const clear = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
  g.addEventListener("pointerdown", e => {
    const el = e.target.closest(".tile"); if (!el) return;
    triggeredLong = false;
    const idx = parseInt(el.dataset.index, 10);
    pressTimer = setTimeout(() => { triggeredLong = true; openTileModal(idx); }, 450);
  });
  g.addEventListener("pointerup", clear);
  g.addEventListener("pointercancel", clear);
  g.addEventListener("pointerleave", clear);
  g.addEventListener("click", e => {
    const el = e.target.closest(".tile"); if (!el || triggeredLong) return;
    const idx = parseInt(el.dataset.index, 10);
    const ch = Engine.computeSummary(state).activeChart;
    const tile = ch.tiles.find(x => x.index === idx);
    const prev = Engine.tileSaved(tile);
    const nextStatus = tile.status === "none" ? "tick" : tile.status === "tick" ? "cross" : "none";
    tile.status = nextStatus;
    tile.savedAmount = nextStatus === "tick" ? tile.amount : 0;
    tile.markedAt = nextStatus === "none" ? null : new Date().toISOString();
    recordTx(nextStatus === "tick" ? "deposit" : "correction", ch, tile, Math.abs(Engine.tileSaved(tile) - prev), prev, Engine.tileSaved(tile), "Toggle");
    saveState(state); renderHome();
  });
}

function openEditActiveChart() {
  const ch = Engine.computeSummary(state).activeChart;
  if (ch) openEditChart(ch.id);
}

function openRandomChallenge() {
  const ch = Engine.computeSummary(state).activeChart;
  const openTiles = ch.tiles.filter(t => t.status !== "tick");
  if (!openTiles.length) return showToast("Chart complete!");
  openTileModal(openTiles[Math.floor(Math.random() * openTiles.length)].index);
}

function openTileModal(index) {
  modalTileIndex = index;
  const ch = Engine.computeSummary(state).activeChart;
  const tile = ch.tiles.find(x => x.index === index);
  const saved = Engine.tileSaved(tile);
  document.getElementById("tile-modal-title").textContent = `${ch.title} — ${tile.label}`;
  document.getElementById("tile-modal-meta").textContent = `Target: ${fmt(tile.amount)} | Saved: ${fmt(saved)} | Rem: ${fmt(Math.max(0, tile.amount - saved))}`;
  document.getElementById("tile-partial-input").value = "";
  document.getElementById("tile-note-input").value = tile.note || "";
  openModal("tile-modal");
}

function applyTileModal(status) {
  const ch = Engine.computeSummary(state).activeChart;
  const tile = ch.tiles.find(x => x.index === modalTileIndex);
  const prev = Engine.tileSaved(tile);
  const note = document.getElementById("tile-note-input").value;
  tile.status = status; tile.note = safeText(note);
  tile.savedAmount = status === "tick" ? tile.amount : 0;
  recordTx(status === "tick" ? "deposit" : "correction", ch, tile, Math.abs(Engine.tileSaved(tile) - prev), prev, Engine.tileSaved(tile), note);
  saveState(state); closeModal("tile-modal"); renderHome();
}

function applyPartialDeposit() {
  const add = Math.round(Number(document.getElementById("tile-partial-input").value) || 0);
  if (add < 1) return showToast("Valid PKR required");
  const ch = Engine.computeSummary(state).activeChart;
  const tile = ch.tiles.find(x => x.index === modalTileIndex);
  const prev = Engine.tileSaved(tile);
  const next = Math.min(tile.amount, prev + add);
  tile.savedAmount = next;
  tile.status = next >= tile.amount ? "tick" : "none";
  tile.note = safeText(document.getElementById("tile-note-input").value);
  recordTx(next >= tile.amount ? "deposit" : "partial_deposit", ch, tile, next - prev, prev, next, tile.note);
  saveState(state); closeModal("tile-modal"); renderHome();
}

function undoLastAction() {
  const undone = new Set(state.transactions.filter(x => x.type === "undo" && x.undoOf).map(x => x.undoOf));
  const last = state.transactions.find(x => !["undo", "adjustment"].includes(x.type) && !undone.has(x.id));
  if (!last) return showToast("Nothing to undo");
  if (last.walletId) {
    state.walletLedger = state.walletLedger.filter(w => w.id !== last.walletId);
  } else {
    const ch = state.charts.find(c => c.id === last.chartId);
    const tile = ch && ch.tiles.find(t => t.index === last.boxId);
    if (tile) {
      tile.savedAmount = Math.max(0, Math.min(tile.amount, Number(last.prevAmount) || 0));
      tile.status = tile.savedAmount >= tile.amount ? "tick" : "none";
      tile.markedAt = null;
    }
  }
  state.transactions.unshift({
    id: "tx_" + Date.now() + "_undo", date: localDateISO(),
    time: new Date().toTimeString().slice(0, 5), chartId: last.chartId || "",
    chartTitle: last.chartTitle || "Wallet", boxId: last.boxId ?? null,
    type: "undo", amount: Math.max(0, Number(last.amount) || 0),
    prevAmount: last.newAmount || 0, newAmount: last.prevAmount || 0,
    note: "Undo", undoOf: last.id
  });
  saveState(state); renderHome(); renderWallet(); renderHistory(); showToast("↩");
}

/* Charts */
function filterCharts(f, btn) {
  currentFilter = f;
  document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  renderCharts();
}

function renderCharts() {
  const q = (document.getElementById("charts-search")?.value || "").toLowerCase();
  const rows = state.charts.filter(c => {
    const matchQ = !q || c.title.toLowerCase().includes(q) || (c.category || "").toLowerCase().includes(q);
    if (!matchQ) return false;
    const done = Engine.chartTarget(c) > 0 && Engine.chartSaved(c) >= Engine.chartTarget(c);
    if (currentFilter === "archived") return c.archived;
    if (c.archived) return false;
    if (currentFilter === "preset") return c.type === "preset";
    if (currentFilter === "custom") return c.type === "custom";
    if (currentFilter === "completed") return done;
    return true;
  });

  document.getElementById("charts-list").innerHTML = rows.map(c => {
    const saved = Engine.chartSaved(c), target = Engine.chartTarget(c);
    const pct = target ? Math.round((saved / target) * 100) : 0;
    return `<div class="chart-item ${c.id === state.activeChartId ? "active-border" : ""}">
      <div class="row-between"><strong style="color:${c.color}">${c.title}</strong><span class="badge">${pct}%</span></div>
      <small>${c.category} • ${fmt(saved)} / ${fmt(target)} • Rem: ${fmt(Math.max(0, target - saved))}</small>
      <div class="progress-bar thin" style="margin-top:6px;"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="item-actions">
        <button type="button" class="btn small primary" onclick="activateChart('${c.id}')">Open</button>
        <button type="button" class="btn small outline" onclick="openEditChart('${c.id}')">Edit</button>
        <button type="button" class="btn small outline" onclick="duplicateChart('${c.id}')">Duplicate</button>
        <button type="button" class="btn small outline" onclick="toggleArchiveChart('${c.id}')">${c.archived ? "Unarchive" : "Archive"}</button>
        ${c.type === "custom" ? `<button type="button" class="btn small outline" onclick="deleteChartToTrash('${c.id}')">Delete</button>` : ""}
      </div></div>`;
  }).join("") || "<div class='card'><small>—</small></div>";

  document.getElementById("templates-list").innerHTML = state.templates.map(tp =>
    `<div class="mini-row"><span>${tp.title} (${tp.tiles.length})</span><button type="button" class="btn small outline" onclick="useTemplate('${tp.id}')">Use</button></div>`
  ).join("") || "<small>No templates</small>";
}

function activateChart(id) { state.activeChartId = id; saveState(state); switchTab("home"); }
function duplicateChart(id) {
  const src = state.charts.find(c => c.id === id); if (!src) return;
  const copy = JSON.parse(JSON.stringify(src));
  copy.id = "custom_" + Date.now(); copy.type = "custom"; copy.title += " (Copy)"; copy.archived = false;
  copy.tiles.forEach(t => { t.status = "none"; t.savedAmount = 0; });
  state.charts.unshift(copy); saveState(state); renderCharts(); showToast("Duplicated");
}
function saveActiveAsTemplate() {
  const ch = Engine.computeSummary(state).activeChart;
  state.templates.unshift({ id: "tpl_" + Date.now(), title: ch.title, color: ch.color, category: ch.category, tiles: ch.tiles.map(t => ({ index: t.index, label: t.label, amount: t.amount })) });
  saveState(state); renderCharts(); showToast("Template saved");
}
function useTemplate(id) {
  const tpl = state.templates.find(x => x.id === id); if (!tpl) return;
  const ch = { id: "custom_" + Date.now(), title: tpl.title, type: "custom", category: tpl.category || "Personal", color: tpl.color || "#14243A", archived: false, tiles: tpl.tiles.map(t => ({ ...t, savedAmount: 0, status: "none", note: "" })), createdAt: localDateISO() };
  ch.targetTotal = Engine.chartTarget(ch);
  state.charts.unshift(ch); state.activeChartId = ch.id; saveState(state); switchTab("home");
}
function toggleArchiveChart(id) { const c = state.charts.find(x => x.id === id); if (c) { c.archived = !c.archived; saveState(state); renderCharts(); renderHome(); } }
function deleteChartToTrash(id) {
  if (!confirm("Move chart to Trash?")) return;
  const idx = state.charts.findIndex(c => c.id === id); if (idx < 0) return;
  const [removed] = state.charts.splice(idx, 1);
  state.trash.charts.unshift(removed);
  if (state.activeChartId === id) state.activeChartId = state.charts[0].id;
  saveState(state); renderCharts(); renderHome();
}
function openEditChart(id) {
  editingChartId = id; populateCategorySelects();
  const c = state.charts.find(x => x.id === id); if (!c) return;
  document.getElementById("edit-chart-title").value = c.title;
  document.getElementById("edit-chart-category").value = c.category || "Personal";
  document.getElementById("edit-chart-color").value = c.color || "#14243A";
  openModal("edit-chart-modal");
}
function saveChartEdit() {
  const c = state.charts.find(x => x.id === editingChartId); if (!c) return;
  c.title = safeText(document.getElementById("edit-chart-title").value) || c.title;
  c.category = document.getElementById("edit-chart-category").value;
  c.color = document.getElementById("edit-chart-color").value;
  saveState(state); closeModal("edit-chart-modal"); renderHome(); renderCharts();
}

/* Custom Builder with Locked Random Preview */
function populateCategorySelects() {
  const opts = state.categories.map(c => `<option value="${c}">${c}</option>`).join("");
  document.getElementById("cc-category").innerHTML = opts;
  document.getElementById("edit-chart-category").innerHTML = opts;
  document.getElementById("g-chart").innerHTML = `<option value="">Manual Allocation</option>` + state.charts.map(c => `<option value="${c.id}">${c.title}</option>`).join("");
}
function toggleManualBuilder() {
  const mode = document.getElementById("cc-mode").value;
  const isManual = mode === "manual";
  document.getElementById("cc-target-wrap").classList.toggle("hidden", isManual);
  document.getElementById("reroll-random-btn").classList.toggle("hidden", mode !== "random");
  const wrap = document.getElementById("manual-boxes-builder");
  wrap.classList.toggle("hidden", !isManual);
  if (!isManual) return;
  const n = Math.min(365, Math.max(2, parseInt(document.getElementById("cc-boxes").value, 10) || 5));
  wrap.innerHTML = Array.from({ length: n }, (_, i) => `<input type="number" class="manual-amt" min="1" value="${(i + 1) * 100}" placeholder="Box ${i + 1}" oninput="updateCustomPreview()">`).join("");
}
function ensureLockedRandomWeights(n, target) {
  const key = `${n}:${target}`;
  if (lockedRandomKey !== key || !lockedRandomWeights || lockedRandomWeights.length !== n) {
    lockedRandomWeights = Array.from({ length: n }, () => Math.floor(Math.random() * 5) + 1);
    lockedRandomKey = key;
  }
  return buildTiles(n, "split", target).map((t, i) => ({ ...t, _w: lockedRandomWeights[i] }));
}
function rerollRandomPreview() { lockedRandomKey = ""; updateCustomPreview(); }
function buildLockedTiles(n, mode, target) {
  if (mode !== "random") return buildTiles(n, mode, target);
  const w = ensureLockedRandomWeights(n, target).map(x => x._w);
  const sumW = w.reduce((a, b) => a + b, 0) || 1;
  const raw = w.map(x => (x / sumW) * target);
  const floors = raw.map(v => Math.max(1, Math.floor(v)));
  let diff = target - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((v, idx) => ({ idx, frac: v - Math.floor(v) })).sort((a, b) => (diff >= 0 ? b.frac - a.frac : a.frac - b.frac));
  let guard = 0;
  while (diff !== 0 && order.length && guard++ < order.length * 8) {
    const k = order[guard % order.length].idx;
    if (diff > 0) { floors[k] += 1; diff--; } else if (floors[k] > 1) { floors[k] -= 1; diff++; }
  }
  const cur = floors.reduce((a, b) => a + b, 0);
  if (cur !== target && floors.length) floors[floors.length - 1] = Math.max(0, floors[floors.length - 1] + (target - cur));
  return floors.map((amount, i) => ({ index: i + 1, label: `#${i + 1}`, amount, savedAmount: 0, status: "none", markedAt: null, note: "" }));
}
function updateCustomPreview() {
  const mode = document.getElementById("cc-mode").value;
  const n = Math.min(365, Math.max(2, parseInt(document.getElementById("cc-boxes").value, 10) || 20));
  if (mode === "manual") {
    const vals = Array.from(document.querySelectorAll(".manual-amt")).map(i => Math.max(0, Number(i.value) || 0));
    document.getElementById("cc-preview").textContent = `${vals.length} boxes = ${fmt(vals.reduce((a, b) => a + b, 0))}`;
    return;
  }
  const target = Math.max(1, parseInt(document.getElementById("cc-amount").value, 10) || 5000);
  const tiles = buildLockedTiles(n, mode, target);
  document.getElementById("cc-preview").textContent = `${n} boxes (${mode}) = ${fmt(tiles.reduce((s, x) => s + x.amount, 0))}`;
}
function saveCustomChart(e) {
  e.preventDefault();
  const title = safeText(document.getElementById("cc-name").value);
  if (!title) return showToast("Name required");
  const category = document.getElementById("cc-category").value;
  const color = document.getElementById("cc-color").value;
  const mode = document.getElementById("cc-mode").value;
  const n = Math.min(365, Math.max(2, parseInt(document.getElementById("cc-boxes").value, 10) || 20));
  const manual = mode === "manual" ? Array.from(document.querySelectorAll(".manual-amt")).map(i => Math.max(1, Number(i.value) || 100)) : null;
  const target = manual ? manual.reduce((a, b) => a + b, 0) : Math.max(1, parseInt(document.getElementById("cc-amount").value, 10) || 5000);
  const tiles = manual ? buildTiles(n, "manual", target, manual) : buildLockedTiles(n, mode, target);
  const ch = { id: "custom_" + Date.now(), title, type: "custom", category, mode, color, archived: false, tiles, targetTotal: Engine.chartTarget({ tiles }), createdAt: localDateISO() };
  state.charts.unshift(ch); state.activeChartId = ch.id; lockedRandomKey = "";
  saveState(state); e.target.reset(); switchTab("home"); showToast("Saved");
}

/* Calendar & History */
function shiftCalMonth(d) { calOffset += d; renderCalendar(); }
function renderCalendar() {
  const base = new Date(); base.setMonth(base.getMonth() + calOffset);
  const y = base.getFullYear(), m = base.getMonth();
  document.getElementById("cal-month-label").textContent = `${y}-${String(m + 1).padStart(2, "0")}`;
  const firstDay = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const sum = Engine.computeSummary(state);
  let html = Array(firstDay).fill("<span></span>").join("");
  for (let d = 1; d <= days; d++) {
    const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const amt = sum.byDate[iso] || 0;
    const hasPartial = state.transactions.some(tx => tx.date === iso && tx.type === "partial_deposit");
    const cls = amt > 0 ? (hasPartial ? "partial" : "active") : "";
    html += `<div class="cal-day ${cls}" onclick="showDayDetail('${iso}')">${d}</div>`;
  }
  document.getElementById("calendar-grid").innerHTML = html;
}
function showDayDetail(iso) {
  const dayTxs = state.transactions.filter(tx => tx.date === iso);
  const tot = dayTxs.filter(tx => tx.type === "deposit" || tx.type === "partial_deposit").reduce((s, x) => s + x.amount, 0);
  document.getElementById("cal-day-detail").textContent = `${iso}: ${fmt(tot)} (${dayTxs.length} entries)`;
}
function renderHistory() {
  const q = (document.getElementById("history-search").value || "").toLowerCase();
  const typeF = document.getElementById("history-type-filter").value;
  const rows = state.transactions.filter(tx => (typeF === "all" || tx.type === typeF) && (tx.chartTitle.toLowerCase().includes(q) || tx.note.toLowerCase().includes(q) || tx.date.includes(q)));
  document.getElementById("history-list").innerHTML = rows.slice(0, 80).map(tx => `
    <div class="history-item">
      <div class="row-between"><strong>[${tx.type}] ${fmt(tx.amount)}</strong><small>${tx.date} ${tx.time}</small></div>
      <small>${tx.chartTitle} ${tx.boxId ? "#" + tx.boxId : ""}</small>
      ${tx.note ? `<div><small>${tx.note}</small></div>` : ""}
      <div class="item-actions">
        <button type="button" class="btn small outline" onclick="openEditTx('${tx.id}')">Edit</button>
        <button type="button" class="btn small outline" onclick="deleteTxToTrash('${tx.id}')">Delete</button>
      </div>
    </div>`).join("") || "<div class='card'><small>—</small></div>";
}
function openEditTx(id) { editingTxId = id; const tx = state.transactions.find(x => x.id === id); document.getElementById("edit-tx-amount").value = tx.amount; document.getElementById("edit-tx-note").value = tx.note; openModal("edit-tx-modal"); }
function saveTxEdit() {
  const tx = state.transactions.find(x => x.id === editingTxId); if (!tx) return;
  const newAmt = Math.max(1, Math.round(Number(document.getElementById("edit-tx-amount").value) || tx.amount));
  const note = safeText(document.getElementById("edit-tx-note").value);
  recordTx("adjustment", null, null, Math.abs(newAmt - tx.amount), tx.amount, newAmt, note || "Edit");
  tx.amount = newAmt; tx.note = note;
  saveState(state); closeModal("edit-tx-modal"); renderHistory(); renderHome();
}
function deleteTxToTrash(id) {
  if (!confirm("Delete transaction? Chart target remains intact.")) return;
  const idx = state.transactions.findIndex(x => x.id === id); if (idx < 0) return;
  const [removed] = state.transactions.splice(idx, 1);
  state.trash.records.unshift(removed);
  saveState(state); renderHistory(); renderHome();
}

/* Stats */
function renderStats() {
  const s = Engine.computeSummary(state);
  document.getElementById("stats-cards").innerHTML = `
    <div class="stat-box"><small>Total Savings</small><strong>${fmt(s.totalChartSavings)}</strong></div>
    <div class="stat-box"><small>Wallet Balance</small><strong>${fmt(s.walletBalance)}</strong></div>
    <div class="stat-box"><small>Avg Daily / Monthly</small><strong>${fmt(s.avgDaily)} / ${fmt(s.avgMonthly)}</strong></div>
    <div class="stat-box"><small>Streak (Cur / Best)</small><strong>${s.currentStreak}d / ${s.longestStreak}d</strong></div>`;

  const period = document.getElementById("graph-period").value;
  const srcMap = period === "daily" ? s.byDate : period === "yearly" ? s.byYear : s.byMonth;
  const entries = Object.entries(srcMap).slice(-6);
  const maxVal = Math.max(1, ...entries.map(e => e[1]));
  const bars = entries.map(([k, v], i) => {
    const h = Math.max(6, Math.round((v / maxVal) * 90));
    return `<rect x="${i * 48 + 10}" y="${100 - h}" width="28" height="${h}" rx="4" fill="#D6B36A"/><text x="${i * 48 + 24}" y="114" font-size="8" text-anchor="middle" fill="currentColor">${k.slice(-5)}</text>`;
  }).join("");
  document.getElementById("monthly-chart-svg").innerHTML = `<svg viewBox="0 0 300 120" width="100%">${bars}</svg>`;
  document.getElementById("insights-box").textContent = `Best Day: ${s.highestDay[0]} (${fmt(s.highestDay[1])}) • Best Month: ${s.highestMonth[0]} (${fmt(s.highestMonth[1])}) • Left: ${fmt(s.totalRemaining)}`;

  const now = new Date();
  document.getElementById("goals-list").innerHTML = state.goals.map(g => {
    const saved = Engine.goalSaved(state, g);
    const pct = g.target ? Math.min(100, Math.round((saved / g.target) * 100)) : 0;
    const rem = Math.max(0, g.target - saved);
    let cd = "";
    if (g.date) {
      const daysLeft = Math.ceil((new Date(g.date) - now) / 86400000);
      cd = daysLeft >= 0 ? `${daysLeft}d left (~${fmt(Math.ceil(rem / Math.max(1, daysLeft)))}/d)` : "Date passed";
    }
    return `<div class="goal-item"><div class="row-between"><strong>${g.name}</strong><small>${pct}%</small></div>
      <small>${fmt(saved)} / ${fmt(g.target)} • ${cd}</small>
      <div class="progress-bar thin" style="margin-top:6px;"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="item-actions">
        ${!g.chartId ? `<button type="button" class="btn small outline" onclick="allocateGoal('${g.id}',500)">+500</button>` : ""}
        ${g.date && new Date(g.date) < now ? `<button type="button" class="btn small outline" onclick="extendGoalDate('${g.id}')">Extend</button>` : ""}
      </div></div>`;
  }).join("") || "<small>—</small>";

  const badges = [
    ["1st", s.totalChartSavings > 0], ["1K", s.totalChartSavings >= 1000], ["5K", s.totalChartSavings >= 5000],
    ["10K", s.totalChartSavings >= 10000], ["50K", s.totalChartSavings >= 50000], ["100K", s.totalChartSavings >= 100000],
    ["10d", s.longestStreak >= 10], ["30d", s.longestStreak >= 30], ["Done", s.completedChartsCount >= 1]
  ];
  document.getElementById("achievements-grid").innerHTML = badges.map(([lbl, ok]) => `<div class="badge-item ${ok ? "unlocked" : ""}">${lbl}</div>`).join("");
}

function allocateGoal(id, amt) { const g = state.goals.find(x => x.id === id); if (g) { g.allocatedAmount += amt; saveState(state); renderStats(); renderHome(); } }
function extendGoalDate(id) { const d = prompt("New date (YYYY-MM-DD):"); const g = state.goals.find(x => x.id === id); if (g && d) { g.date = d; saveState(state); renderStats(); } }

/* Envelopes, Wallet, Modals, Trash */
function addEnvelope(e) { e.preventDefault(); state.envelopes.unshift({ id: "env_" + Date.now(), name: safeText(document.getElementById("env-name").value), target: Math.max(1, Number(document.getElementById("env-target").value) || 1000), savedAmount: 0 }); saveState(state); e.target.reset(); closeModal("envelope-modal"); renderHome(); }
function depositEnvelope(id) { const env = state.envelopes.find(x => x.id === id); if (!env) return; env.savedAmount += 500; recordTx("deposit", null, null, 500, env.savedAmount - 500, env.savedAmount, "Envelope: " + env.name); saveState(state); renderHome(); }

function openModal(id) {
  if (id === "wallet-modal") renderWallet();
  if (id === "goal-modal") populateCategorySelects();
  if (id === "trash-modal") renderTrash();
  document.getElementById(id).classList.remove("hidden");
}
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }

function renderWallet() {
  const s = Engine.computeSummary(state);
  document.getElementById("w-total-in").textContent = fmt(s.deposits);
  document.getElementById("w-total-out").textContent = fmt(s.withdrawals);
  document.getElementById("w-balance").textContent = fmt(s.walletBalance);
  document.getElementById("wallet-history").innerHTML = state.walletLedger.slice(0, 12).map(w =>
    `<div class="mini-row"><span>${w.type === "deposit" ? "+" : "-"} ${fmt(w.amount)} <small>(${w.date})</small></span><button type="button" class="del-mini" onclick="deleteWallet('${w.id}')">✕</button></div>`
  ).join("") || "<small>—</small>";
}
function addWalletEntry(e) {
  e.preventDefault();
  const type = document.getElementById("w-type").value;
  const amt = Math.round(Number(document.getElementById("w-amount").value) || 0);
  const note = safeText(document.getElementById("w-note").value);
  if (amt < 1) return;
  const walletId = "w_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
  state.walletLedger.unshift({ id: walletId, type, amount: amt, note, date: localDateISO() });
  recordTx(type === "deposit" ? "deposit" : "withdrawal", null, null, amt, 0, amt, note || "Wallet");
  state.transactions[0].walletId = walletId;
  saveState(state); e.target.reset(); renderWallet(); renderHome();
}
function deleteWallet(id) {
  if (!confirm("Delete wallet entry?")) return;
  state.walletLedger = state.walletLedger.filter(w => w.id !== id);
  state.transactions = state.transactions.filter(tx => tx.walletId !== id);
  saveState(state); renderWallet(); renderHistory(); renderHome();
}
function addGoal(e) {
  e.preventDefault();
  const chartId = document.getElementById("g-chart").value;
  if (chartId && state.goals.some(g => g.chartId === chartId)) return showToast("This chart is already linked to a goal");
  state.goals.push({ id: "g_" + Date.now(), name: safeText(document.getElementById("g-name").value), target: Math.max(1, Number(document.getElementById("g-target").value) || 1000), allocatedAmount: 0, date: document.getElementById("g-date").value, chartId });
  saveState(state); e.target.reset(); closeModal("goal-modal"); renderStats(); renderHome();
}

function renderTrash() {
  const chHtml = state.trash.charts.map((c, i) => `<div class="mini-row"><span>Chart: ${c.title}</span><button type="button" class="btn small outline" onclick="restoreTrashChart(${i})">Restore</button></div>`).join("");
  const txHtml = state.trash.records.map((r, i) => `<div class="mini-row"><span>Tx: ${fmt(r.amount)} (${r.date})</span><button type="button" class="btn small outline" onclick="restoreTrashTx(${i})">Restore</button></div>`).join("");
  document.getElementById("trash-list").innerHTML = (chHtml + txHtml) || "<small>Trash empty</small>";
}
function restoreTrashChart(i) { const [c] = state.trash.charts.splice(i, 1); state.charts.unshift(c); saveState(state); renderTrash(); renderCharts(); renderHome(); }
function restoreTrashTx(i) { const [r] = state.trash.records.splice(i, 1); state.transactions.unshift(r); saveState(state); renderTrash(); renderHistory(); renderHome(); }

/* Theme, Lang, PIN, Backup */
function editProfileName() {
  const current = safeText(state.settings.profileName || "");
  const entered = prompt(state.settings.lang === "ur" ? "اپنا نام درج کریں:" : "Enter your name:", current);
  if (entered === null) return;
  const clean = safeText(entered).slice(0, 32);
  if (!clean) return showToast(state.settings.lang === "ur" ? "نام خالی نہیں ہو سکتا" : "Name cannot be empty");
  state.settings.profileName = clean;
  saveState(state);
  renderHome();
  showToast(state.settings.lang === "ur" ? "پروفائل اپ ڈیٹ ہوگئی" : "Profile updated");
}

function toggleTheme() { state.settings.theme = state.settings.theme === "light" ? "dark" : "light"; document.body.className = state.settings.theme; saveState(state); applyLang(); }
function toggleLanguage() { state.settings.lang = state.settings.lang === "ur" ? "en" : "ur"; saveState(state); applyLang(); renderHome(); }
function applyLang() {
  document.documentElement.lang = state.settings.lang;
  document.documentElement.dir = state.settings.lang === "en" ? "ltr" : "rtl";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.getElementById("lang-btn").textContent = state.settings.lang === "ur" ? "EN" : "اردو";
  document.getElementById("settings-lang-label").textContent = state.settings.lang === "ur" ? "اردو" : "English";
  document.getElementById("settings-theme-label").textContent = state.settings.theme === "dark" ? "Dark" : "Light";
}
async function setupPin() {
  if (state.settings.pinHash) { state.settings.pinHash = ""; state.settings.failedPins = 0; saveState(state); document.getElementById("settings-pin-label").textContent = "Off"; return showToast("PIN removed"); }
  const p = prompt("4-digit PIN:");
  if (!/^\d{4}$/.test(p || "")) return showToast("4 digits required");
  state.settings.pinHash = await hashPin(p); saveState(state); document.getElementById("settings-pin-label").textContent = "On"; showToast("PIN enabled");
}
async function unlockApp() {
  if (Date.now() < (state.settings.lockUntil || 0)) return document.getElementById("pin-error").textContent = "Locked. Try later.";
  const h = await hashPin(document.getElementById("pin-input").value);
  if (h === state.settings.pinHash) { state.settings.failedPins = 0; saveState(state); document.getElementById("pin-lock-screen").classList.add("hidden"); }
  else { state.settings.failedPins = (state.settings.failedPins || 0) + 1; if (state.settings.failedPins >= 5) state.settings.lockUntil = Date.now() + 60000; saveState(state); document.getElementById("pin-error").textContent = "Invalid PIN"; }
}
function addCustomCategory() { const name = safeText(prompt("Category name:")); if (!name || state.categories.includes(name)) return; state.categories.push(name); saveState(state); showToast("Added"); }
function exportJSON() { state.settings.lastBackupDate = localDateISO(); saveState(state); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" })); a.download = `gridwallet-${localDateISO()}.json`; a.click(); }
function previewBackupImport(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(r.result);
      if (!Array.isArray(parsed.charts)) return showToast("Invalid backup");
      if (confirm(`Preview: ${parsed.charts.length} charts. Download current backup first?`)) exportJSON();
      if (confirm("Restore backup now?")) { state = migrateState(parsed); saveState(state); applyLang(); renderHome(); showToast("Restored"); }
    } catch { showToast("JSON error"); }
  };
  r.readAsText(f); e.target.value = "";
}
function exportCSV() {
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["ID", "Date", "Time", "Type", "Chart", "Box", "Amount", "Prev", "New", "Note"], ...state.transactions.map(x => [x.id, x.date, x.time, x.type, x.chartTitle, x.boxId, x.amount, x.prevAmount, x.newAmount, x.note])];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(esc).join(",")).join("\n")], { type: "text/csv" })); a.download = `gridwallet-${localDateISO()}.csv`; a.click();
}
function exportChartImage() {
  const ch = Engine.computeSummary(state).activeChart; if (!ch) return;
  const c = document.createElement("canvas"); c.width = 720; c.height = 380;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#14243A"; ctx.fillRect(0, 0, 720, 380);
  ctx.fillStyle = "#D6B36A"; ctx.font = "bold 26px Arial"; ctx.fillText(ch.title, 32, 60);
  ctx.fillStyle = "#FFFFFF"; ctx.font = "20px Arial"; ctx.fillText(`Saved: ${fmt(Engine.chartSaved(ch))} / ${fmt(Engine.chartTarget(ch))}`, 32, 105);
  const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = `${ch.id}.png`; a.click();
}
function resetAllData() { if (!confirm("Reset all data permanently?")) return; localStorage.removeItem(STORAGE_KEY); state = defaultState(); saveState(state); applyLang(); renderHome(); }

(function init() {
  document.body.className = state.settings.theme || "light";
  document.getElementById("settings-pin-label").textContent = state.settings.pinHash ? "On" : "Off";
  if (state.settings.pinHash) document.getElementById("pin-lock-screen").classList.remove("hidden");
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").then(reg => {
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        nw && nw.addEventListener("statechange", () => { if (nw.state === "installed" && navigator.serviceWorker.controller) document.getElementById("update-banner").classList.remove("hidden"); });
      });
    }).catch(() => {});
  }
  bindGridEvents(); populateCategorySelects(); applyLang(); renderHome();
})();
