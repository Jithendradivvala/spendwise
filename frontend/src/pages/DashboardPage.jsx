import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  ArrowRight,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  PiggyBank,
  Loader2,
} from "lucide-react";
import { toast } from "react-toastify";
import { useAuth } from "../context/AuthContext.jsx";
import { getAnalyticsOverview } from "../services/analyticsService.js";
import { getTransactions } from "../services/transactionService.js";
import { getCategories } from "../services/categoryService.js";
import {
  CURRENCY_CHANGE_EVENT,
  formatCurrency,
  getStoredCurrency,
} from "../utils/formatters.js";
import TransactionModal from "../components/TransactionModal.jsx";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const buildDashboardState = (ovRes, txRes) => {
  const raw = ovRes?.data || ovRes || {};
  const summary = raw.summary || raw.currentMonth || raw.totals || raw;
  const txList = Array.isArray(txRes?.data?.transactions)
    ? txRes.data.transactions
    : Array.isArray(txRes?.transactions)
    ? txRes.transactions
    : Array.isArray(raw.recentTransactions)
    ? raw.recentTransactions
    : [];

  const currentYm = raw.month || summary.month || new Date().toISOString().slice(0, 7);

  let income = Number(
    summary.monthlyIncome ??
      summary.totalIncome ??
      summary.income ??
      raw.totalIncome ??
      0
  );
  let expenses = Number(
    summary.monthlyExpenses ??
      summary.totalExpenses ??
      summary.expense ??
      summary.expenses ??
      raw.totalExpenses ??
      0
  );
  let net = Number(
    summary.netCashFlow ??
      summary.netBalance ??
      summary.balance ??
      summary.net ??
      raw.netCashFlow ??
      income - expenses
  );

  if (income === 0 && expenses === 0 && txList.length > 0) {
    let sixMonthNet = 0;
    let monthInc = 0;
    let monthExp = 0;

    for (const tx of txList) {
      const amt = Math.abs(Number(tx.amount || 0));
      const txYm = String(tx.date || "").slice(0, 7);
      const isIncome = tx.type === "income";
      if (txYm === currentYm) {
        if (isIncome) monthInc += amt;
        else monthExp += amt;
      }
      sixMonthNet += isIncome ? amt : -amt;
    }

    income = monthInc;
    expenses = monthExp;
    net = sixMonthNet;
  }

  const saved = income - expenses;
  const rate = income > 0 ? Math.max(0, Math.round((saved / income) * 100)) : 0;

  const rawTrend = Array.isArray(raw.monthlySeries)
    ? raw.monthlySeries
    : Array.isArray(raw.monthlyTrend)
    ? raw.monthlyTrend
    : [];

  const monthlyTrend =
    rawTrend.length > 0
      ? rawTrend.slice(-6).map((item, idx) => ({
          label:
            item.label ||
            (item.month && item.month.includes("-")
              ? MONTH_NAMES[Number(item.month.split("-")[1]) - 1] || item.month
              : item.month || MONTH_NAMES[idx % 12]),
          income: Number(item.income ?? item.totalIncome ?? 0),
          expenses: Number(item.expenses ?? item.expense ?? item.totalExpenses ?? 0),
        }))
      : MONTH_NAMES.slice(0, 6).map((label) => ({ label, income: 0, expenses: 0 }));

  const budgetProgress = Array.isArray(raw.budgetProgress)
    ? raw.budgetProgress
    : Array.isArray(raw.budgets)
    ? raw.budgets
    : [];

  return {
    overview: {
      periodLabel: currentYm,
      netCashFlow: net,
      monthlyIncome: income,
      monthlyExpenses: expenses,
      savingsRate: rate,
      netSaved: saved,
      monthlyTrend,
      budgetProgress,
    },
    recentTransactions: txList,
  };
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [currency, setCurrency] = useState(getStoredCurrency);
  const [loading, setLoading] = useState(true);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [overview, setOverview] = useState({
    periodLabel: new Date().toISOString().slice(0, 7),
    netCashFlow: 0,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    savingsRate: 0,
    netSaved: 0,
    monthlyTrend: MONTH_NAMES.slice(0, 6).map((label) => ({ label, income: 0, expenses: 0 })),
    budgetProgress: [],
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

  const refreshDashboardData = useCallback(async () => {
    try {
      const [ovRes, txRes, catRes] = await Promise.all([
        getAnalyticsOverview(),
        getTransactions({ limit: 200 }),
        getCategories(),
      ]);
      const built = buildDashboardState(ovRes, txRes);
      setOverview(built.overview);
      setRecentTransactions(built.recentTransactions);
      setCategories(catRes?.data?.categories || catRes?.categories || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to refresh dashboard data");
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitialDashboard = async () => {
      try {
        const [ovRes, txRes, catRes] = await Promise.all([
          getAnalyticsOverview(),
          getTransactions({ limit: 200 }),
          getCategories(),
        ]);
        if (!active) return;
        const built = buildDashboardState(ovRes, txRes);
        setOverview(built.overview);
        setRecentTransactions(built.recentTransactions);
        setCategories(catRes?.data?.categories || catRes?.categories || []);
      } catch (err) {
        if (!active) return;
        toast.error(err?.response?.data?.message || "Failed to load dashboard data");
      } finally {
        if (active) setLoading(false);
      }
    };

    loadInitialDashboard();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleTransactionsUpdated = () => {
      refreshDashboardData();
    };

    window.addEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    };
  }, [refreshDashboardData]);

  const maxTrendValue = Math.max(
    1,
    ...overview.monthlyTrend.flatMap((m) => [Number(m.income || 0), Number(m.expenses || 0)])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Welcome back, {user?.name || "User"}!
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Financial snapshot for {overview.periodLabel} across your income, expenses, and category budgets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsTxModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            <span>New Transaction</span>
          </button>

          <Link
            to="/transactions"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <span>Manage Transactions</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Net Cash Flow (6M)</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                {formatCurrency(overview.netCashFlow, currency)}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Cumulative net across 6 months</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Monthly Income</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(overview.monthlyIncome, currency, { signed: true })}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Recorded in {overview.periodLabel}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Monthly Expenses</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60">
                  <ArrowDownRight className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                {formatCurrency(-Math.abs(overview.monthlyExpenses), currency, { signed: true })}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Recorded in {overview.periodLabel}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Monthly Savings Rate</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
                  <PiggyBank className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
                {overview.savingsRate}%
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {formatCurrency(overview.netSaved, currency)} net saved
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Cash Flow Trend
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Income vs. expenses across recent months
                  </p>
                </div>
                <Link
                  to="/analytics"
                  className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Full Analytics
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-6 gap-3">
                {overview.monthlyTrend.map((item, idx) => {
                  const incHeight = Math.round((Number(item.income || 0) / maxTrendValue) * 100);
                  const expHeight = Math.round((Number(item.expenses || 0) / maxTrendValue) * 100);
                  return (
                    <div key={item.label || idx} className="flex flex-col items-center gap-2">
                      <div className="flex h-36 w-full items-end justify-center gap-1.5 rounded-xl bg-slate-50 p-2 dark:bg-slate-950">
                        {incHeight > 0 && (
                          <div
                            style={{ height: `${Math.max(8, incHeight)}%` }}
                            className="w-2.5 rounded-t-md bg-emerald-600"
                          />
                        )}
                        {expHeight > 0 && (
                          <div
                            style={{ height: `${Math.max(8, expHeight)}%` }}
                            className="w-2.5 rounded-t-md bg-rose-500"
                          />
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Budget Progress ({overview.periodLabel})
                  </h2>
                  <p className="text-[11px] text-slate-400">Top category monthly limits</p>
                </div>
                <Link
                  to="/budgets"
                  className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  All Budgets
                </Link>
              </div>

              {overview.budgetProgress.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                  No category budgets configured yet. Visit Budgets to set monthly limits.
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {overview.budgetProgress.slice(0, 4).map((b) => (
                    <div key={b._id || b.categoryName} className="space-y-1 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{b.categoryName || b.category?.name}</span>
                        <span>
                          {formatCurrency(b.spent || 0, currency)} /{" "}
                          {formatCurrency(b.limit || b.amount || 0, currency)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                ((b.spent || 0) / Math.max(1, b.limit || b.amount || 1)) * 100
                              )
                            )}%`,
                          }}
                          className="h-full rounded-full bg-emerald-600"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Recent Transactions
              </h2>
              <Link
                to="/transactions"
                className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                View All
              </Link>
            </div>

            {recentTransactions.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No recent transactions yet. Click <strong>New Transaction</strong> to add one.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {recentTransactions.slice(0, 6).map((tx) => {
                  const signed =
                    tx.type === "income" ? Math.abs(tx.amount || 0) : -Math.abs(tx.amount || 0);
                  return (
                    <div key={tx._id} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                            tx.type === "income"
                              ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60"
                              : "bg-rose-50 text-rose-600 dark:bg-rose-950/60"
                          }`}
                        >
                          {tx.type === "income" ? (
                            <ArrowUpRight className="h-4 w-4" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4" />
                          )}
                        </span>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">{tx.title}</p>
                          <p className="text-[11px] text-slate-400">
                            {tx.category?.name || "Uncategorized"} • {tx.paymentMethod || "UPI"}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-bold ${
                          tx.type === "income"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {formatCurrency(signed, currency, { signed: true })}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      <TransactionModal
        key={isTxModalOpen ? "dashboard-tx-open" : "dashboard-tx-closed"}
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        categories={categories}
        onRefresh={refreshDashboardData}
      />
    </div>
  );
};

export default DashboardPage;
