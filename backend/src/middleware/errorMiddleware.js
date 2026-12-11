import AppError from "../utils/AppError.js";

const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || "field";
  const value = err.keyValue?.[field] ?? "";
  const message = `Duplicate value for ${field}: "${value}". Please use another value`;
  return new AppError(message, 409);
};

const handleValidationErrorDB = (err) => {
  const messages = Object.values(err.errors || {}).map((val) => val.message);
  const message = messages.length > 0 ? messages.join(". ") : "Invalid input data";
  return new AppError(message, 400);
};

const handleJWTError = () => {
  return new AppError("Invalid authentication token. Please log in again", 401);
};

const handleJWTExpiredError = () => {
  return new AppError("Your session has expired. Please log in again", 401);
};

const notFound = (req, res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

const errorHandler = (err, req, res, next) => {
  let error = {
    message: err.message || "Internal server error",
    statusCode: err.statusCode || 500,
    status: err.status || "error",
    isOperational: Boolean(err.isOperational),
    stack: err.stack,
  };

  if (err.name === "CastError") {
    error = handleCastErrorDB(err);
  } else if (err.code === 11000) {
    error = handleDuplicateFieldsDB(err);
  } else if (err.name === "ValidationError") {
    error = handleValidationErrorDB(err);
  } else if (err.name === "JsonWebTokenError") {
    error = handleJWTError();
  } else if (err.name === "TokenExpiredError") {
    error = handleJWTExpiredError();
  }

  const statusCode = error.statusCode || 500;
  const responsePayload = {
    success: false,
    status: error.status || (statusCode >= 400 && statusCode < 500 ? "fail" : "error"),
    message: error.message || "Internal server error",
  };

  if (process.env.NODE_ENV === "development") {
    responsePayload.stack = error.stack;
  }

  res.status(statusCode).json(responsePayload);
};

export { notFound, errorHandler };