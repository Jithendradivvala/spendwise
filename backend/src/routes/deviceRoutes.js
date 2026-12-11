import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  registerDevice,
  getSyncStatus,
  setDevicePauseState,
  disconnectDevice,
} from "../controllers/deviceController.js";

const router = express.Router();

router.use(protect);

router.post("/register", registerDevice);
router.get("/status", getSyncStatus);
router.patch("/:deviceId/pause", setDevicePauseState);
router.delete("/:deviceId", disconnectDevice);

export default router;