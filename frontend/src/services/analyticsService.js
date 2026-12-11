import api from "./api.js";

export const getBudgetsSummary = async (month = "") => {
  const params = month ? { month } : {};
  const res = await api.get("/analytics/budgets", { params });
  return res.data;
};

export const getAnalyticsOverview = async ({ month = "", months = 6 } = {}) => {
  const params = { months };
  if (month) params.month = month;
  const res = await api.get("/analytics/overview", { params });
  return res.data;
};