import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  submitTransactionDraft,
  getPendingDrafts,
  updatePendingDraft,
  confirmDraft,
  dismissDraft,
} from "../controllers/transactionDraftController.js";

const router = express.Router();

router.use(protect);

router.post("/", submitTransactionDraft);
router.get("/", getPendingDrafts);
router.patch("/:id", updatePendingDraft);
router.post("/:id/confirm", confirmDraft);
router.post("/:id/dismiss", dismissDraft);

export default router;