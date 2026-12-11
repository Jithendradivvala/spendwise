import api from "./api.js";

export const getPendingDrafts = async (status = "pending_review") => {
  const res = await api.get("/transaction-drafts", { params: { status } });
  return res.data;
};

export const updatePendingDraft = async (id, payload) => {
  const res = await api.patch(`/transaction-drafts/${id}`, payload);
  return res.data;
};

export const confirmPendingDraft = async (id, payload = {}) => {
  const res = await api.post(`/transaction-drafts/${id}/confirm`, payload);
  return res.data;
};

export const dismissPendingDraft = async (id) => {
  const res = await api.post(`/transaction-drafts/${id}/dismiss`);
  return res.data;
};

export const getDeviceSyncStatus = async () => {
  const res = await api.get("/devices/status");
  return res.data;
};