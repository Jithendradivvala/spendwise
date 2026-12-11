import { useState } from "react";
import { X, Loader2, ArrowRightLeft } from "lucide-react";
import { toast } from "react-toastify";
import { createTransaction, updateTransaction } from "../services/transactionService.js";
import {
  SUPPORTED_CURRENCIES,
  convertCurrencyAmount,
  formatNativeCurrency,
  getStoredBaseCurrency,
  getStoredCurrency,
  normalizeCurrency,
} from "../utils/formatters.js";

const PAYMENT_METHODS = ["UPI", "Card", "Cash", "Bank Transfer", "Other"];

const getInitialDateStr = (editItem) => {
  if (editItem?.date) {
    const parsed = new Date(editItem.date);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
};

const TransactionModal = ({
  isOpen,
  onClose,
  categories = [],
  editItem = null,
  onRefresh,
}) => {
  const homeCurrency = normalizeCurrency(getStoredCurrency() || getStoredBaseCurrency());

  const [title, setTitle] = useState(() => editItem?.title || "");
  const [amount, setAmount] = useState(() =>
    editItem ? String(editItem.originalAmount ?? editItem.amount ?? "") : ""
  );
  const [txCurrency, setTxCurrency] = useState(() =>
    normalizeCurrency(editItem?.originalCurrency || homeCurrency)
  );
  const [type, setType] = useState(() => editItem?.type || "expense");
  const [category, setCategory] = useState(() => {
    if (editItem?.category) {
      return String(editItem.category?._id || editItem.category);
    }
    return categories[0]?._id ? String(categories[0]._id) : "";
  });
  const [date, setDate] = useState(() => getInitialDateStr(editItem));
  const [paymentMethod, setPaymentMethod] = useState(() => editItem?.paymentMethod || "UPI");
  const [notes, setNotes] = useState(() => editItem?.notes || "");
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const numericEntered = Number(amount);
  const isForeignCurrency = txCurrency !== homeCurrency;
  const convertedPreview =
    Number.isFinite(numericEntered) && numericEntered > 0
      ? convertCurrencyAmount(numericEntered, txCurrency, homeCurrency)
      : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a transaction title.");
      return;
    }
    if (!Number.isFinite(numericEntered) || numericEntered <= 0) {
      toast.error("Please enter a valid amount greater than 0.");
      return;
    }
    if (!category) {
      toast.error("Please select a category.");
      return;
    }

    const payload = {
      title: title.trim(),
      amount: Number(convertedPreview.toFixed(2)),
      originalAmount: Number(numericEntered.toFixed(2)),
      originalCurrency: txCurrency,
      homeCurrency,
      type,
      category,
      date,
      paymentMethod,
      notes: notes.trim(),
    };

    try {
      setSubmitting(true);
      if (editItem?._id) {
        await updateTransaction(editItem._id, payload);
        toast.success("Transaction updated");
      } else {
        await createTransaction(payload);
        toast.success("Transaction added");
      }
      if (typeof onRefresh === "function") {
        await onRefresh();
      }
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save transaction");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editItem ? "Edit Transaction" : "New Transaction"}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Enter in any currency—foreign amounts convert automatically to {homeCurrency}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setType("expense")}
              className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                type === "expense"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setType("income")}
              className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                type === "income"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Income
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Flight booking, Client payment, Groceries"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Amount ({txCurrency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Currency
              </label>
              <select
                value={txCurrency}
                onChange={(e) => setTxCurrency(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isForeignCurrency && convertedPreview > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-2 font-medium">
                <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {txCurrency} expense ({formatNativeCurrency(numericEntered, txCurrency)}) converts to:
                </span>
              </div>
              <strong className="font-bold">
                {formatNativeCurrency(convertedPreview, homeCurrency)} ({homeCurrency})
              </strong>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional description..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editItem ? "Update Transaction" : "Save Transaction"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;