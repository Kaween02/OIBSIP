import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import api, { TOKEN_STORAGE_KEY } from "../services/api.js";

const AuthContext = createContext(null);

function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage can be blocked in private mode. The session still works in memory.
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(readStoredToken()));
  const expiredToastShownRef = useRef(false);

  const clearSession = useCallback(() => {
    persistToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const setSession = useCallback((newToken, newUser) => {
    if (!newToken) {
      persistToken(null);
      setToken(null);
      setUser(null);
      return;
    }

    persistToken(newToken);
    setToken(newToken);
    setUser(newUser || null);
    expiredToastShownRef.current = false;
  }, []);

  // Restore the saved session when the app loads.
  useEffect(() => {
    const storedToken = readStoredToken();

    if (!storedToken) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);

    api
      .get("/auth/me")
      .then(({ data }) => {
        if (!cancelled) {
          setUser(data?.user || null);
        }
      })
      .catch((error) => {
        const status = error?.response?.status;
        if (!cancelled && (status === 401 || status === 403)) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Clear stale credentials when the API answers 401 for a saved token.
  useEffect(() => {
    const handleAuthExpired = () => {
      clearSession();

      if (!expiredToastShownRef.current) {
        expiredToastShownRef.current = true;
        toast.error("Session expired. Please sign in again.");
      }
    };

    window.addEventListener("sc:auth-expired", handleAuthExpired);
    return () => window.removeEventListener("sc:auth-expired", handleAuthExpired);
  }, [clearSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const { data } = await api.post("/auth/login", { email, password });
      setSession(data?.token, data?.user);
      return data;
    },
    [setSession]
  );

  const adminLogin = useCallback(
    async ({ email, password }) => {
      const { data } = await api.post("/admin/auth/login", { email, password });
      setSession(data?.token, data?.user);
      return data;
    },
    [setSession]
  );

  const logout = useCallback(() => {
    clearSession();
    expiredToastShownRef.current = false;
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      setUser(data?.user || null);
      return data?.user || null;
    } catch (error) {
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        clearSession();
      }
      return null;
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === "admin",
      setSession,
      login,
      adminLogin,
      logout,
      refreshUser,
    }),
    [
      user,
      token,
      loading,
      setSession,
      login,
      adminLogin,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }

  return context;
}
