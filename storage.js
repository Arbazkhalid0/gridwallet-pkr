const STORAGE_KEY = "gridwallet_pkr_v7";
const LEGACY_KEYS = ["gridwallet_pkr_v6", "gridwallet_pkr_v5", "gridwallet_pkr_v4"];

function safeText(v) {
  return String(v ?? "").replace(/[<>]/g, "").trim();
}

function localDateISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function localDateTimeStr(d = new Date()) {
  return `${localDateISO(d)} ${d.toTimeString().slice(0, 5)}`;
}

async function hashPin(pin, salt = "gw_pkr_salt_v1") {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}

function defaultCategories() {
  return ["Personal", "Emergency", "Shopping", "Education", "Travel", "Electronics", "Family", "Other"];
}

function buildTiles(count, mode, totalAmount, manualAmounts = null) {
  if (mode === "manual" && Array.isArray(manualAmounts) && manualAmounts.length) {
    return manualAmounts.map((raw, idx) => {
      const amt = Math.max(1, Math.round(Number(raw) || 0));
      return { index: idx + 1, label: `#${idx + 1}`, amount: amt, savedAmount: 0, status: "none", markedAt: null, note: "" };
    });
  }
  const weights = [];
  for (let i = 1; i <= count; i++) {
    if (mode === "incremental") weights.push(i);
    else if (mode === "random") weights.push(Math.floor(Math.random() * 5) + 1);
    else weights.push(1);
  }
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map(w => (w / sumW) * totalAmount);
  const floors = raw.map(v => Math.max(1, Math.floor(v)));
  let diff = totalAmount - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((v, idx) => ({ idx, frac: v - Math.floor(v) })).sort((a, b) => (diff >= 0 ? b.frac - a.frac : a.frac - b.frac));
  let guard = 0;
  while (diff !== 0 && order.length && guard++ < order.length * 8) {
    const k = order[guard % order.length].idx;
    if (diff > 0) { floors[k] += 1; diff--; } else if (floors[k] > 1) { floors[k] -= 1; diff++; }
  }
  const curSum = floors.reduce((a, b) => a + b, 0);
  if (curSum !== totalAmount && floors.length) floors[floors.length - 1] = Math.max(0, floors[floors.length - 1] + (totalAmount - curSum));
  return floors.map((amount, idx) => ({ index: idx + 1, label: `#${idx + 1}`, amount, savedAmount: 0, status: "none", markedAt: null, note: "" }));
}

function createPresetCharts() {
  const specs = [
    ["p_30", "30 Days Savings Challenge", 30, "fixed", 500, "#0f2744"],
    ["p_50", "50 Days Savings Challenge", 50, "fixed", 500, "#1d4ed8"],
    ["p_100", "100 Days Savings Challenge", 100, "incremental", 100, "#0f766e"],
    ["p_365", "365 Days Savings Challenge", 365, "fixed", 200, "#334155"],
    ["p_52w", "52 Weeks Savings Challenge", 52, "incremental", 100, "#7c2d12"],
    ["p_10k", "10,000 روپے Savings Chart", 20, "fixed", 500, "#15803d"],
    ["p_50k", "50,000 روپے Savings Chart", 50, "fixed", 1000, "#0f2744"],
    ["p_100k", "100,000 روپے Savings Chart", 50, "fixed", 2000, "#4338ca"],
    ["p_500k", "500,000 روپے Savings Chart", 100, "fixed", 5000, "#92400e"]
  ];
  return specs.map(([id, title, n, mode, base, color]) => {
    const tiles = [];
    for (let i = 1; i <= n; i++) {
      const amt = mode === "incremental" ? base * i : mode === "random" ? base * ((i % 5) + 1) : base;
      tiles.push({ index: i, label: `#${i}`, amount: amt, savedAmount: 0, status: "none", markedAt: null, note: "" });
    }
    return { id, title, type: "preset", category: "Personal", mode, color, archived: false, tiles, targetTotal: tiles.reduce((s, t) => s + t.amount, 0), createdAt: localDateISO() };
  });
}

function defaultState() {
  return {
    version: 7,
    activeChartId: "p_30",
    settings: { lang: "ur", theme: "light", pinHash: "", failedPins: 0, lockUntil: 0, lastBackupDate: "" },
    categories: defaultCategories(),
    charts: createPresetCharts(),
    templates: [],
    envelopes: [],
    goals: [],
    transactions: [],
    walletLedger: [],
    trash: { charts: [], records: [] }
  };
}

function migrateState(raw) {
  const base = defaultState();
  if (!raw || !Array.isArray(raw.charts) || !raw.charts.length) return base;
  const charts = raw.charts.map(c => ({
    ...c,
    category: c.category || "Personal",
    archived: Boolean(c.archived),
    tiles: (c.tiles || []).map((t, i) => ({
      index: t.index || i + 1,
      label: t.label || `#${t.index || i + 1}`,
      amount: Math.max(0, Math.round(Number(t.amount) || 0)),
      savedAmount: Math.max(0, Math.round(Number(t.savedAmount) || (t.status === "tick" ? t.amount : 0))),
      status: t.status || "none",
      markedAt: t.markedAt || null,
      note: safeText(t.note || "")
    }))
  }));
  const tx = Array.isArray(raw.transactions) ? raw.transactions : (raw.logs || []).map(l => ({
    id: l.id || "tx_" + Math.random().toString(36).slice(2, 7),
    date: l.date || localDateISO(),
    time: "00:00",
    chartId: l.chartId || "",
    chartTitle: safeText(l.chartTitle || ""),
    boxId: l.tileIndex || null,
    type: l.action === "tick" ? "deposit" : "correction",
    amount: Math.round(Number(l.amount) || 0),
    prevAmount: 0,
    newAmount: Math.round(Number(l.amount) || 0),
    note: safeText(l.note || "")
  }));
  return {
    ...base,
    ...raw,
    version: 7,
    settings: { ...base.settings, ...(raw.settings || {}) },
    categories: Array.isArray(raw.categories) && raw.categories.length ? raw.categories : base.categories,
    charts,
    transactions: tx,
    walletLedger: Array.isArray(raw.walletLedger) ? raw.walletLedger : (raw.wallet || []),
    envelopes: Array.isArray(raw.envelopes) ? raw.envelopes : [],
    goals: (Array.isArray(raw.goals) ? raw.goals : []).map(g => ({ ...g, allocatedAmount: Number(g.allocatedAmount) || 0, chartId: g.chartId || "" })),
    trash: { charts: (raw.trash && raw.trash.charts) || [], records: (raw.trash && raw.trash.records) || [] }
  };
}

function loadState() {
  try {
    const cur = localStorage.getItem(STORAGE_KEY);
    if (cur) return migrateState(JSON.parse(cur));
    for (const k of LEGACY_KEYS) {
      const old = localStorage.getItem(k);
      if (old) return migrateState(JSON.parse(old));
    }
    return defaultState();
  } catch { return defaultState(); }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
