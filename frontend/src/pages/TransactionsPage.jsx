import { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Search,
  Filter,
  Tag,
  Edit2,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Download,
  FileDown,
} from "lucide-react";
import { toast } from "react-toastify";
import { getTransactions, deleteTransaction } from "../services/transactionService.js";
import { getCategories } from "../services/categoryService.js";
import {
  CURRENCY_CHANGE_EVENT,
  formatCurrency,
  formatNativeCurrency,
  getStoredCurrency,
  normalizeCurrency,
} from "../utils/formatters.js";
import { exportTransactionsToCsv, downloadReportPdf } from "../utils/reportExporter.js";
import TransactionModal from "../components/TransactionModal.jsx";
import CategoryModal from "../components/CategoryModal.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";

const PAGE_SIZE = 10;

const TransactionsPage = () => {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [currency, setCurrency] = useState(getStoredCurrency);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortOption, setSortOption] = useState("date:desc");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    totalCount: 0,
    totalPages: 1,
    currentPage: 1,
    limit: PAGE_SIZE,
    hasNextPage: false,
    hasPrevPage: false,
  });

  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [pendingDeleteTx, setPendingDeleteTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(false);

  useEffect(() => {
    const syncCurrency = () => setCurrency(getStoredCurrency());
    window.addEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
    window.addEventListener("storage", syncCurrency);
    return () => {
      window.removeEventListener(CURRENCY_CHANGE_EVENT, syncCurrency);
      window.removeEventListener("storage", syncCurrency);
    };
  }, []);

  const buildQueryParams = useCallback(() => {
    const [sortBy, sortOrder] = sortOption.split(":");
    const params = {
      page,
      limit: PAGE_SIZE,
      sortBy: sortBy || "date",
      sortOrder: sortOrder || "desc",
    };
    if (search.trim()) params.search = search.trim();
    if (typeFilter) params.type = typeFilter;
    if (categoryFilter) params.category = categoryFilter;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return params;
  }, [search, typeFilter, categoryFilter, startDate, endDate, sortOption, page]);

  const loadWorkspaceData = useCallback(
    async (showSpinner = true) => {
      try {
        if (showSpinner) {
          setLoading(true);
        }
        const [txRes, catRes] = await Promise.all([
          getTransactions(buildQueryParams()),
          getCategories(),
        ]);

        setTransactions(txRes?.data?.transactions || []);
        setPagination(
          txRes?.data?.pagination || {
            totalCount: 0,
            totalPages: 1,
            currentPage: page,
            limit: PAGE_SIZE,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
        setCategories(catRes?.data?.categories || []);
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load data");
      } finally {
        setLoading(false);
      }
    },
    [buildQueryParams, page]
  );

  useEffect(() => {
    let active = true;

    const runInitialFetch = async () => {
      try {
        const [txRes, catRes] = await Promise.all([
          getTransactions(buildQueryParams()),
          getCategories(),
        ]);

        if (!active) return;
        setTransactions(txRes?.data?.transactions || []);
        setPagination(
          txRes?.data?.pagination || {
            totalCount: 0,
            totalPages: 1,
            currentPage: page,
            limit: PAGE_SIZE,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
        setCategories(catRes?.data?.categories || []);
      } catch (err) {
        if (!active) return;
        toast.error(err?.response?.data?.message || "Failed to load data");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    runInitialFetch();

    return () => {
      active = false;
    };
  }, [buildQueryParams, page]);

  useEffect(() => {
    const handleTransactionsUpdated = () => {
      loadWorkspaceData(false);
    };

    window.addEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleTransactionsUpdated);
    };
  }, [loadWorkspaceData]);

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("");
    setCategoryFilter("");
    setStartDate("");
    setEndDate("");
    setSortOption("date:desc");
    setPage(1);
  };

  const handleConfirmDeleteTx = async () => {
    if (!pendingDeleteTx) return;
    try {
      setDeletingTx(true);
      await deleteTransaction(pendingDeleteTx._id);
      toast.success("Transaction deleted");
      setPendingDeleteTx(null);
      await loadWorkspaceData(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Delete failed");
    } finally {
      setDeletingTx(false);
    }
  };

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, curr) => acc + (curr.amount || 0), 0);

  const totalExpense = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, curr) => acc + (curr.amount || 0), 0);

  const netFlow = totalIncome - totalExpense;

  const buildFilterSummaryText = () => {
    const parts = [];
    if (typeFilter) parts.push(`Type: ${typeFilter}`);
    if (categoryFilter) {
      const cat = categories.find((c) => c._id === categoryFilter);
      parts.push(`Category: ${cat?.name || categoryFilter}`);
    }
    if (startDate || endDate) parts.push(`Range: ${startDate || "Start"} to ${endDate || "End"}`);
    if (search.trim()) parts.push(`Search: "${search.trim()}"`);
    return parts.length > 0 ? parts.join(" | ") : "All transactions";
  };

  const handleExportCsv = () => {
    if (transactions.length === 0) {
      toast.info("No transactions in the current view to export.");
      return;
    }
    exportTransactionsToCsv(transactions);
    toast.success("Transactions CSV downloaded");
  };

  const handleDownloadPdf = () => {
    if (transactions.length === 0) {
      toast.info("No transactions in the current view to export.");
      return;
    }

    const rows = transactions.map((tx) => {
      const signedAmount =
        tx.type === "income" ? Math.abs(tx.amount || 0) : -Math.abs(tx.amount || 0);
      const origCurr = normalizeCurrency(tx.originalCurrency || tx.homeCurrency || currency);
      const txHomeCurr = normalizeCurrency(tx.homeCurrency || currency);
      const hasForeign =
        tx.originalAmount && origCurr !== txHomeCurr;

      const amountLabel = hasForeign
        ? `${formatCurrency(signedAmount, currency, {
            signed: true,
            sourceCurrency: txHomeCurr,
          })} (${origCurr} ${formatNativeCurrency(tx.originalAmount, origCurr)})`
        : formatCurrency(signedAmount, currency, {
            signed: true,
            sourceCurrency: txHomeCurr,
          });

      return [
        tx.date
          ? new Date(tx.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })
          : "",
        tx.title || "",
        tx.type || "",
        tx.category?.name || "Uncategorized",
        tx.paymentMethod || "",
        amountLabel,
      ];
    });

    downloadReportPdf({
      title: "SpendWise - Transactions Report",
      subtitle: buildFilterSummaryText(),
      fileName: "spendwise-transactions.pdf",
      summaryItems: [
        { label: "Filtered Income", value: formatCurrency(totalIncome, currency) },
        { label: "Filtered Expenses", value: formatCurrency(totalExpense, currency) },
        { label: "Net Cash Flow", value: formatCurrency(netFlow, currency, { signed: true }) },
      ],
      headers: ["Date", "Title", "Type", "Category", "Method", "Amount"],
      rows,
    });
    toast.success("Transactions PDF downloaded");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Transactions & Categories</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Monitor cash flow, log income/expenses, and manage spending categories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5 text-emerald-500" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <FileDown className="h-3.5 w-3.5 text-emerald-500" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCatModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Tag className="h-4 w-4 text-emerald-500" />
            <span>Manage Categories</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditItem(null);
              setIsTxModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>New Transaction</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Filtered Income</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(totalIncome, currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Filtered Expenses</span>
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500">
              <ArrowDownRight className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(totalExpense, currency)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Net Cash Flow</span>
            <span className={`text-xs font-semibold ${netFlow >= 0 ? "text-emerald-500" : "text-rose-500"}`}>
              {netFlow >= 0 ? "+Positive" : "-Deficit"}
            </span>
          </div>
          <div className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            {formatCurrency(netFlow, currency)}
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by title or notes..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-10 pr-3.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-medium text-slate-700 outline-none dark:text-slate-300"
              >
                <option value="">All Types</option>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent font-medium text-slate-700 outline-none dark:text-slate-300"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950/50">
              <select
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort transactions"
                className="bg-transparent font-medium text-slate-700 outline-none dark:text-slate-300"
              >
                <option value="date:desc">Newest First</option>
                <option value="date:asc">Oldest First</option>
                <option value="amount:desc">Amount: High to Low</option>
                <option value="amount:asc">Amount: Low to High</option>
                <option value="title:asc">Title: A to Z</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-500 dark:text-slate-400">Date Range:</span>
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-1 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200"
            />
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No transactions found matching criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/50 text-slate-500 uppercase tracking-wider font-semibold dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Title & Notes</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5">Amount (Home & Foreign)</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => {
                  const signedAmount =
                    tx.type === "income" ? Math.abs(tx.amount || 0) : -Math.abs(tx.amount || 0);
                  const origCurr = normalizeCurrency(tx.originalCurrency || tx.homeCurrency || currency);
                  const txHomeCurr = normalizeCurrency(tx.homeCurrency || currency);
                  const isForeignEntry = Boolean(tx.originalAmount && origCurr !== txHomeCurr);

                  return (
                    <tr key={tx._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {new Date(tx.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {tx.title}
                          </span>
                          {isForeignEntry && (
                            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              {origCurr} {tx.type === "expense" ? "Expense" : "Income"}:{" "}
                              {formatNativeCurrency(tx.originalAmount, origCurr)}
                            </span>
                          )}
                        </div>
                        {tx.notes && (
                          <div className="text-[11px] text-slate-400 truncate max-w-xs">{tx.notes}</div>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: tx.category?.color || "#10b981" }}
                          />
                          {tx.category?.name || "Uncategorized"}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {tx.paymentMethod || "UPI"}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div
                          className={`font-bold ${
                            tx.type === "income"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {formatCurrency(signedAmount, currency, {
                            signed: true,
                            sourceCurrency: txHomeCurr,
                          })}
                        </div>
                        {isForeignEntry && (
                          <div className="text-[11px] text-slate-400">
                            Original: {formatNativeCurrency(tx.originalAmount, origCurr)} ({origCurr})
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditItem(tx);
                            setIsTxModalOpen(true);
                          }}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteTx(tx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && pagination.totalCount > 0 && (
          <div className="flex flex-col gap-2 border-t border-slate-100 px-5 py-3.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing page <strong className="text-slate-800 dark:text-slate-200">{pagination.currentPage}</strong> of{" "}
              <strong className="text-slate-800 dark:text-slate-200">{pagination.totalPages}</strong> ({pagination.totalCount} total)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      <TransactionModal
        isOpen={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        categories={categories}
        editItem={editItem}
        onRefresh={() => loadWorkspaceData(false)}
      />

      <CategoryModal
        isOpen={isCatModalOpen}
        onClose={() => setIsCatModalOpen(false)}
        categories={categories}
        onRefresh={() => loadWorkspaceData(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteTx)}
        title="Delete Transaction"
        message={
          pendingDeleteTx
            ? `Delete "${pendingDeleteTx.title}"? This action cannot be undone.`
            : "Are you sure you want to delete this transaction?"
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        isSubmitting={deletingTx}
        onConfirm={handleConfirmDeleteTx}
        onCancel={() => {
          if (!deletingTx) setPendingDeleteTx(null);
        }}
      />
    </div>
  );
};

export default TransactionsPage;