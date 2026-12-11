import mongoose from "mongoose";
import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";
import AppError from "../utils/AppError.js";

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const createCategory = async (req, res, next) => {
  try {
    const { name, type, color, icon, monthlyBudget } = req.body;

    const existing = await Category.findOne({
      user: req.user._id,
      name,
      type,
    });

    if (existing) {
      return next(
        new AppError(`A ${type} category named "${name}" already exists`, 409)
      );
    }

    const category = await Category.create({
      user: req.user._id,
      name,
      type,
      color,
      icon,
      monthlyBudget,
    });

    res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

const getCategories = async (req, res, next) => {
  try {
    const filter = { user: req.user._id };

    if (req.query.type) {
      if (!["expense", "income"].includes(req.query.type)) {
        return next(new AppError("Type filter must be either expense or income", 400));
      }
      filter.type = req.query.type;
    }

    const categories = await Category.find(filter).sort({ name: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      message: "Categories retrieved successfully",
      count: categories.length,
      data: { categories },
    });
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return next(new AppError("Invalid category ID", 400));
    }

    const category = await Category.findOne({ _id: id, user: req.user._id });
    if (!category) {
      return next(new AppError("Category not found", 404));
    }

    const nextName = req.body.name ?? category.name;
    const nextType = req.body.type ?? category.type;

    const duplicate = await Category.findOne({
      _id: { $ne: category._id },
      user: req.user._id,
      name: nextName,
      type: nextType,
    });

    if (duplicate) {
      return next(
        new AppError(`A ${nextType} category named "${nextName}" already exists`, 409)
      );
    }

    if (req.body.name !== undefined) category.name = req.body.name;
    if (req.body.type !== undefined) category.type = req.body.type;
    if (req.body.color !== undefined) category.color = req.body.color;
    if (req.body.icon !== undefined) category.icon = req.body.icon;
    if (req.body.monthlyBudget !== undefined) category.monthlyBudget = req.body.monthlyBudget;

    await category.save();

    res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: { category },
    });
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return next(new AppError("Invalid category ID", 400));
    }

    const category = await Category.findOne({ _id: id, user: req.user._id });
    if (!category) {
      return next(new AppError("Category not found", 404));
    }

    const linkedTransactionCount = await Transaction.countDocuments({
      user: req.user._id,
      category: category._id,
    });

    if (linkedTransactionCount > 0) {
      return next(
        new AppError(
          `Cannot delete category because ${linkedTransactionCount} transaction(s) reference it`,
          400
        )
      );
    }

    await category.deleteOne();

    res.status(200).json({
      success: true,
      message: "Category deleted successfully",
      data: { id: category._id },
    });
  } catch (error) {
    next(error);
  }
};

export { createCategory, getCategories, updateCategory, deleteCategory };