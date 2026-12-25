const STORAGE_KEY = "gridwallet_pkr_v6";
let currentFilter = "all";
let modalTileIndex = null;
let editingChartId = null;
let editingLogId = null;
let undoStack = [];
let pressTimer = null;
let triggeredLong = false;

const I18N = {
  ur: {
    subtitle: "پاکستانی روپے بچت چارٹ", totalSaved: "کل بچت", todaySaved: "آج کی بچت",
    remaining: "باقی رقم", streak: "اسٹریک", daysUnit: "دن", newChart: "نیا",
    wallet: "والٹ", challenge: "چیلنج", undo: "ان ڈو", edit: "ایڈٹ", changeChart: "بدلیں",
    tick: "ٹک", cross: "کراس", empty: "خالی", gridHint: "ٹیپ: ٹک/کراس/خالی | لانگ پریس: نوٹ و ایڈٹ",
    myCharts: "میرے چارٹس", create: "بنائیں", all: "سب", preset: "پری میڈ", custom: "کسٹم",
    completed: "مکمل", createChartTitle: "نیا کسٹم چارٹ بنائیں", chartName: "چارٹ کا نام",
    boxCount: "باکسز کی تعداد", distributionMode: "تقسیم کا انداز",
    modeSplit: "برابر تقسیم (Equal)", modeFixed: "یکساں گرڈ (Uniform)",
    modeInc: "بڑھتی ہوئی تقسیم (Incremental)", modeRand: "رینڈم تقسیم (Random)",
    targetAmount: "کل رقم / ٹارگٹ (روپے)", baseAmount: "کل رقم / ٹارگٹ (روپے)",
    chartColor: "رنگ", saveChart: "چارٹ محفوظ کریں", history: "ریکارڈ / ہسٹری",
    calendarView: "کیلنڈر ویو", searchPlaceholder: "تلاش کریں...", statistics: "اعداد و شمار",
    chartsProgressGraph: "چارٹس کی تکمیل کا گراف", goals: "سیونگ گولز", addGoal: "گول",
    achievements: "کامیابیاں", settings: "سیٹنگز", language: "زبان", theme: "تھیم",
    pinLock: "PIN لاک", backupJson: "بیک اپ JSON", restoreJson: "ریسٹور JSON",
    exportCsv: "ایکسپورٹ CSV", exportPdf: "پرنٹ / PDF", resetAll: "ری سیٹ", noteLabel: "نوٹ",
    close: "بند کریں", save: "محفوظ کریں", editChart: "چارٹ ایڈٹ کریں", editLog: "ریکارڈ ایڈٹ کریں",
    deposits: "جمع", withdrawals: "نکالی", balance: "بیلنس", depositOpt: "ڈپازٹ (+)",
    withdrawOpt: "واپسی (-)", navHome: "ہوم", navCharts: "چارٹس", navCreate: "نیا",
    navHistory: "ہسٹری", navStats: "رپورٹس", navSettings: "سیٹنگز", pinTitle: "ایپ لاک",
    pinPrompt: "4 ہندسوں کا PIN درج کریں", unlock: "کھولیں", openBtn: "کھولیں", delBtn: "حذف"
  },
  en: {
    subtitle: "PKR Savings Grid App", totalSaved: "Total Saved", todaySaved: "Today",
    remaining: "Remaining", streak: "Streak", daysUnit: "days", newChart: "New",
    wallet: "Wallet", challenge: "Challenge", undo: "Undo", edit: "Edit", changeChart: "Switch",
    tick: "Tick", cross: "Cross", empty: "Empty", gridHint: "Tap: Tick/Cross/Clear | Long press: Note & Edit",
    myCharts: "My Charts", create: "Create", all: "All", preset: "Preset", custom: "Custom",
    completed: "Completed", createChartTitle: "Create Custom Chart", chartName: "Chart Name",
    boxCount: "Number of Boxes", distributionMode: "Split Mode",
    modeSplit: "Equal Split", modeFixed: "Uniform Grid",
    modeInc: "Incremental Split", modeRand: "Random Split",
    targetAmount: "Total Amount (PKR)", baseAmount: "Total Amount (PKR)",
    chartColor: "Color", saveChart: "Save Chart", history: "History & Records",
    calendarView: "Calendar View", searchPlaceholder: "Search...", statistics: "Statistics",
    chartsProgressGraph: "Charts Completion Graph", goals: "Savings Goals", addGoal: "Goal",
    achievements: "Achievements", settings: "Settings", language: "Language", theme: "Theme",
    pinLock: "PIN Lock", backupJson: "Backup JSON", restoreJson: "Restore JSON",
    exportCsv: "Export CSV", exportPdf: "Print / PDF", resetAll: "Reset All", noteLabel: "Note",
    close: "Close", save: "Save", editChart: "Edit Chart", editLog: "Edit Record",
    deposits: "Deposits", withdrawals: "Withdrawals", balance: "Balance", depositOpt: "Deposit (+)",
    withdrawOpt: "Withdraw (-)", navHome: "Home", navCharts: "Charts", navCreate: "Create",
    navHistory: "History", navStats: "Stats", navSettings: "Settings", pinTitle: "App Lock",
    pinPrompt: "Enter 4-digit PIN", unlock: "Unlock", openBtn: "Open", delBtn: "Delete"
  }
};

function localDateISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function normalizeToTarget(weights, targetTotal) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map(w => (w / sum) * targetTotal);
  const floors = raw.map(v => Math.max(1, Math.floor(v)));
  let diff = targetTotal - floors.reduce((a, b) => a + b, 0);

  const order = raw
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => (diff >= 0 ? b.frac - a.frac : a.frac - b.frac));

  let i = 0;
  while (diff !== 0 && order.length) {
    const targetIdx = order[i % order.length].idx;
    if (diff > 0) {
      floors[targetIdx] += 1;
      diff--;
    } else if (floors[targetIdx] > 1) {
      floors[targetIdx] -= 1;
      diff++;
    }
    i++;
    if (i > order.length * 10) break;
  }

  const currentSum = floors.reduce((a, b) => a + b, 0);
  if (currentSum !== targetTotal && floors.length) {
    floors[floors.length - 1] = Math.max(0, floors[floors.length - 1] + (targetTotal - currentSum));
  }
  return floors;
}

function buildTiles(count, mode, totalAmount) {
  const weights = [];
  for (let i = 1; i <= count; i++) {
    if (mode === "incremental") weights.push(i);
    else if (mode === "random") weights.push(Math.floor(Math.random() * 5) + 1);
    else weights.push(1); // split & fixed both use equal weights so total equals totalAmount
  }
  const amounts = normalizeToTarget(weights, totalAmount);
  return amounts.map((amount, idx) => ({
    index: idx + 1,
    amount,
    status: "none",
    markedAt: null,
    note: ""
  }));
}

function createPresetTiles(count, mode, base) {
  const tiles = [];
  for (let i = 1; i <= count; i++) {
    let amount = base;
    if (mode === "incremental") amount = base * i;
    else if (mode === "random") amount = base * (Math.floor(Math.random() * 5) + 1);
    tiles.push({ index: i, amount, status: "none", markedAt: null, note: "" });
  }
  return tiles;
}

