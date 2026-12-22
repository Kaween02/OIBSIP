import axios from "axios";

export const TOKEN_STORAGE_KEY = "sc_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  timeout: 15000,
});

function readToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function isLoginRequest(url = "") {
  return /\/auth\/login\/?(\?.*)?$/.test(url) || /\/admin\/auth\/login\/?(\?.*)?$/.test(url);
}

// Attach the saved customer or admin token to every request.
api.interceptors.request.use((config) => {
  const token = readToken();

  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Tell AuthContext when a saved token is no longer accepted.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const config = error?.config || {};
    const headers = config.headers || {};
    const authorization = headers.Authorization || headers.authorization || "";
    const sentToken = Boolean(String(authorization).trim());
    const url = String(config.url || "");

    if (
      status === 401 &&
      sentToken &&
      !isLoginRequest(url) &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new CustomEvent("sc:auth-expired"));
    }

    return Promise.reject(error);
  }
);

export default api;
