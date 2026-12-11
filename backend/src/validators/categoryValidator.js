import { z } from "zod";

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const createCategorySchema = z.object({
  name: z
    .string({ required_error: "Category name is required" })
    .trim()
    .min(2, "Category name must be at least 2 characters")
    .max(50, "Category name cannot exceed 50 characters"),
  type: z.enum(["expense", "income"], {
    required_error: "Category type is required",
    invalid_type_error: "Category type must be either expense or income",
  }),
  color: z
    .string()
    .trim()
    .regex(hexColorRegex, "Color must be a valid 6-digit hex code (e.g. #10b981)")
    .optional(),
  icon: z
    .string()
    .trim()
    .min(1, "Icon name cannot be empty")
    .max(40, "Icon name cannot exceed 40 characters")
    .optional(),
  monthlyBudget: z
    .number({ invalid_type_error: "Monthly budget must be a number" })
    .min(0, "Monthly budget cannot be negative")
    .optional(),
});

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(50, "Category name cannot exceed 50 characters")
      .optional(),
    type: z
      .enum(["expense", "income"], {
        invalid_type_error: "Category type must be either expense or income",
      })
      .optional(),
    color: z
      .string()
      .trim()
      .regex(hexColorRegex, "Color must be a valid 6-digit hex code (e.g. #10b981)")
      .optional(),
    icon: z
      .string()
      .trim()
      .min(1, "Icon name cannot be empty")
      .max(40, "Icon name cannot exceed 40 characters")
      .optional(),
    monthlyBudget: z
      .number({ invalid_type_error: "Monthly budget must be a number" })
      .min(0, "Monthly budget cannot be negative")
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Please provide at least one field to update",
  });

export { createCategorySchema, updateCategorySchema };