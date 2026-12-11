import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Plus, Trash2, Tag, Loader2 } from "lucide-react";
import { toast } from "react-toastify";
import { createCategory, deleteCategory } from "../services/categoryService.js";

const categorySchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50),
  type: z.enum(["expense", "income"]),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Must be a valid hex color"),
  monthlyBudget: z.coerce.number().min(0, "Budget cannot be negative"),
});

const CategoryModal = ({ isOpen, onClose, categories, onRefresh }) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: "",
      type: "expense",
      color: "#10b981",
      monthlyBudget: 0,
    },
  });

  if (!isOpen) return null;

  const onSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      await createCategory(data);
      toast.success("Category added!");
      reset();
      onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || err.message || "Failed to create category");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setDeletingId(id);
      await deleteCategory(id);
      toast.success("Category deleted");
      onRefresh();
    } catch (err) {
      toast.error(err?.response?.data?.message || err.message || "Failed to delete category");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Manage Categories</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Add Category Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 bg-slate-50 dark:bg-slate-950/50 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Create New Category
            </h4>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <input
                  type="text"
                  placeholder="Category Name"
                  {...register("name")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
                {errors.name && <p className="mt-1 text-[11px] text-rose-500">{errors.name.message}</p>}
              </div>

              <div>
                <select
                  {...register("type")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    {...register("color")}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200 bg-white p-0.5 dark:border-slate-800"
                  />
                  <input
                    type="text"
                    {...register("color")}
                    placeholder="#10b981"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                {errors.color && <p className="mt-1 text-[11px] text-rose-500">{errors.color.message}</p>}
              </div>

              <div>
                <input
                  type="number"
                  placeholder="Monthly Budget ($)"
                  {...register("monthlyBudget")}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Add Category</span>
            </button>
          </form>

          {/* List existing categories */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Existing Categories ({categories.length})
            </h4>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              {categories.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">No categories created yet.</p>
              ) : (
                categories.map((cat) => (
                  <div key={cat._id} className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: cat.color || "#10b981" }}
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">{cat.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {cat.type} • ${cat.monthlyBudget || 0}/mo
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat._id)}
                      disabled={deletingId === cat._id}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400"
                    >
                      {deletingId === cat._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryModal;