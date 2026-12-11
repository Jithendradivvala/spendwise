import mongoose from "mongoose";

const merchantMappingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    keyword: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 100,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
  },
  { timestamps: true }
);

merchantMappingSchema.index({ user: 1, keyword: 1 }, { unique: true });

const MerchantMapping = mongoose.model("MerchantMapping", merchantMappingSchema);
export default MerchantMapping;