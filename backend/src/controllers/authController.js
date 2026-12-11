import crypto from "crypto";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { generateToken } from "../utils/jwt.js";
import { sendOtpEmail } from "../utils/sendOtpEmail.js";

const createSixDigitOtp = () => String(crypto.randomInt(100000, 999999));

const isStrongPassword = (pwd = "") =>
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(String(pwd));

const maskEmail = (email = "") => {
  const [local, domain] = String(email).split("@");
  if (!local || !domain) return "****";
  const visible = local.slice(0, 2);
  return `${visible}****@${domain}`;
};

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, currency } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const selectedCurrency = String(currency || "INR").trim().toUpperCase();

    if (!name || !normalizedEmail || !password) {
      return next(new AppError("Name, email, and password are required.", 400));
    }

    if (!isStrongPassword(password)) {
      return next(
        new AppError(
          "Password must be at least 8 characters and include uppercase, lowercase, number, and special character.",
          400
        )
      );
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing && existing.isVerified) {
      return next(new AppError("An account with this email already exists.", 400));
    }

    const otp = createSixDigitOtp();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    let user;
    if (existing && !existing.isVerified) {
      existing.name = name || existing.name;
      existing.password = password;
      existing.currency = selectedCurrency;
      existing.otpCode = otp;
      existing.otpExpires = otpExpires;
      user = await existing.save();
    } else {
      user = await User.create({
        name,
        email: normalizedEmail,
        password,
        currency: selectedCurrency,
        isVerified: false,
        otpCode: otp,
        otpExpires,
      });
    }

    await sendOtpEmail({ to: user.email, name: user.name, otp });

    res.status(201).json({
      success: true,
      requiresVerification: true,
      message: `Verification OTP sent to ${maskEmail(user.email)}`,
      data: {
        maskedEmail: maskEmail(user.email),
        currency: user.currency,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const verifyEmailOtp = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();

    if (!email || !otp) {
      return next(new AppError("Email and 6-digit OTP are required.", 400));
    }

    const user = await User.findOne({ email }).select("+otpCode +otpExpires");
    if (!user) {
      return next(new AppError("Account not found.", 404));
    }

    if (user.isVerified) {
      const token = generateToken(user._id);
      return res.status(200).json({
        success: true,
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          currency: user.currency,
        },
      });
    }

    if (!user.otpCode || user.otpCode !== otp || !user.otpExpires || user.otpExpires < new Date()) {
      return next(new AppError("Invalid or expired OTP. Please request a new code.", 400));
    }

    user.isVerified = true;
    user.otpCode = undefined;
    user.otpExpires = undefined;
    await user.save();

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: "Email verified successfully.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        currency: user.currency,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const resendEmailOtp = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return next(new AppError("Email is required.", 400));
    }

    const user = await User.findOne({ email });
    if (!user) {
      return next(new AppError("Account not found.", 404));
    }
    if (user.isVerified) {
      return next(new AppError("This email is already verified. Please log in.", 400));
    }

    const otp = createSixDigitOtp();
    user.otpCode = otp;
    user.otpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    await sendOtpEmail({ to: user.email, name: user.name, otp });

    res.status(200).json({
      success: true,
      message: `A new verification OTP was sent to ${maskEmail(user.email)}`,
      data: {
        maskedEmail: maskEmail(user.email),
      },
    });
  } catch (err) {
    next(err);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return next(new AppError("Please provide email and password.", 400));
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.matchPassword(password))) {
      return next(new AppError("Invalid email or password", 401));
    }

    if (user.isVerified === false) {
      return next(new AppError("Please verify your email OTP before logging in.", 403));
    }

    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        currency: user.currency,
      },
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id || req.user.id);
    if (!user) {
      return next(new AppError("User not found.", 404));
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id || req.user.id);
    if (!user) {
      return next(new AppError("User not found.", 404));
    }

    if (req.body.name !== undefined) {
      user.name = String(req.body.name).trim();
    }
    if (req.body.currency !== undefined) {
      user.currency = String(req.body.currency).trim().toUpperCase();
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        currency: user.currency,
      },
    });
  } catch (err) {
    next(err);
  }
};