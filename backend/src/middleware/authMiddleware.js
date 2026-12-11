import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { verifyToken } from "../utils/jwt.js";

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(new AppError("Access denied. Please provide a valid Bearer token", 401));
    }

    const token = authHeader.split(" ")[1];
    if (!token) {
      return next(new AppError("Access denied. Token is missing", 401));
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError("The user belonging to this token no longer exists", 401));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export { protect };