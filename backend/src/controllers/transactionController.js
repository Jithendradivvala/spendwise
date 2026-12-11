import Transaction from "../models/Transaction.js";
import Category from "../models/Category.js";

const RATES_PER_USD = {
  USD: 1,
  INR: 85,
  EUR: 0.92,
  GBP: 0.79,
};

const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP"];

const normalizeCurrencyCode = (code, fallback = "INR") => {
  const upper = String(code || fallback).trim().toUpperCase();
  return SUPPORTED_CURRENCIES.includes(upper) ? upper : fallback;
};

const convertBetweenCurrencies = (amount, fromCurrency, toCurrency) => {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return { convertedAmount: 0, rate: 1 };
  const from = normalizeCurrencyCode(fromCurrency, "INR");
  const to = normalizeCurrencyCode(toCurrency, "INR");
  if (from === to) return { convertedAmount: Number(num.toFixed(2)), rate: 1 };

  const rate = (RATES_PER_USD[to] || 1) / (RATES_PER_USD[from] || 1);
  return {
    convertedAmount: Number((num * rate).toFixed(2)),
    rate: Number(rate.toFixed(6)),
  };
};

export const getTransactions = async (req, res, next) => {
  try {
    const {
      type,
      category,
      startDate,
      endDate,
      search,
      sortBy = "date",
      sortOrder = "desc",
      page = 1,
      limit = 10,
    } = req.query;

    const filter = { user: req.user._id };

    if (type && ["income", "expense"].includes(type)) {
      filter.type = type;
    }

    if (category) {
      filter.category = category;
    }

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        filter.date.$gte = new Date(`${startDate}T00:00:00.000Z`);
      }
      if (endDate) {
        filter.date.$lte = new Date(`${endDate}T23:59:59.999Z`);
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ title: regex }, { notes: regex }];
    }

    const allowedSortFields = ["date", "amount", "title", "createdAt"];
    const resolvedSortField = allowedSortFields.includes(sortBy) ? sortBy : "date";
    const resolvedSortOrder = sortOrder === "asc" ? 1 : -1;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, totalCount] = await Promise.all([
      Transaction.find(filter)
        .populate("category", "name color icon type")
        .sort({ [resolvedSortField]: resolvedSortOrder, _id: -1 })
        .skip(skip)
        .limit(limitNum),
      Transaction.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limitNum));

    return res.status(200).json({
      success: true,
      data: {
        transactions,
        pagination: {
          totalCount,
          totalPages,
          currentPage: pageNum,
          limit: limitNum,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const createTransaction = async (req, res, next) => {
  try {
    const {
      title,
      amount,
      originalAmount,
      originalCurrency,
      homeCurrency,
      type,
      category,
      date,
      paymentMethod,
      notes,
    } = req.body;

    const categoryDoc = await Category.findOne({ _id: category, user: req.user._id });
    if (!categoryDoc) {
      return res.status(404).json({
        success: false,
        message: "Selected category not found",
      });
    }

    const resolvedHomeCurrency = normalizeCurrencyCode(
      homeCurrency || req.user?.preferredCurrency,
      "INR"
    );
    const resolvedOriginalCurrency = normalizeCurrencyCode(
      originalCurrency,
      resolvedHomeCurrency
    );
    const rawEnteredAmount = Number(originalAmount ?? amount);

    if (!Number.isFinite(rawEnteredAmount) || rawEnteredAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    const { convertedAmount, rate } = convertBetweenCurrencies(
      rawEnteredAmount,
      resolvedOriginalCurrency,
      resolvedHomeCurrency
    );

    const transaction = await Transaction.create({
      user: req.user._id,
      title,
      amount: convertedAmount,
      originalAmount: Number(rawEnteredAmount.toFixed(2)),
      originalCurrency: resolvedOriginalCurrency,
      homeCurrency: resolvedHomeCurrency,
      exchangeRate: rate,
      type,
      category,
      date: date || new Date(),
      paymentMethod: paymentMethod || "UPI",
      notes: notes || "",
    });

    await transaction.populate("category", "name color icon type");

    return res.status(201).json({
      success: true,
      message: "Transaction created",
      data: { transaction },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateTransaction = async (req, res, next) => {
  try {
    const existing = await Transaction.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    const {
      title,
      amount,
      originalAmount,
      originalCurrency,
      homeCurrency,
      type,
      category,
      date,
      paymentMethod,
      notes,
    } = req.body;

    if (category) {
      const categoryDoc = await Category.findOne({ _id: category, user: req.user._id });
      if (!categoryDoc) {
        return res.status(404).json({
          success: false,
          message: "Selected category not found",
        });
      }
      existing.category = category;
    }

    const resolvedHomeCurrency = normalizeCurrencyCode(
      homeCurrency || existing.homeCurrency || req.user?.preferredCurrency,
      "INR"
    );
    const resolvedOriginalCurrency = normalizeCurrencyCode(
      originalCurrency || existing.originalCurrency,
      resolvedHomeCurrency
    );
    const rawEnteredAmount = Number(
      originalAmount ?? amount ?? existing.originalAmount ?? existing.amount
    );

    if (!Number.isFinite(rawEnteredAmount) || rawEnteredAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Amount must be greater than 0",
      });
    }

    const { convertedAmount, rate } = convertBetweenCurrencies(
      rawEnteredAmount,
      resolvedOriginalCurrency,
      resolvedHomeCurrency
    );

    if (title !== undefined) existing.title = title;
    if (type !== undefined) existing.type = type;
    if (date !== undefined) existing.date = date;
    if (paymentMethod !== undefined) existing.paymentMethod = paymentMethod;
    if (notes !== undefined) existing.notes = notes;

    existing.amount = convertedAmount;
    existing.originalAmount = Number(rawEnteredAmount.toFixed(2));
    existing.originalCurrency = resolvedOriginalCurrency;
    existing.homeCurrency = resolvedHomeCurrency;
    existing.exchangeRate = rate;

    await existing.save();
    await existing.populate("category", "name color icon type");

    return res.status(200).json({
      success: true,
      message: "Transaction updated",
      data: { transaction: existing },
    });
  } catch (err) {
    return next(err);
  }
};

export const deleteTransaction = async (req, res, next) => {
  try {
    const deleted = await Transaction.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Transaction deleted",
    });
  } catch (err) {
    return next(err);
  }
};