import express from "express";
import {
  createTransaction,
  getTransactions,
  updateTransaction,
  deleteTransaction,
} from "../controllers/transactionController.js";
import { protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validateMiddleware.js";
import {
  createTransactionSchema,
  updateTransactionSchema,
} from "../validators/transactionValidator.js";

const router = express.Router();

router.use(protect);

router
  .route("/")
  .get(getTransactions)
  .post(validate(createTransactionSchema), createTransaction);

router
  .route("/:id")
  .put(validate(updateTransactionSchema), updateTransaction)
  .delete(deleteTransaction);

export default router;