function createPresetCharts() {
  const presets = [
    { id: "p_30", title: "30 Days Savings Challenge", tiles: createPresetTiles(30, "fixed", 500), color: "#0f2744" },
    { id: "p_50", title: "50 Days Savings Challenge", tiles: createPresetTiles(50, "fixed", 500), color: "#1d4ed8" },
    { id: "p_100", title: "100 Days Savings Challenge", tiles: createPresetTiles(100, "incremental", 100), color: "#0f766e" },
    { id: "p_365", title: "365 Days Savings Challenge", tiles: createPresetTiles(365, "fixed", 200), color: "#334155" },
    { id: "p_52w", title: "52 Weeks Savings Challenge", tiles: createPresetTiles(52, "incremental", 100), color: "#7c2d12" },
    { id: "p_10k", title: "10,000 روپے Savings Chart", tiles: createPresetTiles(20, "fixed", 500), color: "#15803d" },
    { id: "p_50k", title: "50,000 روپے Savings Chart", tiles: createPresetTiles(50, "fixed", 1000), color: "#0f2744" },
    { id: "p_100k", title: "100,000 روپے Savings Chart", tiles: createPresetTiles(50, "fixed", 2000), color: "#4338ca" },
    { id: "p_500k", title: "500,000 روپے Savings Chart", tiles: createPresetTiles(100, "fixed", 5000), color: "#92400e" }
  ];
  return presets.map(p => ({ ...p, type: "preset", targetTotal: p.tiles.reduce((s, t) => s + t.amount, 0), createdAt: new Date().toISOString() }));
}

function defaultState() {
  return { version: 6, activeChartId: "p_30", settings: { lang: "ur", theme: "light", pin: "" }, charts: createPresetCharts(), logs: [], wallet: [], goals: [] };
}

let state = loadState();
function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return parsed && Array.isArray(parsed.charts) && parsed.charts.length ? parsed : defaultState();
  } catch { return defaultState(); }
}
function saveState() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function t(key) { return (I18N[state.settings.lang] || I18N.ur)[key] || key; }
function fmt(num) { return "Rs. " + Number(num || 0).toLocaleString("en-PK"); }

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.classList.remove("hidden");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
}

function applyTranslations() {
  const lang = state.settings.lang || "ur";
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.getElementById("lang-btn").textContent = lang === "ur" ? "EN" : "اردو";
  document.getElementById("settings-lang-label").textContent = lang === "ur" ? "اردو" : "English";
  document.getElementById("settings-theme-label").textContent = state.settings.theme === "dark" ? "Dark" : "Light";
  updateCustomPreview();
}

function updateCustomPreview() {
  const boxes = Math.min(365, Math.max(5, parseInt(document.getElementById("cc-boxes").value, 10) || 30));
  const mode = document.getElementById("cc-mode").value;
  const totalAmount = Math.max(10, parseInt(document.getElementById("cc-amount").value, 10) || 5000);
  const labelEl = document.getElementById("cc-amount-label");
  const prevEl = document.getElementById("cc-preview");

  labelEl.textContent = t("targetAmount");
  const sample = buildTiles(boxes, mode, totalAmount);
  const minVal = Math.min(...sample.map(x => x.amount));
  const maxVal = Math.max(...sample.map(x => x.amount));
  const sumVal = sample.reduce((s, x) => s + x.amount, 0);

  if (mode === "split" || mode === "fixed") {
    prevEl.textContent = `${boxes} خانے × ~${Math.round(totalAmount / boxes)} = ${fmt(sumVal)}`;
  } else {
    prevEl.textContent = `${boxes} خانے (${minVal} تا ${maxVal}) = ${fmt(sumVal)}`;
  }
}

function getActiveChart() { return state.charts.find(c => c.id === state.activeChartId) || state.charts[0]; }
function chartSaved(chart) { return chart.tiles.filter(x => x.status === "tick").reduce((s, x) => s + x.amount, 0); }
function totalAllSaved() { return state.charts.reduce((sum, c) => sum + chartSaved(c), 0); }
function todayTotal() { const td = localDateISO(); return state.logs.filter(l => l.date === td && l.action === "tick").reduce((s, l) => s + l.amount, 0); }

function calculateStreak() {
  const days = new Set(state.logs.filter(l => l.action === "tick").map(l => l.date));
  let streak = 0, d = new Date();
  while (days.has(localDateISO(d))) { streak++; d.setDate(d.getDate() - 1); }
  return streak;
}

