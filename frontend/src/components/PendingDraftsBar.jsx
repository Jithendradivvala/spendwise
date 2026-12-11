import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Edit3, Trash2, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "react-toastify";
import { LocalNotifications } from "@capacitor/local-notifications";
import api from "../services/api.js";
import { getCategories } from "../services/categoryService.js";
import { isCapacitorAndroid } from "../services/androidNotificationBridge.js";

const POLL_INTERVAL_MS = 60000;
const DRAFT_CHANNEL_ID = "spendwise_pending_drafts";

const PendingDraftsBar = () => {
  const [drafts, setDrafts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editType, setEditType] = useState("expense");
  const [editCategoryId, setEditCategoryId] = useState("");

  const isAndroid = isCapacitorAndroid();
  const seenDraftIdsRef = useRef(new Set());
  const initializedRef = useRef(false);
  const permissionCheckedRef = useRef(false);
  const channelCreatedRef = useRef(false);

  const triggerLocalPendingNotification = useCallback(
    async (newDrafts, totalPendingCount) => {
      if (!isAndroid || !newDrafts.length) return;

      try {
        if (!permissionCheckedRef.current) {
          permissionCheckedRef.current = true;
          const perm = await LocalNotifications.checkPermissions();
          if (perm.display !== "granted") {
            const req = await LocalNotifications.requestPermissions();
            if (req.display !== "granted") return;
          }
        }

        if (!channelCreatedRef.current) {
          channelCreatedRef.current = true;
          await LocalNotifications.createChannel({
            id: DRAFT_CHANNEL_ID,
            name: "Pending Transaction Drafts",
            description: "Alerts when a UPI or bank SMS is ready to review",
            importance: 4,
            visibility: 1,
          });
        }

        const first = newDrafts[0];
        const formattedAmount = Number(first.amount || 0).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });

        const title =
          newDrafts.length === 1
            ? `Pending ${first.type === "income" ? "Income" : "Expense"} Draft`
            : `${newDrafts.length} New Pending Transaction Drafts`;

        const body =
          newDrafts.length === 1
            ? `${first.title || first.merchant || "UPI Alert"} • ₹${formattedAmount} (${first.categoryName || "Review"}) — tap to confirm or edit (${totalPendingCount} pending)`
            : `Latest: ${first.title || first.merchant || "UPI Alert"} • ₹${formattedAmount}. Open SpendWise to review ${totalPendingCount} pending drafts.`;

        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() % 2147483647),
              channelId: DRAFT_CHANNEL_ID,
              title,
              body,
              schedule: { at: new Date(Date.now() + 300) },
              extra: { draftId: first._id },
            },
          ],
        });
      } catch (err) {
        console.error("Local notification schedule failed:", err);
      }
    },
    [isAndroid]
  );

  const loadDraftsAndCategories = useCallback(
    async ({ notifyOnNew = true } = {}) => {
      try {
        const [draftRes, catRes] = await Promise.all([
          api.get("/transaction-drafts", { params: { status: "pending_review" } }),
          getCategories(),
        ]);

        const list = draftRes?.data?.data?.drafts || draftRes?.data?.drafts || [];
        const signature = list.map((d) => `${d._id}:${d.updatedAt || ""}`).join("|");

        setDrafts((prev) => {
          const prevSig = prev.map((d) => `${d._id}:${d.updatedAt || ""}`).join("|");
          return prevSig === signature ? prev : list;
        });

        const catList = catRes?.data?.categories || [];
        setCategories((prev) => {
          const prevCatSig = prev.map((c) => `${c._id}:${c.name || ""}`).join("|");
          const nextCatSig = catList.map((c) => `${c._id}:${c.name || ""}`).join("|");
          return prevCatSig === nextCatSig ? prev : catList;
        });

        setActiveIndex((prev) => (list.length === 0 ? 0 : Math.min(prev, list.length - 1)));

        const currentIds = new Set(list.map((d) => String(d._id)));
        const newlyArrived = list.filter((d) => !seenDraftIdsRef.current.has(String(d._id)));

        if (!initializedRef.current) {
          initializedRef.current = true;
          seenDraftIdsRef.current = currentIds;
          if (notifyOnNew && list.length > 0) {
            await triggerLocalPendingNotification(list, list.length);
          }
        } else {
          seenDraftIdsRef.current = currentIds;
          if (notifyOnNew && newlyArrived.length > 0) {
            await triggerLocalPendingNotification(newlyArrived, list.length);
          }
        }
      } catch (err) {
        console.error("Failed to load pending drafts:", err);
      }
    },
    [triggerLocalPendingNotification]
  );

  useEffect(() => {
    loadDraftsAndCategories({ notifyOnNew: true });

    const handleDraftsUpdated = () => {
      loadDraftsAndCategories({ notifyOnNew: true });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadDraftsAndCategories({ notifyOnNew: false });
      }
    };

    const intervalId = window.setInterval(() => {
      loadDraftsAndCategories({ notifyOnNew: true });
    }, POLL_INTERVAL_MS);

    window.addEventListener("spendwise:drafts-updated", handleDraftsUpdated);
    window.addEventListener("focus", handleDraftsUpdated);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("spendwise:drafts-updated", handleDraftsUpdated);
      window.removeEventListener("focus", handleDraftsUpdated);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadDraftsAndCategories]);

  const topDraft = drafts[activeIndex] || null;

  const findMatchingCategoryId = (draft) => {
    if (!draft) return "";
    if (draft.category?._id) return String(draft.category._id);
    if (draft.category && typeof draft.category === "string") return draft.category;

    const targetName = String(draft.categoryName || "").trim().toLowerCase();
    const targetType = draft.type || "expense";
    if (!targetName || targetName === "unknown") return "";

    const matched = categories.find(
      (c) =>
        String(c.name || "").trim().toLowerCase() === targetName &&
        (!c.type || c.type === targetType)
    );
    return matched?._id ? String(matched._id) : "";
  };

  const openEditor = () => {
    if (!topDraft) return;
    setEditTitle(topDraft.title || topDraft.merchant || "");
    setEditAmount(String(topDraft.amount || ""));
    setEditType(topDraft.type || "expense");
    setEditCategoryId(findMatchingCategoryId(topDraft));
    setEditing(true);
  };

  const handleConfirm = async (useEditedValues = false) => {
    if (!topDraft) return;
    try {
      setSubmitting(true);

      const matchedCatId = useEditedValues
        ? editCategoryId
        : findMatchingCategoryId(topDraft);

      const suggestedName = String(topDraft.categoryName || "").trim();
      const canAutoCreateCategory =
        !matchedCatId && suggestedName && suggestedName.toLowerCase() !== "unknown";

      if (!matchedCatId && !canAutoCreateCategory) {
        toast.info("Select a category first before confirming this transaction.");
        if (!editing) openEditor();
        return;
      }

      const payload = useEditedValues
        ? {
            title: editTitle.trim() || topDraft.title,
            amount: Number(editAmount) || topDraft.amount,
            type: editType,
            categoryId: matchedCatId || undefined,
            categoryName: !matchedCatId && canAutoCreateCategory ? suggestedName : undefined,
          }
        : {
            categoryId: matchedCatId || undefined,
            categoryName: !matchedCatId && canAutoCreateCategory ? suggestedName : undefined,
          };

      await api.post(`/transaction-drafts/${topDraft._id}/confirm`, payload);
      toast.success("Transaction confirmed and added!");
      setEditing(false);
      await loadDraftsAndCategories({ notifyOnNew: false });
      window.dispatchEvent(new Event("spendwise:drafts-updated"));
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to confirm draft");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismiss = async () => {
    if (!topDraft) return;
    try {
      setSubmitting(true);
      await api.post(`/transaction-drafts/${topDraft._id}/dismiss`);
      toast.info("Draft dismissed");
      setEditing(false);
      await loadDraftsAndCategories({ notifyOnNew: false });
      window.dispatchEvent(new Event("spendwise:drafts-updated"));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to dismiss draft");
    } finally {
      setSubmitting(false);
    }
  };

  if (!topDraft) return null;

  const filteredCategories = categories.filter(
    (c) => !c.type || c.type === (editing ? editType : topDraft.type || "expense")
  );

  return (
    <div className="mb-4 rounded-2xl border border-emerald-500/30 bg-emerald-50/80 p-3.5 shadow-xs dark:border-emerald-500/20 dark:bg-emerald-950/30">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Pending Payment Draft ({activeIndex + 1} of {drafts.length})
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                  topDraft.type === "income"
                    ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-600/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                {topDraft.type || "expense"}
              </span>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                {topDraft.paymentMethod || "UPI"} • {topDraft.categoryName || "Unknown"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">
              <strong>{topDraft.title || topDraft.merchant || "UPI Transaction"}</strong> — ₹
              {Number(topDraft.amount || 0).toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {drafts.length > 1 && (
            <div className="mr-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setActiveIndex((prev) => (prev - 1 + drafts.length) % drafts.length);
                }}
                aria-label="Previous draft"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setActiveIndex((prev) => (prev + 1) % drafts.length);
                }}
                aria-label="Next draft"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => handleConfirm(false)}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Confirm</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => (editing ? setEditing(false) : openEditor())}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>{editing ? "Cancel" : "Edit"}</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleDismiss}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-slate-900 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Dismiss</span>
          </button>
        </div>
      </div>

      {editing && (
        <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-emerald-500/20 pt-3 sm:grid-cols-4">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Title / Merchant"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="number"
            step="0.01"
            value={editAmount}
            onChange={(e) => setEditAmount(e.target.value)}
            placeholder="Amount"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <select
            value={editType}
            onChange={(e) => {
              setEditType(e.target.value);
              setEditCategoryId("");
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <div className="flex gap-2">
            <select
              value={editCategoryId}
              onChange={(e) => setEditCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="">
                {topDraft.categoryName && topDraft.categoryName !== "Unknown"
                  ? `Auto: ${topDraft.categoryName}`
                  : "Select Category"}
              </option>
              {filteredCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleConfirm(true)}
              className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PendingDraftsBar;