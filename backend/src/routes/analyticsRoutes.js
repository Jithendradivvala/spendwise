import express from "express";
import {
  getBudgetsSummary,
  getAnalyticsOverview,
} from "../controllers/analyticsController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/budgets", getBudgetsSummary);
router.get("/overview", getAnalyticsOverview);

export default router;