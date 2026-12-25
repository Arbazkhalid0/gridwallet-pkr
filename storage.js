const STORAGE_KEY = "gridwallet_pkr_v7";
const LEGACY_KEYS = ["gridwallet_pkr_v6", "gridwallet_pkr_v5", "gridwallet_pkr_v4"];

function safeText(v) {
  return String(v ?? "").replace(/[<>]/g, "").trim();
}

function localDateISO(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function parseISODate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

async function hashPin(pin, salt = "gw_pkr_salt_v1") {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  if (typeof crypto !== "undefined" && crypto.subtle) {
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

function distributeTargetInteger(weights, targetTotal) {
  const count = weights.length;
  if (!count) return [];
  const total = Math.max(0, Math.round(Number(targetTotal) || 0));
  if (total === 0) return Array(count).fill(0);

  const sumW = weights.reduce((a, b) => a + Math.max(0, Number(b) || 0), 0) || count;
  const raw = weights.map(w => (Math.max(0, Number(w) || 0) / sumW) * total);
  const minFloor = total >= count ? 1 : 0;
  const floors = raw.map(v => Math.max(minFloor, Math.floor(v)));

  let diff = total - floors.reduce((a, b) => a + b, 0);
  if (diff > 0) {
    const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < diff; k++) floors[order[k % count].i] += 1;
  } else if (diff < 0) {
    let need = -diff;
    const order = floors.map((v, i) => ({ i, v })).sort((a, b) => b.v - a.v);
    let guard = 0;
    while (need > 0 && guard++ < count * 20) {
      for (const item of order) {
        if (need === 0) break;
        if (floors[item.i] > 0) { floors[item.i] -= 1; need--; }
      }
    }
  }
  return floors;
}

function buildTiles(count, mode, totalAmount, manualAmounts = null, customWeights = null) {
  const n = Math.min(365, Math.max(2, Math.round(Number(count) || 2)));
  if (mode === "manual" && Array.isArray(manualAmounts) && manualAmounts.length) {
    return manualAmounts.slice(0, 365).map((raw, idx) => {
      const amt = Math.max(1, Math.round(Number(raw) || 0));
      return { index: idx + 1, label: `#${idx + 1}`, amount: amt, savedAmount: 0, status: "none", markedAt: null, note: "" };
    });
  }

  let amounts;
  if (mode === "fixed") {
    const total = Math.max(1, Math.round(Number(totalAmount) || 0));
    const unit = Math.max(1, Math.round(total / n));
    amounts = Array.from({ length: n }, (_, i) => {
      if (i < n - 1) return Math.min(unit, total);
      return Math.max(0, total - unit * (n - 1));
    });
    if (amounts.reduce((a, b) => a + b, 0) !== total) {
      amounts = distributeTargetInteger(Array(n).fill(1), total);
    }
  } else {
    const weights = Array.isArray(customWeights) && customWeights.length === n
      ? customWeights
      : Array.from({ length: n }, (_, i) => (mode === "incremental" ? i + 1 : mode === "random" ? (i % 5) + 1 : 1));
    amounts = distributeTargetInteger(weights, totalAmount);
  }

  return amounts.map((amount, idx) => ({
    index: idx + 1, label: `#${idx + 1}`, amount, savedAmount: 0, status: "none", markedAt: null, note: ""
  }));
}

function createPresetCharts() {
  const specs = [
    ["p_30", "30 Days Savings Challenge", 30, "fixed", 500, "#14243A"],
    ["p_50", "50 Days Savings Challenge", 50, "fixed", 500, "#203B5D"],
    ["p_100", "100 Days Savings Challenge", 100, "incremental", 100, "#20A67A"],
    ["p_365", "365 Days Savings Challenge", 365, "fixed", 200, "#334155"],
    ["p_52w", "52 Weeks Savings Challenge", 52, "incremental", 100, "#7c2d12"],
    ["p_10k", "10,000 روپے Savings Chart", 20, "fixed", 500, "#15803d"],
    ["p_50k", "50,000 روپے Savings Chart", 50, "fixed", 1000, "#14243A"],
    ["p_100k", "100,000 روپے Savings Chart", 50, "fixed", 2000, "#4338ca"],
    ["p_500k", "500,000 روپے Savings Chart", 100, "fixed", 5000, "#92400e"]
  ];
  return specs.map(([id, title, n, mode, base, color]) => {
    const tiles = Array.from({ length: n }, (_, idx) => ({
      index: idx + 1,
      label: `#${idx + 1}`,
      amount: mode === "incremental" ? base * (idx + 1) : base,
      savedAmount: 0,
      status: "none",
      markedAt: null,
      note: ""
    }));
    return {
      id, title, type: "preset", category: "Personal", mode, color,
      archived: false, tiles, targetTotal: tiles.reduce((s, t) => s + t.amount, 0), createdAt: localDateISO()
    };
  });
}

function defaultState() {
  return {
    version: 7,
    activeChartId: "p_30",
    settings: {
      userName: "ایاز خالد",
      lang: "ur",
      theme: "light",
      pinHash: "",
      failedPins: 0,
      lockUntil: 0,
      lastBackupDate: "",
      includeArchivedInTotal: false
    },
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
    amount: Math.max(0, Math.round(Number(l.amount) || 0)),
    prevAmount: 0,
    newAmount: Math.max(0, Math.round(Number(l.amount) || 0)),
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
    goals: (Array.isArray(raw.goals) ? raw.goals : []).map(g => ({ ...g, allocatedAmount: Math.max(0, Number(g.allocatedAmount) || 0), chartId: g.chartId || "" })),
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
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    if (typeof showToast === "function") showToast("Storage save error");
  }
}
