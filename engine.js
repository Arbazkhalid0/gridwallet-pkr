const Engine = {
  tileSaved(tile) {
    if (tile.status === "tick") return tile.amount;
    return Math.min(tile.amount, Math.max(0, Math.round(Number(tile.savedAmount) || 0)));
  },

  chartTarget(chart) {
    return (chart.tiles || []).reduce((s, t) => s + Math.round(Number(t.amount) || 0), 0);
  },

  chartSaved(chart) {
    return (chart.tiles || []).reduce((s, t) => s + this.tileSaved(t), 0);
  },

  computeSummary(state) {
    const activeChart = state.charts.find(c => c.id === state.activeChartId && !c.archived) || state.charts.find(c => !c.archived) || state.charts[0];
    const nonArchivedCharts = state.charts.filter(c => !c.archived);
    const completedCharts = state.charts.filter(c => this.chartTarget(c) > 0 && this.chartSaved(c) >= this.chartTarget(c));
    const archivedCharts = state.charts.filter(c => c.archived);

    // Central savings sum across all non-archived charts (prevents double counting with wallet)
    const totalChartSavings = nonArchivedCharts.reduce((s, c) => s + this.chartSaved(c), 0);
    const totalPlannedTarget = nonArchivedCharts.reduce((s, c) => s + this.chartTarget(c), 0);

    const deposits = state.walletLedger.filter(w => w.type === "deposit").reduce((s, w) => s + w.amount, 0);
    const withdrawals = state.walletLedger.filter(w => w.type === "withdraw").reduce((s, w) => s + w.amount, 0);
    const walletBalance = deposits - withdrawals;

    const today = localDateISO();
    const todaySaved = state.transactions
      .filter(tx => tx.date === today && (tx.type === "deposit" || tx.type === "partial_deposit"))
      .reduce((s, tx) => s + tx.amount, 0);

    // Daily/Monthly/Yearly series
    const byDate = {};
    const byMonth = {};
    const byYear = {};
    state.transactions.forEach(tx => {
      if (tx.type === "deposit" || tx.type === "partial_deposit") {
        byDate[tx.date] = (byDate[tx.date] || 0) + tx.amount;
        const ym = tx.date.slice(0, 7);
        const yr = tx.date.slice(0, 4);
        byMonth[ym] = (byMonth[ym] || 0) + tx.amount;
        byYear[yr] = (byYear[yr] || 0) + tx.amount;
      }
    });

    const dayEntries = Object.entries(byDate);
    const monthEntries = Object.entries(byMonth);
    const highestDay = dayEntries.sort((a, b) => b[1] - a[1])[0] || ["—", 0];
    const highestMonth = monthEntries.sort((a, b) => b[1] - a[1])[0] || ["—", 0];

    const avgDaily = dayEntries.length ? Math.round(dayEntries.reduce((s, x) => s + x[1], 0) / dayEntries.length) : 0;
    const avgMonthly = monthEntries.length ? Math.round(monthEntries.reduce((s, x) => s + x[1], 0) / monthEntries.length) : 0;

    // Streak (unique saving days)
    const activeDays = new Set(state.transactions.filter(tx => tx.type === "deposit" || tx.type === "partial_deposit").map(tx => tx.date));
    let currentStreak = 0, d = new Date();
    while (activeDays.has(localDateISO(d))) { currentStreak++; d.setDate(d.getDate() - 1); }

    const sortedDays = Array.from(activeDays).sort();
    let longestStreak = 0, run = 0, prev = null;
    sortedDays.forEach(iso => {
      if (!prev) { run = 1; } else {
        const diffDays = (new Date(iso) - new Date(prev)) / 86400000;
        run = diffDays === 1 ? run + 1 : 1;
      }
      longestStreak = Math.max(longestStreak, run);
      prev = iso;
    });

    const envelopesSaved = state.envelopes.reduce((s, e) => s + (Number(e.savedAmount) || 0), 0);
    const goalsAllocated = state.goals.reduce((s, g) => s + (Number(g.allocatedAmount) || 0), 0);

    return {
      activeChart,
      activeChartSaved: activeChart ? this.chartSaved(activeChart) : 0,
      activeChartTarget: activeChart ? this.chartTarget(activeChart) : 0,
      totalChartSavings,
      totalPlannedTarget,
      totalRemaining: Math.max(0, totalPlannedTarget - totalChartSavings),
      deposits,
      withdrawals,
      walletBalance,
      envelopesSaved,
      goalsAllocated,
      todaySaved,
      currentStreak,
      longestStreak,
      activeDays,
      byDate,
      byMonth,
      byYear,
      highestDay,
      highestMonth,
      avgDaily,
      avgMonthly,
      activeChartsCount: nonArchivedCharts.length,
      completedChartsCount: completedCharts.length,
      archivedChartsCount: archivedCharts.length,
      completedGoalsCount: state.goals.filter(g => this.goalSaved(state, g) >= g.target).length
    };
  },

  goalSaved(state, goal) {
    if (goal.chartId) {
      const ch = state.charts.find(c => c.id === goal.chartId);
      return ch ? this.chartSaved(ch) : 0;
    }
    return Math.max(0, Number(goal.allocatedAmount) || 0);
  },

  smartSuggestion(chart, summary) {
    if (!chart) return "";
    const rem = Math.max(0, this.chartTarget(chart) - this.chartSaved(chart));
    const leftBoxes = chart.tiles.filter(t => t.status !== "tick").length;
    if (!rem || !leftBoxes) return "مکمل / Completed";
    const perBox = Math.ceil(rem / leftBoxes);
    const weekly = perBox * 7;
    const monthly = perBox * 30;
    return `باقی ${fmt(rem)} (${leftBoxes} خانے) → روزانہ ~${fmt(perBox)} | ہفتہ وار ~${fmt(weekly)} | ماہانہ ~${fmt(monthly)}`;
  }
};
