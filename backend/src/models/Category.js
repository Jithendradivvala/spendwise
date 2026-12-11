import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      index: true,
    },
    name: {
      type: String,
      required: [true, "Category name is required"],
      trim: true,
      minlength: [2, "Category name must be at least 2 characters"],
      maxlength: [50, "Category name cannot exceed 50 characters"],
    },
    type: {
      type: String,
      enum: {
        values: ["expense", "income"],
        message: "Category type must be either expense or income",
      },
      required: [true, "Category type is required"],
    },
    color: {
      type: String,
      trim: true,
      default: "#10b981",
      match: [/^#[0-9A-Fa-f]{6}$/, "Color must be a valid 6-digit hex code"],
    },
    icon: {
      type: String,
      trim: true,
      default: "Tag",
      maxlength: [40, "Icon name cannot exceed 40 characters"],
    },
    monthlyBudget: {
      type: Number,
      default: 0,
      min: [0, "Monthly budget cannot be negative"],
    },
  },
  {
    timestamps: true,
  }
);

categorySchema.index({ user: 1, name: 1, type: 1 }, { unique: true });

const Category = mongoose.model("Category", categorySchema);

export default Category;