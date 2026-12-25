const Engine = {
  tileSaved(tile) {
    if (!tile) return 0;
    if (tile.status === "tick") return Math.max(0, Math.round(Number(tile.amount) || 0));
    return Math.min(Math.round(Number(tile.amount) || 0), Math.max(0, Math.round(Number(tile.savedAmount) || 0)));
  },

  chartTarget(chart) {
    return (chart.tiles || []).reduce((s, t) => s + Math.max(0, Math.round(Number(t.amount) || 0)), 0);
  },

  chartSaved(chart) {
    return (chart.tiles || []).reduce((s, t) => s + this.tileSaved(t), 0);
  },

  computeSummary(state) {
    const activeChart = state.charts.find(c => c.id === state.activeChartId && !c.archived)
      || state.charts.find(c => !c.archived)
      || state.charts[0];

    const nonArchivedCharts = state.charts.filter(c => !c.archived);
    const completedCharts = state.charts.filter(c => this.chartTarget(c) > 0 && this.chartSaved(c) >= this.chartTarget(c));
    const archivedCharts = state.charts.filter(c => c.archived);

    // Source of Truth: chart savings (archived still counted in lifetime/total if desired via separate field)
    const totalChartSavings = nonArchivedCharts.reduce((s, c) => s + this.chartSaved(c), 0);
    const totalPlannedTarget = nonArchivedCharts.reduce((s, c) => s + this.chartTarget(c), 0);
    const archivedSavings = archivedCharts.reduce((s, c) => s + this.chartSaved(c), 0);

    // Wallet Ledger (separate from chart savings)
    const deposits = state.walletLedger.filter(w => w.type === "deposit").reduce((s, w) => s + Math.max(0, Number(w.amount) || 0), 0);
    const withdrawals = state.walletLedger.filter(w => w.type === "withdraw").reduce((s, w) => s + Math.max(0, Number(w.amount) || 0), 0);
    const walletBalance = deposits - withdrawals;

    const today = localDateISO();
    // Build net daily activity. Undo/correction entries reduce the day they are recorded,
    // preventing removed savings from continuing to inflate reports.
    const reversedIds = new Set(state.transactions.filter(tx => tx.type === "undo" && tx.undoOf).map(tx => tx.undoOf));
    const chartTxs = state.transactions.filter(tx => Boolean(tx.chartId) && parseISODate(tx.date) && !reversedIds.has(tx.id) && !(tx.type === "undo" && tx.undoOf));
    const byDate = {};
    const byMonth = {};
    const byYear = {};
    chartTxs.forEach(tx => {
      const sign = tx.type === "correction" ? -1 : (["deposit", "partial_deposit"].includes(tx.type) ? 1 : 0);
      if (!sign) return;
      const value = Math.max(0, Number(tx.amount) || 0) * sign;
      byDate[tx.date] = (byDate[tx.date] || 0) + value;
    });
    Object.keys(byDate).forEach(day => {
      byDate[day] = Math.max(0, byDate[day]);
      const ym = day.slice(0, 7), yr = day.slice(0, 4);
      byMonth[ym] = (byMonth[ym] || 0) + byDate[day];
      byYear[yr] = (byYear[yr] || 0) + byDate[day];
    });
    const todaySaved = Math.max(0, byDate[today] || 0);

    const dayEntries = Object.entries(byDate);
    const monthEntries = Object.entries(byMonth);
    const highestDay = dayEntries.slice().sort((a, b) => b[1] - a[1])[0] || ["—", 0];
    const highestMonth = monthEntries.slice().sort((a, b) => b[1] - a[1])[0] || ["—", 0];

    const avgDaily = dayEntries.length ? Math.round(dayEntries.reduce((s, x) => s + x[1], 0) / dayEntries.length) : 0;
    const avgMonthly = monthEntries.length ? Math.round(monthEntries.reduce((s, x) => s + x[1], 0) / monthEntries.length) : 0;

    // Streak: if saved yesterday and not yet today, keep grace streak active
    const activeDays = new Set(Object.entries(byDate).filter(([, amount]) => amount > 0).map(([day]) => day));
    const cursor = new Date();
    let currentStreak = 0;
    if (!activeDays.has(localDateISO(cursor))) {
      const yest = new Date(cursor);
      yest.setDate(yest.getDate() - 1);
      if (activeDays.has(localDateISO(yest))) cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDays.has(localDateISO(cursor))) {
      currentStreak++;
      cursor.setDate(cursor.getDate() - 1);
    }

    const sortedDays = Array.from(activeDays).sort();
    let longestStreak = 0, run = 0, prev = null;
    sortedDays.forEach(iso => {
      if (!prev) { run = 1; }
      else {
        const diff = Math.round((parseISODate(iso) - parseISODate(prev)) / 86400000);
        run = diff === 1 ? run + 1 : 1;
      }
      longestStreak = Math.max(longestStreak, run);
      prev = iso;
    });

    return {
      activeChart,
      activeChartSaved: activeChart ? this.chartSaved(activeChart) : 0,
      activeChartTarget: activeChart ? this.chartTarget(activeChart) : 0,
      totalChartSavings,
      totalPlannedTarget,
      archivedSavings,
      totalRemaining: Math.max(0, totalPlannedTarget - totalChartSavings),
      deposits,
      withdrawals,
      walletBalance,
      todaySaved,
      currentStreak,
      longestStreak,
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
    return Math.max(0, Math.round(Number(goal.allocatedAmount) || 0));
  },

  smartSuggestion(chart, summary) {
    if (!chart) return "";
    const rem = Math.max(0, this.chartTarget(chart) - this.chartSaved(chart));
    const leftBoxes = chart.tiles.filter(t => t.status !== "tick").length;
    if (!rem || !leftBoxes) return "مکمل / Completed";
    const perBox = Math.ceil(rem / leftBoxes);
    return `باقی ${fmt(rem)} (${leftBoxes} خانے) → روزانہ ~${fmt(perBox)} | ہفتہ وار ~${fmt(perBox * 7)} | ماہانہ ~${fmt(perBox * 30)}`;
  }
};
