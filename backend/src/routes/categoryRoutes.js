import express from "express";
import {
  createCategory,
  getCategories,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";
import { protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validateMiddleware.js";
import {
  createCategorySchema,
  updateCategorySchema,
} from "../validators/categoryValidator.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(getCategories)
  .post(validate(createCategorySchema), createCategory);

router
  .route("/:id")
  .put(validate(updateCategorySchema), updateCategory)
  .delete(deleteCategory);

export default router;