function switchTab(tab) {
  document.querySelectorAll(".tab-view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById("tab-" + tab).classList.add("active");
  document.querySelector(`.nav-btn[data-tab="${tab}"]`).classList.add("active");
  if (tab === "home") renderHome();
  if (tab === "charts") renderChartsList();
  if (tab === "create") updateCustomPreview();
  if (tab === "history") { renderCalendar(); renderHistory(); }
  if (tab === "stats") renderStats();
}

function renderHome() {
  const chart = getActiveChart();
  const saved = chartSaved(chart);
  const rem = Math.max(0, chart.targetTotal - saved);
  const pct = chart.targetTotal ? Math.round((saved / chart.targetTotal) * 100) : 0;
  const doneCount = chart.tiles.filter(x => x.status === "tick").length;

  document.getElementById("home-total-saved").textContent = fmt(saved);
  document.getElementById("home-remaining").textContent = fmt(rem);
  document.getElementById("home-today-saved").textContent = fmt(todayTotal());
  document.getElementById("home-streak").textContent = `${calculateStreak()} ${t("daysUnit")}`;
  document.getElementById("home-percent-badge").textContent = pct + "%";
  document.getElementById("home-progress-fill").style.width = pct + "%";
  document.getElementById("active-chart-title").textContent = chart.title;
  document.getElementById("active-chart-meta").textContent = `${doneCount} / ${chart.tiles.length} | ${fmt(chart.targetTotal)}`;

  const frag = document.createDocumentFragment();
  chart.tiles.forEach(tile => {
    const div = document.createElement("div");
    div.className = "tile " + (tile.status !== "none" ? tile.status : "");
    div.dataset.index = tile.index;
    const mark = tile.status === "tick" ? " ✔" : tile.status === "cross" ? " ✖" : "";
    div.innerHTML = `<span class="t-idx">#${tile.index}${mark}</span><span class="t-amt">${tile.amount}</span>`;
    frag.appendChild(div);
  });
  document.getElementById("active-chart-grid").replaceChildren(frag);
}

function bindGridEvents() {
  const grid = document.getElementById("active-chart-grid");
  const clear = () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; } };
  grid.addEventListener("pointerdown", e => {
    const tileEl = e.target.closest(".tile");
    if (!tileEl) return;
    triggeredLong = false;
    const idx = parseInt(tileEl.dataset.index, 10);
    pressTimer = setTimeout(() => { triggeredLong = true; openTileModal(idx); }, 450);
  });
  grid.addEventListener("pointerup", clear);
  grid.addEventListener("pointercancel", clear);
  grid.addEventListener("pointerleave", clear);
  grid.addEventListener("click", e => {
    const tileEl = e.target.closest(".tile");
    if (!tileEl || triggeredLong) return;
    toggleTile(parseInt(tileEl.dataset.index, 10));
  });
}

function toggleTile(index) {
  const chart = getActiveChart();
  const tile = chart.tiles.find(x => x.index === index);
  const next = tile.status === "none" ? "tick" : tile.status === "tick" ? "cross" : "none";
  updateTileStatus(chart, tile, next, tile.note || "");
}

function updateTileStatus(chart, tile, nextStatus, note) {
  const prevSnap = {
    chartId: chart.id, tileIndex: tile.index, status: tile.status,
    note: tile.note, markedAt: tile.markedAt, logs: state.logs.map(l => ({ ...l }))
  };
  tile.status = nextStatus; tile.note = note; tile.markedAt = nextStatus === "none" ? null : new Date().toISOString();

  const tileKey = `${chart.id}:${tile.index}`;
  state.logs = state.logs.filter(l => l.tileKey !== tileKey);
  if (nextStatus !== "none") {
    state.logs.unshift({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      tileKey, chartId: chart.id, chartTitle: chart.title, tileIndex: tile.index,
      amount: tile.amount, action: nextStatus, date: localDateISO(), note
    });
  }
  undoStack.push(prevSnap);
  if (undoStack.length > 30) undoStack.shift();
  saveState(); renderHome();
}

