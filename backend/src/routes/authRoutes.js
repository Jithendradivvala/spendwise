import express from "express";
import {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  verifyEmailOtp,
  resendEmailOtp,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import validate from "../middleware/validateMiddleware.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
} from "../validators/authValidator.js";

const router = express.Router();

router.post("/register", validate(registerSchema), registerUser);
router.post("/login", validate(loginSchema), loginUser);
router.get("/me", protect, getMe);
router.put("/me", protect, validate(updateProfileSchema), updateProfile);
router.post("/verify-otp", verifyEmailOtp);
router.post("/resend-otp", resendEmailOtp);

export default router;