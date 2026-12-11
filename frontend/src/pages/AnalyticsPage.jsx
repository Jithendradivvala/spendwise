import { useCallback, useEffect, useState } from "react";
import { BarChart3, TrendingUp, Wallet, CreditCard, Loader2, Download, FileDown } from "lucide-react";
import { toast } from "react-toastify";
import { getAnalyticsOverview } from "../services/analyticsService.js";
import {
  CURRENCY_CHANGE_EVENT,
  formatCurrency,
  getCurrentMonthStr,
  getStoredCurrency,
} from "../utils/formatters.js";
import { exportAnalyticsToCsv, downloadReportPdf } from "../utils/reportExporter.js";

const AnalyticsPage = () => {
  const [month, setMonth] = useState(getCurrentMonthStr);
  const [monthsWindow, setMonthsWindow] = useState(6);
  const [currency, setCurrency] = useState(getStoredCurrency);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState({
    monthTotals: { income: 0, expenses: 0, net: 0 },
    monthlySeries: [],
    categoryBreakdown: [],
    paymentBreakdown: [],
  });

  useEffect(() => {
    const syncCurrency = () => setCurrency(getStoredCurrency());
    window.addEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
    window.addEventListener("storage", syncCurrency);
    return () => {
      window.removeEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
      window.removeEventListener("storage", syncCurrency);
    };
  }, []);

  const loadOverview = useCallback(
    async ({ showSpinner = false } = {}) => {
      try {
        if (showSpinner) setLoading(true);
        const res = await getAnalyticsOverview({ month, months: monthsWindow });
        setOverview({
          monthTotals: res?.data?.monthTotals || { income: 0, expenses: 0, net: 0 },
          monthlySeries: res?.data?.monthlySeries || [],
          categoryBreakdown: res?.data?.categoryBreakdown || [],
          paymentBreakdown: res?.data?.paymentBreakdown || [],
        });
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load analytics");
      } finally {
        setLoading(false);
      }
    },
    [month, monthsWindow]
  );

  useEffect(() => {
    loadOverview({ showSpinner: true });
  }, [loadOverview]);

  useEffect(() => {
    const handleTransactionsUpdated = () => {
      loadOverview({ showSpinner: false });
    };

    window.addEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    };
  }, [loadOverview]);

  const maxSeriesVal = Math.max(
    1,
    ...overview.monthlySeries.flatMap((m) => [m.income || 0, m.expenses || 0])
  );

  const maxPaymentVal = Math.max(
    1,
    ...overview.paymentBreakdown.map((p) => p.total || 0)
  );

  const handleExportAnalyticsCsv = () => {
    exportAnalyticsToCsv(overview, `${month}-${monthsWindow}m`);
    toast.success("Analytics CSV downloaded");
  };

  const handleDownloadAnalyticsPdf = () => {
    const rows = (overview.categoryBreakdown || []).map((cat) => [
      cat.name || "Uncategorized",
      String(cat.count ?? 0),
      `${Number(cat.sharePct || 0).toFixed(1)}%`,
      formatCurrency(cat.total || 0, currency),
    ]);

    downloadReportPdf({
      title: `SpendWise - Analytics Report (${month})`,
      subtitle: `Window: Last ${monthsWindow} month(s) ending ${month}`,
      fileName: `spendwise-analytics-${month}.pdf`,
      summaryItems: [
        {
          label: `Income (${month})`,
          value: formatCurrency(overview.monthTotals.income, currency, { signed: true }),
        },
        {
          label: `Expenses (${month})`,
          value: formatCurrency(-Math.abs(overview.monthTotals.expenses), currency),
        },
        {
          label: `Net Savings (${month})`,
          value: formatCurrency(overview.monthTotals.net, currency, { signed: true }),
        },
      ],
      headers: ["Category", "Transactions", "Share", "Expense Total"],
      rows:
        rows.length > 0
          ? rows
          : [["No expenses logged", "0", "0.0%", formatCurrency(0, currency)]],
    });
    toast.success("Analytics PDF downloaded");
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Analytics & Reports</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Compare monthly income versus expenses and inspect category and payment patterns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportAnalyticsCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadAnalyticsPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <FileDown className="h-3.5 w-3.5 text-emerald-500" />
            <span>Download PDF</span>
          </button>

          <input
            type="month"
            value={month}
            onChange={(e) => {
              setLoading(true);
              setMonth(e.target.value || getCurrentMonthStr());
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          />

          <select
            value={monthsWindow}
            onChange={(e) => {
              setLoading(true);
              setMonthsWindow(Number(e.target.value));
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value={3}>Last 3 Months</option>
            <option value={6}>Last 6 Months</option>
            <option value={12}>Last 12 Months</option>
          </select>
        </div>
      </div>

      {/* Selected Month Snapshot */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Income ({month})</span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(overview.monthTotals.income, currency, { signed: true })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Expenses ({month})</span>
            <Wallet className="h-4 w-4 text-rose-500" />
          </div>
          <div className="mt-3 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatCurrency(-Math.abs(overview.monthTotals.expenses), currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Net Savings ({month})</span>
            <BarChart3 className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(overview.monthTotals.net, currency, { signed: true })}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Monthly Income vs Expenses Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Monthly Income vs. Expenses
                </h3>
                <p className="text-[11px] text-slate-400">
                  Comparison across {monthsWindow} month(s) ending {month}
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] font-medium">
                <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Income
                </span>
                <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Expenses
                </span>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {overview.monthlySeries.map((pt) => {
                const incHeight = Math.round(((pt.income || 0) / maxSeriesVal) * 100);
                const expHeight = Math.round(((pt.expenses || 0) / maxSeriesVal) * 100);

                return (
                  <div key={pt.month} className="flex flex-col items-center">
                    <div className="flex h-44 w-full items-end justify-center gap-1.5 rounded-xl bg-slate-50 px-2 pt-3 dark:bg-slate-950/60">
                      <div
                        title={`Income: ${formatCurrency(pt.income, currency)}`}
                        className="w-3 rounded-t bg-emerald-500 transition-all duration-300"
                        style={{ height: `${Math.max(incHeight, pt.income > 0 ? 6 : 0)}%` }}
                      />
                      <div
                        title={`Expenses: ${formatCurrency(pt.expenses, currency)}`}
                        className="w-3 rounded-t bg-rose-500 transition-all duration-300"
                        style={{ height: `${Math.max(expHeight, pt.expenses > 0 ? 6 : 0)}%` }}
                      />
                    </div>
                    <span className="mt-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {pt.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatCurrency(pt.expenses, currency, { decimals: 0 })}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Spending Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Expense Breakdown by Category
            </h3>
            <p className="text-[11px] text-slate-400">Spending distribution for {month}</p>

            {overview.categoryBreakdown.length === 0 ? (
              <div className="mt-6 rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
                No expenses logged for {month}.
              </div>
            ) : (
              <div className="mt-5 space-y-3.5">
                {overview.categoryBreakdown.map((cat) => (
                  <div key={String(cat.categoryId || cat.name)} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {cat.name}
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(cat.total, currency)}{" "}
                        <span className="text-[11px] font-normal text-slate-400">
                          ({cat.sharePct}%)
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(cat.sharePct, 100)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Method Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-12">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-emerald-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Payment Method Activity ({month})
              </h3>
            </div>

            {overview.paymentBreakdown.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No transactions recorded in {month}.
              </p>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {overview.paymentBreakdown.map((item) => {
                  const pct = Math.round(((item.total || 0) / maxPaymentVal) * 100);
                  return (
                    <div
                      key={item.method}
                      className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {item.method}
                        </span>
                        <span className="text-[11px] text-slate-400">{item.count} tx</span>
                      </div>
                      <div className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                        {formatCurrency(item.total, currency)}
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${Math.max(pct, 6)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsPage;