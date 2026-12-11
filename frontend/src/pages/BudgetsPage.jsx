import { useCallback, useEffect, useState } from "react";
import { PiggyBank, Edit3, Loader2, AlertTriangle, CheckCircle2, Calendar } from "lucide-react";
import { toast } from "react-toastify";
import api from "../services/api.js";
import { getCategories } from "../services/categoryService.js";
import { getTransactions } from "../services/transactionService.js";
import {
  CURRENCY_CHANGE_EVENT,
  formatCurrency,
  getCurrentMonthStr,
  getStoredCurrency,
} from "../utils/formatters.js";

const getMonthRange = (monthStr) => {
  const [yearStr, monthPart] = String(monthStr || "").split("-");
  const year = Number(yearStr);
  const monthIdx = Number(monthPart) - 1;
  if (!Number.isInteger(year) || !Number.isInteger(monthIdx) || monthIdx < 0 || monthIdx > 11) {
    return { startDate: undefined, endDate: undefined };
  }
  const start = new Date(Date.UTC(year, monthIdx, 1));
  const end = new Date(Date.UTC(year, monthIdx + 1, 0));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
};

const BudgetsPage = () => {
  const [month, setMonth] = useState(getCurrentMonthStr);
  const [currency, setCurrency] = useState(getStoredCurrency);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    totalBudget: 0,
    totalSpent: 0,
    remainingBudget: 0,
    overallUtilizationPct: 0,
    budgets: [],
  });

  const [editingCategory, setEditingCategory] = useState(null);
  const [limitInput, setLimitInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const syncCurrency = () => setCurrency(getStoredCurrency());
    window.addEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
    window.addEventListener("storage", syncCurrency);
    return () => {
      window.removeEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
      window.removeEventListener("storage", syncCurrency);
    };
  }, []);

  const buildBudgetsSummary = useCallback(async () => {
    const { startDate, endDate } = getMonthRange(month);
    const [catRes, txRes] = await Promise.all([
      getCategories(),
      getTransactions({
        type: "expense",
        startDate,
        endDate,
        page: 1,
        limit: 200,
      }),
    ]);

    const categories = catRes?.data?.categories || catRes?.categories || [];
    const expenses = txRes?.data?.transactions || txRes?.transactions || [];

    const spentByCategory = new Map();
    const countByCategory = new Map();

    for (const tx of expenses) {
      if (tx.type !== "expense") continue;
      const catId = String(tx.category?._id || tx.category || "uncategorized");
      const amt = Math.abs(Number(tx.amount) || 0);
      spentByCategory.set(catId, (spentByCategory.get(catId) || 0) + amt);
      countByCategory.set(catId, (countByCategory.get(catId) || 0) + 1);
    }

    const items = categories.map((cat) => {
      const catId = String(cat._id);
      const limit = Number(cat.monthlyBudget ?? cat.budgetLimit ?? cat.limit ?? 0) || 0;
      const spent = spentByCategory.get(catId) || 0;
      const transactionCount = countByCategory.get(catId) || 0;

      return {
        categoryId: catId,
        categoryName: cat.name || "Category",
        color: cat.color || "#10b981",
        limit,
        spent,
        transactionCount,
      };
    });

    const totalBudget = items.reduce((sum, item) => sum + item.limit, 0);
    const totalSpent = items.reduce((sum, item) => sum + item.spent, 0);
    const remainingBudget = totalBudget - totalSpent;
    const overallUtilizationPct =
      totalBudget > 0 ? Math.min(Math.round((totalSpent / totalBudget) * 100), 100) : 0;

    return {
      totalBudget,
      totalSpent,
      remainingBudget,
      overallUtilizationPct,
      budgets: items,
    };
  }, [month]);

  const refreshBudgets = useCallback(
    async ({ showSpinner = false } = {}) => {
      try {
        if (showSpinner) setLoading(true);
        const summary = await buildBudgetsSummary();
        setData(summary);
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load budgets");
      } finally {
        setLoading(false);
      }
    },
    [buildBudgetsSummary]
  );

  useEffect(() => {
    refreshBudgets({ showSpinner: true });
  }, [refreshBudgets]);

  useEffect(() => {
    const handleTransactionsUpdated = () => {
      refreshBudgets({ showSpinner: false });
    };

    window.addEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    };
  }, [refreshBudgets]);

  const startEdit = (item) => {
    setEditingCategory({ id: item.categoryId, name: item.categoryName });
    setLimitInput(String(item.limit ?? ""));
  };

  const handleSaveLimit = async (e) => {
    e.preventDefault();
    const numericLimit = Number(limitInput);
    if (!editingCategory?.id || !Number.isFinite(numericLimit) || numericLimit < 0) {
      toast.error("Please enter a valid budget amount (0 or greater).");
      return;
    }

    try {
      setSaving(true);
      await api.put(`/categories/${editingCategory.id}`, {
        monthlyBudget: numericLimit,
      });
      toast.success(`Updated ${editingCategory.name} budget`);
      setEditingCategory(null);
      setLimitInput("");
      await refreshBudgets({ showSpinner: false });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not update budget");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Category Budgets</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track monthly expense limits per category and adjust targets anytime.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setLoading(true);
                setMonth(e.target.value || getCurrentMonthStr());
              }}
              className="bg-transparent font-medium text-slate-800 outline-none dark:text-slate-200"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const current = getCurrentMonthStr();
              if (month !== current) {
                setLoading(true);
                setMonth(current);
              }
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            This Month
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Monthly Budget</span>
            <PiggyBank className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(data.totalBudget, currency)}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {data.overallUtilizationPct}% overall utilized
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Spent ({month})</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(data.totalSpent, currency)}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Across tracked expense categories</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Remaining Budget</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatCurrency(data.remainingBudget, currency)}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Available to spend</p>
        </div>
      </div>

      {/* Inline Budget Editor */}
      {editingCategory && (
        <form
          onSubmit={handleSaveLimit}
          className="flex flex-col gap-3 rounded-2xl border border-emerald-500/30 bg-white p-4 shadow-sm dark:border-emerald-500/20 dark:bg-slate-900 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Monthly Limit for {editingCategory.name} ({currency})
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Limit"}
            </button>
            <button
              type="button"
              onClick={() => setEditingCategory(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Budget Cards */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : data.budgets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          No categories found yet. Create a category on the Transactions page to set monthly budgets.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {data.budgets.map((item) => {
            const pct = item.limit > 0 ? Math.min(Math.round((item.spent / item.limit) * 100), 100) : 0;
            const isExceeded = item.limit > 0 && item.spent > item.limit;
            const isWarning = !isExceeded && pct >= 80;

            return (
              <div
                key={item.categoryId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.categoryName}
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        {item.transactionCount} transaction(s)
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isExceeded
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                        : isWarning
                          ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {isExceeded ? "Exceeded" : isWarning ? "Near Limit" : "Healthy"}
                  </span>
                </div>

                <div className="mt-4 flex items-baseline justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatCurrency(item.spent, currency)}{" "}
                    <span className="font-normal text-slate-400">spent</span>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    of {formatCurrency(item.limit, currency)} limit
                  </span>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isExceeded
                        ? "bg-rose-500"
                        : isWarning
                          ? "bg-amber-500"
                          : "bg-emerald-600"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{pct}% used</span>
                  <span>{formatCurrency(Math.max(item.limit - item.spent, 0), currency)} left</span>
                </div>

                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-600 dark:text-emerald-400"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit Monthly Budget</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BudgetsPage;