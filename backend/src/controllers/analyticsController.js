import mongoose from "mongoose";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import AppError from "../utils/AppError.js";

const monthParamRegex = /^\d{4}-(0[1-9]|1[0-2])$/;

const getMonthRange = (monthStr) => {
  const target = monthStr || new Date().toISOString().slice(0, 7);
  if (!monthParamRegex.test(target)) {
    return null;
  }

  const [yearStr, monthPart] = target.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthPart) - 1;

  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));

  return { month: target, start, end };
};

const getBudgetsSummary = async (req, res, next) => {
  try {
    const range = getMonthRange(req.query.month);
    if (!range) {
      return next(new AppError("Month parameter must be in YYYY-MM format", 400));
    }

    const userId = new mongoose.Types.ObjectId(req.user._id);

    const [expenseCategories, spendAgg] = await Promise.all([
      Category.find({ user: req.user._id, type: "expense" }).sort({ name: 1 }),
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: "expense",
            date: { $gte: range.start, $lte: range.end },
          },
        },
        {
          $group: {
            _id: "$category",
            spent: { $sum: "$amount" },
            transactionCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const spendMap = new Map(
      spendAgg.map((item) => [item._id.toString(), { spent: item.spent, count: item.transactionCount }])
    );

    const budgets = expenseCategories.map((cat) => {
      const entry = spendMap.get(cat._id.toString()) || { spent: 0, count: 0 };
      const monthlyBudget = Number(cat.monthlyBudget || 0);
      const spent = Number(entry.spent || 0);
      const remaining = monthlyBudget - spent;
      const utilizationPct =
        monthlyBudget > 0 ? Number(((spent / monthlyBudget) * 100).toFixed(1)) : 0;

      let status = "unbudgeted";
      if (monthlyBudget > 0) {
        if (spent > monthlyBudget) status = "exceeded";
        else if (utilizationPct >= 75) status = "warning";
        else status = "healthy";
      }

      return {
        _id: cat._id,
        name: cat.name,
        type: cat.type,
        color: cat.color || "#10b981",
        icon: cat.icon || "Tag",
        monthlyBudget,
        spent,
        remaining,
        utilizationPct,
        transactionCount: entry.count,
        status,
      };
    });

    const totalBudget = budgets.reduce((sum, item) => sum + item.monthlyBudget, 0);
    const totalSpent = budgets.reduce((sum, item) => sum + item.spent, 0);
    const totalRemaining = totalBudget - totalSpent;
    const overallUtilizationPct =
      totalBudget > 0 ? Number(((totalSpent / totalBudget) * 100).toFixed(1)) : 0;

    res.status(200).json({
      success: true,
      message: "Budgets summary retrieved successfully",
      data: {
        month: range.month,
        summary: {
          totalBudget,
          totalSpent,
          totalRemaining,
          overallUtilizationPct,
        },
        budgets,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAnalyticsOverview = async (req, res, next) => {
  try {
    const range = getMonthRange(req.query.month);
    if (!range) {
      return next(new AppError("Month parameter must be in YYYY-MM format", 400));
    }

    const monthsCount = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 12);
    const userId = new mongoose.Types.ObjectId(req.user._id);

    const [anchorYearStr, anchorMonthStr] = range.month.split("-");
    const anchorYear = Number(anchorYearStr);
    const anchorMonthIdx = Number(anchorMonthStr) - 1;

    const windowStart = new Date(
      Date.UTC(anchorYear, anchorMonthIdx - (monthsCount - 1), 1, 0, 0, 0, 0)
    );
    const windowEnd = range.end;

    const [monthlyAgg, categoryAgg, paymentAgg] = await Promise.all([
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: windowStart, $lte: windowEnd },
          },
        },
        {
          $group: {
            _id: {
              year: { $year: "$date" },
              month: { $month: "$date" },
              type: "$type",
            },
            total: { $sum: "$amount" },
          },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            type: "expense",
            date: { $gte: range.start, $lte: range.end },
          },
        },
        {
          $group: {
            _id: "$category",
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: "categories",
            localField: "_id",
            foreignField: "_id",
            as: "categoryDoc",
          },
        },
        {
          $unwind: {
            path: "$categoryDoc",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $sort: { total: -1 },
        },
      ]),
      Transaction.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: range.start, $lte: range.end },
          },
        },
        {
          $group: {
            _id: "$paymentMethod",
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
        {
          $sort: { total: -1 },
        },
      ]),
    ]);

    const monthBuckets = [];
    const bucketIndexMap = new Map();

    for (let i = monthsCount - 1; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(anchorYear, anchorMonthIdx - i, 1));
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth() + 1;
      const key = `${y}-${String(m).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
      const record = {
        month: key,
        label,
        income: 0,
        expenses: 0,
        net: 0,
      };
      bucketIndexMap.set(`${y}-${m}`, record);
      monthBuckets.push(record);
    }

    for (const row of monthlyAgg) {
      const bucket = bucketIndexMap.get(`${row._id.year}-${row._id.month}`);
      if (!bucket) continue;
      if (row._id.type === "income") {
        bucket.income += row.total;
      } else if (row._id.type === "expense") {
        bucket.expenses += row.total;
      }
      bucket.net = bucket.income - bucket.expenses;
    }

    const totalExpenseForMonth = categoryAgg.reduce((sum, item) => sum + item.total, 0);
    const categoryBreakdown = categoryAgg.map((item) => ({
      categoryId: item._id,
      name: item.categoryDoc?.name || "Uncategorized",
      color: item.categoryDoc?.color || "#10b981",
      total: item.total,
      count: item.count,
      sharePct:
        totalExpenseForMonth > 0
          ? Number(((item.total / totalExpenseForMonth) * 100).toFixed(1))
          : 0,
    }));

    const paymentBreakdown = paymentAgg.map((item) => ({
      method: item._id || "Other",
      total: item.total,
      count: item.count,
    }));

    const selectedMonthBucket = monthBuckets.find((b) => b.month === range.month) || {
      income: 0,
      expenses: 0,
      net: 0,
    };

    res.status(200).json({
      success: true,
      message: "Analytics overview retrieved successfully",
      data: {
        month: range.month,
        monthsCount,
        monthTotals: {
          income: selectedMonthBucket.income,
          expenses: selectedMonthBucket.expenses,
          net: selectedMonthBucket.net,
        },
        monthlySeries: monthBuckets,
        categoryBreakdown,
        paymentBreakdown,
      },
    });
  } catch (error) {
    next(error);
  }
};

export { getBudgetsSummary, getAnalyticsOverview };