import crypto from "crypto";
import TransactionDraft from "../models/TransactionDraft.js";
import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";
import MerchantMapping from "../models/MerchantMapping.js";
import { parseTransactionMessage } from "../utils/transactionParser.js";

const buildFingerprint = ({
  userId,
  referenceId,
  amount,
  type,
  merchant,
  date,
  accountLast4,
}) => {
  if (referenceId) {
    return crypto
      .createHash("sha256")
      .update(`${userId}:ref:${String(referenceId).toLowerCase()}`)
      .digest("hex");
  }

  const d = date ? new Date(date) : new Date();
  const bucketMinutes = Number.isNaN(d.getTime())
    ? ""
    : `${d.toISOString().slice(0, 13)}:${String(Math.floor(d.getUTCMinutes() / 5)).padStart(2, "0")}`;

  const rawKey = [
    userId,
    type || "",
    Number(amount || 0).toFixed(2),
    String(merchant || "").toLowerCase().trim(),
    String(accountLast4 || "").trim(),
    bucketMinutes,
  ].join("|");

  return crypto.createHash("sha256").update(rawKey).digest("hex");
};

const resolveCategoryDoc = async (userId, { categoryId, categoryName }) => {
  if (categoryId) {
    const byId = await Category.findOne({ _id: categoryId, user: userId });
    if (byId) return byId;
  }
  if (categoryName && categoryName !== "Unknown") {
    const escaped = String(categoryName).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const byName = await Category.findOne({
      user: userId,
      name: new RegExp(`^${escaped}$`, "i"),
    });
    if (byName) return byName;
  }
  return null;
};

export const submitTransactionDraft = async (req, res, next) => {
  try {
    const {
      rawMessage,
      message,
      sourceApp,
      deviceId,
      timestamp,
      amount: clientAmount,
      currency: clientCurrency,
      type: clientType,
      merchant: clientMerchant,
      paymentMethod: clientPaymentMethod,
      categoryName: clientCategoryName,
      referenceId: clientRef,
      accountLast4: clientAccount,
      notes,
    } = req.body;

    const customMappings = await MerchantMapping.find({ user: req.user._id });

    const parsed = parseTransactionMessage(rawMessage || message || "", {
      sourceApp,
      timestamp,
      defaultCurrency: req.user?.preferredCurrency || "INR",
      customMappings,
    });

    const amount = Number(clientAmount ?? parsed.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Valid transaction amount greater than 0 is required",
      });
    }

    if (parsed.isSelfTransfer || clientType === "transfer") {
      return res.status(200).json({
        success: true,
        duplicate: false,
        ignored: true,
        reason: "self_transfer",
        message: "Self-transfer detected; ignored so it does not skew income or expenses.",
      });
    }

    if (parsed.parsedStatus === "failed") {
      return res.status(200).json({
        success: true,
        duplicate: false,
        ignored: true,
        reason: "failed_payment",
        message: "Failed payment detected; not recorded as an expense.",
      });
    }

    const type = ["income", "expense"].includes(clientType)
      ? clientType
      : ["income", "expense"].includes(parsed.type)
        ? parsed.type
        : "expense";

    const merchant = String(clientMerchant ?? parsed.merchant ?? "").trim();
    const referenceId = String(clientRef ?? parsed.referenceId ?? "").trim() || null;
    const accountLast4 = String(clientAccount ?? parsed.accountLast4 ?? "").trim() || null;
    const date = parsed.date;

    const fingerprint = buildFingerprint({
      userId: req.user._id,
      referenceId,
      amount,
      type,
      merchant,
      date,
      accountLast4,
    });

    const existingDraft = await TransactionDraft.findOne({
      user: req.user._id,
      fingerprint,
    });

    if (existingDraft) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        data: { draft: existingDraft },
      });
    }

    const categoryName = String(clientCategoryName || parsed.category || "Unknown").trim();
    const categoryDoc = await resolveCategoryDoc(req.user._id, { categoryName });

    const title =
      merchant ||
      (type === "income" ? "Incoming Payment" : "Payment") ||
      "Detected Transaction";

    const draft = await TransactionDraft.create({
      user: req.user._id,
      title,
      amount: Number(amount.toFixed(2)),
      currency: ["INR", "USD", "EUR", "GBP"].includes(clientCurrency)
        ? clientCurrency
        : parsed.currency || req.user?.preferredCurrency || "INR",
      type,
      categoryName,
      category: categoryDoc?._id || null,
      merchant,
      paymentMethod: ["Cash", "UPI", "Card", "Bank Transfer", "Other"].includes(clientPaymentMethod)
        ? clientPaymentMethod
        : parsed.paymentMethod || "UPI",
      date,
      referenceId,
      accountLast4,
      sourceApp: sourceApp || parsed.sourceApp || "android_notification",
      deviceId: deviceId || null,
      fingerprint,
      parsedStatus: parsed.parsedStatus || parsed.status || "successful",
      draftStatus: "pending_review",
      notes: notes ? String(notes).trim() : "",
    });

    return res.status(201).json({
      success: true,
      duplicate: false,
      data: { draft },
    });
  } catch (err) {
    if (err?.code === 11000) {
      const existing = await TransactionDraft.findOne({ user: req.user._id }).sort({ createdAt: -1 });
      return res.status(200).json({
        success: true,
        duplicate: true,
        data: { draft: existing },
      });
    }
    return next(err);
  }
};