function undoLastAction() {
  const snap = undoStack.pop();
  if (!snap) return showToast(state.settings.lang === "en" ? "Nothing to undo" : "کوئی پچھلی تبدیلی نہیں");
  const chart = state.charts.find(c => c.id === snap.chartId);
  const tile = chart && chart.tiles.find(x => x.index === snap.tileIndex);
  if (tile) { tile.status = snap.status; tile.note = snap.note; tile.markedAt = snap.markedAt; }
  state.logs = snap.logs;
  saveState(); renderHome(); showToast("↩");
}

function openRandomChallenge() {
  const pending = getActiveChart().tiles.filter(x => x.status === "none");
  if (!pending.length) return showToast("100% Completed!");
  openTileModal(pending[Math.floor(Math.random() * pending.length)].index);
}

/* Charts & Edit */
function filterCharts(type, btn) { currentFilter = type; document.querySelectorAll(".pill").forEach(p => p.classList.remove("active")); btn.classList.add("active"); renderChartsList(); }
function renderChartsList() {
  const list = document.getElementById("charts-list");
  list.innerHTML = "";
  state.charts.filter(c => {
    const done = chartSaved(c) >= c.targetTotal;
    if (currentFilter === "preset") return c.type === "preset";
    if (currentFilter === "custom") return c.type === "custom";
    if (currentFilter === "completed") return done;
    return true;
  }).forEach(c => {
    const saved = chartSaved(c);
    const pct = c.targetTotal ? Math.round((saved / c.targetTotal) * 100) : 0;
    const div = document.createElement("div");
    div.className = "chart-item" + (c.id === state.activeChartId ? " active-border" : "");
    div.innerHTML = `<div class="row-between"><strong style="color:${c.color || "inherit"}">${c.title}</strong><span class="badge">${pct}%</span></div>
      <small>${fmt(saved)} / ${fmt(c.targetTotal)} (${c.tiles.length})</small>
      <div class="item-actions">
        <button class="btn small primary" onclick="selectChart('${c.id}')">${t("openBtn")}</button>
        <button class="btn small outline" onclick="openEditChartById('${c.id}')">${t("edit")}</button>
        ${c.type === "custom" ? `<button class="btn small outline" onclick="deleteChart('${c.id}')">${t("delBtn")}</button>` : ""}
      </div>`;
    list.appendChild(div);
  });
}

function selectChart(id) { state.activeChartId = id; saveState(); switchTab("home"); }
function deleteChart(id) {
  if (!confirm("Delete chart?")) return;
  state.charts = state.charts.filter(c => c.id !== id);
  state.logs = state.logs.filter(l => l.chartId !== id);
  if (state.activeChartId === id) state.activeChartId = state.charts[0].id;
  saveState(); renderChartsList();
}

function openEditActiveChart() { openEditChartById(getActiveChart().id); }
function openEditChartById(id) {
  editingChartId = id;
  const c = state.charts.find(x => x.id === id);
  if (!c) return;
  document.getElementById("edit-chart-title").value = c.title;
  document.getElementById("edit-chart-color").value = c.color || "#0f2744";
  openModal("edit-chart-modal");
}
function saveChartEdit() {
  const c = state.charts.find(x => x.id === editingChartId);
  if (!c) return;
  c.title = document.getElementById("edit-chart-title").value.trim() || c.title;
  c.color = document.getElementById("edit-chart-color").value;
  state.logs.forEach(l => { if (l.chartId === c.id) l.chartTitle = c.title; });
  saveState(); closeModal("edit-chart-modal"); renderHome(); renderChartsList();
}

