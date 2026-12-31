import axios from "axios";

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? "https://vrp-8ton.onrender.com" : "")
).replace(/\/$/, "");
const TOKEN_STORAGE_KEY = "vrp_admin_token";

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

export function getStoredAdminToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredAdminToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearStoredAdminToken() {
  setStoredAdminToken("");
}

api.interceptors.request.use((config) => {
  const token = getStoredAdminToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function loginAdmin(username, password) {
  const { data } = await api.post("/api/admin/login", { username, password });
  if (data?.token) {
    setStoredAdminToken(data.token);
  }
  return data;
}

export async function getAdminSession() {
  const { data } = await api.get("/api/admin/me");
  return data;
}

export async function createEnquiry(payload) {
  const { data } = await api.post("/api/enquiries", payload);
  return data;
}

export async function fetchEnquiries({ status = "all", search = "" } = {}) {
  const params = {};
  if (status && status !== "all") params.status = status;
  if (search && search.trim()) params.search = search.trim();
  const { data } = await api.get("/api/enquiries", { params });
  return data;
}

export async function updateEnquiryStatus(id, status) {
  const { data } = await api.patch(`/api/enquiries/${id}/status`, { status });
  return data;
}

export async function deleteEnquiry(id) {
  const { data } = await api.delete(`/api/enquiries/${id}`);
  return data;
}

export async function checkServerHealth() {
  const { data } = await api.get("/api/health");
  return data;
}
