import mongoose from "mongoose";

const transactionDraftSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, "Amount must be greater than 0"],
    },
    currency: {
      type: String,
      enum: ["INR", "USD", "EUR", "GBP"],
      default: "INR",
    },
    type: {
      type: String,
      enum: ["income", "expense", "transfer"],
      required: true,
    },
    categoryName: {
      type: String,
      trim: true,
      default: "Unknown",
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    merchant: {
      type: String,
      trim: true,
      default: "",
    },
    paymentMethod: {
      type: String,
      enum: ["Cash", "UPI", "Card", "Bank Transfer", "Other"],
      default: "UPI",
    },
    date: {
      type: Date,
      default: Date.now,
    },
    referenceId: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    accountLast4: {
      type: String,
      trim: true,
      default: null,
    },
    sourceApp: {
      type: String,
      trim: true,
      default: "android_notification",
    },
    deviceId: {
      type: String,
      trim: true,
      default: null,
    },
    fingerprint: {
      type: String,
      required: true,
      index: true,
    },
    parsedStatus: {
      type: String,
      enum: ["successful", "pending", "failed", "refund", "reversal", "ambiguous"],
      default: "successful",
    },
    draftStatus: {
      type: String,
      enum: ["pending_review", "confirmed", "dismissed", "ignored"],
      default: "pending_review",
      index: true,
    },
    confirmedTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Transaction",
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  { timestamps: true }
);

transactionDraftSchema.index({ user: 1, fingerprint: 1 }, { unique: true });

const TransactionDraft = mongoose.model("TransactionDraft", transactionDraftSchema);
export default TransactionDraft;