function saveCustomChart(e) {
  e.preventDefault();
  const title = document.getElementById("cc-name").value.trim();
  const boxes = Math.min(365, Math.max(5, parseInt(document.getElementById("cc-boxes").value, 10)));
  const mode = document.getElementById("cc-mode").value;
  const totalAmount = Math.max(10, parseInt(document.getElementById("cc-amount").value, 10));
  const color = document.getElementById("cc-color").value;
  const tiles = buildTiles(boxes, mode, totalAmount);
  const ch = {
    id: "custom_" + Date.now(), title, type: "custom", mode, color, tiles,
    targetTotal: totalAmount,
    createdAt: new Date().toISOString()
  };
  state.charts.unshift(ch); state.activeChartId = ch.id;
  saveState(); e.target.reset(); switchTab("home"); showToast("Chart saved");
}

/* Calendar & History */
function renderCalendar() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  document.getElementById("cal-month-label").textContent = `${y}-${String(m + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const activeDays = new Set(state.logs.filter(l => l.action === "tick").map(l => l.date));
  const grid = document.getElementById("calendar-grid");
  grid.innerHTML = "";
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    grid.innerHTML += `<div class="cal-day ${activeDays.has(iso) ? "active" : ""}">${d}</div>`;
  }
}

function renderHistory() {
  const q = (document.getElementById("history-search").value || "").toLowerCase();
  const list = document.getElementById("history-list");
  const rows = state.logs.filter(l => l.chartTitle.toLowerCase().includes(q) || l.date.includes(q) || (l.note || "").toLowerCase().includes(q));
  list.innerHTML = rows.length ? rows.slice(0, 80).map(l => `
    <div class="history-item">
      <div class="row-between"><strong>${l.action === "tick" ? "✔" : "✖"} ${fmt(l.amount)}</strong><small>${l.date}</small></div>
      <small>${l.chartTitle} — #${l.tileIndex}</small>
      ${l.note ? `<div><small>📝 ${l.note}</small></div>` : ""}
      <div class="item-actions">
        <button class="btn small outline" onclick="openEditLog('${l.id}')">${t("edit")}</button>
        <button class="btn small outline" onclick="deleteLog('${l.id}')">${t("delBtn")}</button>
      </div>
    </div>`).join("") : `<div class="card"><small>—</small></div>`;
}

function openEditLog(id) {
  editingLogId = id;
  const l = state.logs.find(x => x.id === id);
  if (!l) return;
  document.getElementById("edit-log-date").value = l.date;
  document.getElementById("edit-log-amount").value = l.amount;
  document.getElementById("edit-log-note").value = l.note || "";
  openModal("edit-log-modal");
}
function saveLogEdit() {
  const l = state.logs.find(x => x.id === editingLogId);
  if (!l) return;
  l.date = document.getElementById("edit-log-date").value || l.date;
  l.amount = Math.max(1, parseInt(document.getElementById("edit-log-amount").value, 10) || l.amount);
  l.note = document.getElementById("edit-log-note").value.trim();
  const chart = state.charts.find(c => c.id === l.chartId);
  const tile = chart && chart.tiles.find(t => t.index === l.tileIndex);
  if (tile) { tile.amount = l.amount; tile.note = l.note; chart.targetTotal = chart.tiles.reduce((s, x) => s + x.amount, 0); }
  saveState(); closeModal("edit-log-modal"); renderHistory(); renderHome();
}
function deleteLog(id) {
  const l = state.logs.find(x => x.id === id);
  if (l) {
    const chart = state.charts.find(c => c.id === l.chartId);
    const tile = chart && chart.tiles.find(t => t.index === l.tileIndex);
    if (tile) { tile.status = "none"; tile.markedAt = null; }
  }
  state.logs = state.logs.filter(x => x.id !== id);
  saveState(); renderHistory(); renderHome();
}

/* Stats, Goals, Badges */
function renderStats() {
  const total = totalAllSaved();
  const completedCount = state.charts.filter(c => chartSaved(c) >= c.targetTotal).length;
  const streak = calculateStreak();
  document.getElementById("stats-cards").innerHTML = `
    <div class="stat-box"><small>${t("totalSaved")}</small><strong>${fmt(total)}</strong></div>
    <div class="stat-box"><small>${t("todaySaved")}</small><strong>${fmt(todayTotal())}</strong></div>
    <div class="stat-box"><small>${t("completed")}</small><strong>${completedCount} / ${state.charts.length}</strong></div>
    <div class="stat-box"><small>${t("streak")}</small><strong>${streak} ${t("daysUnit")}</strong></div>`;

  const bars = state.charts.slice(0, 6).map((c, i) => {
    const pct = c.targetTotal ? Math.min(100, Math.round((chartSaved(c) / c.targetTotal) * 100)) : 0;
    const h = Math.max(6, Math.round(pct * 0.9));
    return `<rect x="${i * 48 + 10}" y="${100 - h}" width="28" height="${h}" rx="4" fill="${c.color || "#0f2744"}"/>
            <text x="${i * 48 + 24}" y="114" font-size="9" text-anchor="middle" fill="#64748b">${pct}%</text>`;
  }).join("");
  document.getElementById("monthly-chart-svg").innerHTML = `<svg viewBox="0 0 300 120" width="100%">${bars}</svg>`;

  document.getElementById("goals-list").innerHTML = state.goals.length ? state.goals.map(g => {
    const pct = Math.min(100, Math.round((total / g.target) * 100));
    return `<div class="goal-item"><div class="row-between"><strong>${g.name}</strong><small>${pct}%</small></div>
      <small>${fmt(total)} / ${fmt(g.target)}</small>
      <div class="progress-bar" style="background:var(--border);margin:6px 0 0;"><div class="progress-fill" style="width:${pct}%"></div></div></div>`;
  }).join("") : `<small>—</small>`;

  const badges = [
    { label: "1st", ok: state.logs.some(l => l.action === "tick") },
    { label: "1K", ok: total >= 1000 }, { label: "5K", ok: total >= 5000 },
    { label: "10K", ok: total >= 10000 }, { label: "10d", ok: streak >= 10 }, { label: "100%", ok: completedCount >= 1 }
  ];
  document.getElementById("achievements-grid").innerHTML = badges.map(b => `<div class="badge-item ${b.ok ? "unlocked" : ""}">🏅<br>${b.label}</div>`).join("");
}

/* Modals, Wallet, Goals, Settings, IO */
function openModal(id) { if (id === "wallet-modal") renderWallet(); document.getElementById(id).classList.remove("hidden"); }
function closeModal(id) { document.getElementById(id).classList.add("hidden"); }
function openTileModal(index) {
  modalTileIndex = index;
  const tile = getActiveChart().tiles.find(x => x.index === index);
  document.getElementById("tile-modal-title").textContent = `#${tile.index}`;
  document.getElementById("tile-modal-amount").textContent = fmt(tile.amount);
  document.getElementById("tile-note-input").value = tile.note || "";
  openModal("tile-modal");
}
function applyTileModal(status) {
  const chart = getActiveChart();
  updateTileStatus(chart, chart.tiles.find(x => x.index === modalTileIndex), status, document.getElementById("tile-note-input").value.trim());
  closeModal("tile-modal");
}