export const getPendingDrafts = async (req, res, next) => {
  try {
    const statusFilter = req.query.status || "pending_review";
    const query = { user: req.user._id };
    if (statusFilter !== "all") {
      query.draftStatus = statusFilter;
    }

    const drafts = await TransactionDraft.find(query)
      .populate("category", "name color icon type")
      .sort({ createdAt: -1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      data: { drafts },
    });
  } catch (err) {
    return next(err);
  }
};

export const updatePendingDraft = async (req, res, next) => {
  try {
    const draft = await TransactionDraft.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!draft) {
      return res.status(404).json({ success: false, message: "Draft not found" });
    }

    const { title, amount, type, categoryId, categoryName, merchant, paymentMethod, date, notes } =
      req.body;

    if (title !== undefined) draft.title = String(title).trim();
    if (amount !== undefined) {
      const num = Number(amount);
      if (!Number.isFinite(num) || num <= 0) {
        return res.status(400).json({ success: false, message: "Amount must be greater than 0" });
      }
      draft.amount = Number(num.toFixed(2));
    }
    if (type && ["income", "expense"].includes(type)) draft.type = type;
    if (merchant !== undefined) draft.merchant = String(merchant).trim();
    if (paymentMethod && ["Cash", "UPI", "Card", "Bank Transfer", "Other"].includes(paymentMethod)) {
      draft.paymentMethod = paymentMethod;
    }
    if (date) draft.date = new Date(date);
    if (notes !== undefined) draft.notes = String(notes).trim();

    if (categoryId || categoryName) {
      const catDoc = await resolveCategoryDoc(req.user._id, { categoryId, categoryName });
      if (catDoc) {
        draft.category = catDoc._id;
        draft.categoryName = catDoc.name;
      } else if (categoryName) {
        draft.categoryName = String(categoryName).trim();
      }
    }

    await draft.save();
    return res.status(200).json({ success: true, data: { draft } });
  } catch (err) {
    return next(err);
  }
};

export const confirmDraft = async (req, res, next) => {
  try {
    const draft = await TransactionDraft.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!draft) {
      return res.status(404).json({ success: false, message: "Draft not found" });
    }

    if (draft.draftStatus === "confirmed" && draft.confirmedTransaction) {
      const existingTx = await Transaction.findOne({
        _id: draft.confirmedTransaction,
        user: req.user._id,
      });
      return res.status(200).json({
        success: true,
        alreadyConfirmed: true,
        data: { draft, transaction: existingTx },
      });
    }

    let resolvedCategory = await resolveCategoryDoc(req.user._id, {
      categoryId: req.body.categoryId || draft.category,
      categoryName: req.body.categoryName || draft.categoryName,
    });

    const requestedCatName = String(req.body.categoryName || draft.categoryName || "").trim();
    if (!resolvedCategory && requestedCatName && requestedCatName.toLowerCase() !== "unknown") {
      resolvedCategory = await Category.create({
        user: req.user._id,
        name: requestedCatName,
        type: ["income", "expense"].includes(req.body.type) ? req.body.type : draft.type || "expense",
        color: "#10b981",
      });
    }

    if (!resolvedCategory) {
      return res.status(400).json({
        success: false,
        message: "Please select or create a valid category before confirming this transaction.",
      });
    }

    if (!resolvedCategory) {
      return res.status(400).json({
        success: false,
        message: "Please select or create a valid category before confirming this transaction.",
      });
    }

    const finalAmount = Number(req.body.amount ?? draft.amount);
    const finalType = ["income", "expense"].includes(req.body.type) ? req.body.type : draft.type;
    const finalTitle = String(req.body.title ?? draft.title ?? draft.merchant ?? "Transaction").trim();
    const finalMerchant = String(req.body.merchant ?? draft.merchant ?? "").trim();

    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      return res.status(400).json({ success: false, message: "Amount must be greater than 0" });
    }

    const homeCurrency = req.user?.preferredCurrency || "INR";

    const transaction = await Transaction.create({
      user: req.user._id,
      title: finalTitle,
      amount: Number(finalAmount.toFixed(2)),
      originalAmount: Number(finalAmount.toFixed(2)),
      originalCurrency: draft.currency || homeCurrency,
      homeCurrency,
      exchangeRate: 1,
      type: finalType,
      category: resolvedCategory._id,
      date: req.body.date ? new Date(req.body.date) : draft.date || new Date(),
      paymentMethod: req.body.paymentMethod || draft.paymentMethod || "UPI",
      notes:
        req.body.notes !== undefined
          ? String(req.body.notes).trim()
          : draft.notes || (draft.referenceId ? `Ref: ${draft.referenceId}` : ""),
    });

    if (finalMerchant) {
      await MerchantMapping.findOneAndUpdate(
        { user: req.user._id, keyword: finalMerchant.toLowerCase() },
        {
          categoryName: resolvedCategory.name,
          category: resolvedCategory._id,
        },
        { upsert: true, new: true }
      );
    }

    draft.draftStatus = "confirmed";
    draft.category = resolvedCategory._id;
    draft.categoryName = resolvedCategory.name;
    draft.confirmedTransaction = transaction._id;
    await draft.save();

    await transaction.populate("category", "name color icon type");

    return res.status(201).json({
      success: true,
      message: "Transaction confirmed and added to history",
      data: { draft, transaction },
    });
  } catch (err) {
    return next(err);
  }
};

export const dismissDraft = async (req, res, next) => {
  try {
    const draft = await TransactionDraft.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!draft) {
      return res.status(404).json({ success: false, message: "Draft not found" });
    }

    draft.draftStatus = "dismissed";
    await draft.save();

    return res.status(200).json({
      success: true,
      message: "Draft dismissed",
      data: { draft },
    });
  } catch (err) {
    return next(err);
  }
};