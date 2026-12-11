import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const dateFieldSchema = z.preprocess((val) => {
  if (val instanceof Date) return val;
  if (typeof val === "string" || typeof val === "number") {
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime()) ? val : parsed;
  }
  return val;
}, z.date({ invalid_type_error: "Please provide a valid date" }));

const createTransactionSchema = z.object({
  type: z.enum(["expense", "income"], {
    required_error: "Transaction type is required",
    invalid_type_error: "Transaction type must be either expense or income",
  }),
  amount: z
    .number({
      required_error: "Amount is required",
      invalid_type_error: "Amount must be a number",
    })
    .positive("Amount must be greater than 0"),
  title: z
    .string({ required_error: "Title is required" })
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(100, "Title cannot exceed 100 characters"),
  category: z
    .string({ required_error: "Category is required" })
    .trim()
    .regex(objectIdRegex, "Please provide a valid category ID"),
  date: dateFieldSchema.optional(),
  paymentMethod: z
    .enum(["Cash", "UPI", "Card", "Bank Transfer", "Other"], {
      invalid_type_error: "Invalid payment method",
    })
    .optional(),
  notes: z
    .string()
    .trim()
    .max(300, "Notes cannot exceed 300 characters")
    .optional(),
});

const updateTransactionSchema = z
  .object({
    type: z
      .enum(["expense", "income"], {
        invalid_type_error: "Transaction type must be either expense or income",
      })
      .optional(),
    amount: z
      .number({ invalid_type_error: "Amount must be a number" })
      .positive("Amount must be greater than 0")
      .optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters")
      .max(100, "Title cannot exceed 100 characters")
      .optional(),
    category: z
      .string()
      .trim()
      .regex(objectIdRegex, "Please provide a valid category ID")
      .optional(),
    date: dateFieldSchema.optional(),
    paymentMethod: z
      .enum(["Cash", "UPI", "Card", "Bank Transfer", "Other"], {
        invalid_type_error: "Invalid payment method",
      })
      .optional(),
    notes: z
      .string()
      .trim()
      .max(300, "Notes cannot exceed 300 characters")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Please provide at least one field to update",
  });

export { createTransactionSchema, updateTransactionSchema };