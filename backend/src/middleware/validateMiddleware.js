import AppError from "../utils/AppError.js";

const validate = (schema, source = "body") => {
  return (req, res, next) => {
    const targetData = req[source];
    const result = schema.safeParse(targetData);

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => {
        const fieldPath = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
        return `${fieldPath}${issue.message}`;
      });

      return next(new AppError(formattedErrors.join(". "), 400));
    }

    req[source] = result.data;
    return next();
  };
};

export default validate;