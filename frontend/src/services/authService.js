import api from "./api.js";

const registerUser = async (payload) => {
  const response = await api.post("/auth/register", payload);
  return response.data;
};

const loginUser = async (payload) => {
  const response = await api.post("/auth/login", payload);
  return response.data;
};

const getCurrentUser = async () => {
  const response = await api.get("/auth/me");
  return response.data;
};

const updateUserProfile = async (payload) => {
  const response = await api.put("/auth/me", payload);
  return response.data;
};

export { registerUser, loginUser, getCurrentUser, updateUserProfile };