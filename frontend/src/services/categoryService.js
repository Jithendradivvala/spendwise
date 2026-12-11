import api from "./api.js";

export const getCategories = async (type = "") => {
  const params = type ? { type } : {};
  const res = await api.get("/categories", { params });
  return res.data;
};

export const createCategory = async (payload) => {
  const res = await api.post("/categories", payload);
  return res.data;
};

export const updateCategory = async (id, payload) => {
  const res = await api.put(`/categories/${id}`, payload);
  return res.data;
};

export const deleteCategory = async (id) => {
  const res = await api.delete(`/categories/${id}`);
  return res.data;
};