function renderWallet() {
  const dep = state.wallet.filter(w => w.type === "deposit").reduce((s, w) => s + w.amount, 0);
  const wdr = state.wallet.filter(w => w.type === "withdraw").reduce((s, w) => s + w.amount, 0);
  document.getElementById("w-total-in").textContent = fmt(dep);
  document.getElementById("w-total-out").textContent = fmt(wdr);
  document.getElementById("w-balance").textContent = fmt(dep - wdr);
  document.getElementById("wallet-history").innerHTML = state.wallet.slice(0, 10).map(w =>
    `<div class="mini-row"><span>${w.type === "deposit" ? "+" : "-"} ${fmt(w.amount)} <small>(${w.date})</small></span><button class="del-mini" onclick="deleteWalletEntry('${w.id}')">✖</button></div>`
  ).join("") || "<small>—</small>";
}
function addWalletEntry(e) {
  e.preventDefault();
  const amt = parseInt(document.getElementById("w-amount").value, 10);
  if (!amt || amt < 1) return showToast("Invalid amount");
  state.wallet.unshift({ id: "w_" + Date.now(), type: document.getElementById("w-type").value, amount: amt, note: document.getElementById("w-note").value.trim(), date: localDateISO() });
  saveState(); e.target.reset(); renderWallet(); showToast("Saved");
}
function deleteWalletEntry(id) {
  state.wallet = state.wallet.filter(w => w.id !== id);
  saveState(); renderWallet();
}

function addGoal(e) {
  e.preventDefault();
  state.goals.push({ id: "g_" + Date.now(), name: document.getElementById("g-name").value.trim(), target: Math.max(100, parseInt(document.getElementById("g-target").value, 10)), date: document.getElementById("g-date").value });
  saveState(); e.target.reset(); closeModal("goal-modal"); renderStats();
}

function toggleTheme() { state.settings.theme = state.settings.theme === "light" ? "dark" : "light"; document.body.className = state.settings.theme; saveState(); applyTranslations(); }
function toggleLanguage() { state.settings.lang = state.settings.lang === "ur" ? "en" : "ur"; saveState(); applyTranslations(); renderHome(); }
function setupPin() {
  if (state.settings.pin) {
    state.settings.pin = ""; saveState();
    document.getElementById("settings-pin-label").textContent = "Off";
    return showToast("PIN removed");
  }
  const p = prompt("Enter 4-digit PIN:");
  if (p === null) return;
  if (/^\d{4}$/.test(p)) {
    state.settings.pin = p; saveState();
    document.getElementById("settings-pin-label").textContent = "On";
    showToast("PIN enabled");
  } else {
    showToast("PIN must be 4 digits");
  }
}
function unlockApp() {
  if (document.getElementById("pin-input").value === state.settings.pin) {
    document.getElementById("pin-lock-screen").classList.add("hidden");
    document.getElementById("pin-input").value = "";
    document.getElementById("pin-error").textContent = "";
  } else {
    document.getElementById("pin-error").textContent = "Invalid PIN";
  }
}

function exportJSON() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
  a.download = `gridwallet-${localDateISO()}.json`; a.click();
}
function importJSON(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(r.result);
      if (!parsed || !Array.isArray(parsed.charts) || !parsed.charts.length) return showToast("Invalid backup");
      state = { ...defaultState(), ...parsed, settings: { ...defaultState().settings, ...(parsed.settings || {}) } };
      undoStack = [];
      saveState(); applyTranslations(); renderHome(); showToast("Restored");
    } catch { showToast("JSON Error"); }
  };
  r.readAsText(f); e.target.value = "";
}
function exportCSV() {
  const esc = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Date", "Chart", "Box", "Amount", "Action", "Note"], ...state.logs.map(l => [l.date, l.chartTitle, l.tileIndex, l.amount, l.action, l.note])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(esc).join(",")).join("\n")], { type: "text/csv" }));
  a.download = `gridwallet-${localDateISO()}.csv`; a.click();
}
function resetAllData() {
  if (!confirm("Reset all GridWallet data?")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState(); undoStack = [];
  saveState(); applyTranslations(); renderHome(); showToast("Reset");
}

(function init() {
  document.body.className = state.settings.theme || "light";
  document.getElementById("settings-pin-label").textContent = state.settings.pin ? "On" : "Off";
  if (state.settings.pin) document.getElementById("pin-lock-screen").classList.remove("hidden");
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
  bindGridEvents();
  applyTranslations();
  renderHome();
})();
