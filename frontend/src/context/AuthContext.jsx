import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { TOKEN_STORAGE_KEY } from "../services/api.js";
import {
  getCurrentUser,
  loginUser as loginApi,
  registerUser as registerApi,
  updateUserProfile as updateProfileApi,
} from "../services/authService.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    if (typeof window === "undefined") return null;
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  });
  const [isLoading, setIsLoading] = useState(true);

  const saveSession = useCallback((nextUser, nextToken) => {
    const normalizedUser = nextUser?.user || nextUser || null;
    setUser(normalizedUser);
    setToken(nextToken || null);
    if (typeof window !== "undefined") {
      if (nextToken) {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      const savedToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
      if (!savedToken) {
        if (isMounted) {
          setUser(null);
          setToken(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const res = await getCurrentUser();
        const currentUser = res?.user || res?.data?.user || null;
        if (isMounted) {
          setUser(currentUser);
          setToken(currentUser ? savedToken : null);
          if (!currentUser) {
            window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
      } catch {
        if (isMounted) {
          setUser(null);
          setToken(null);
          window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const register = useCallback(
    async (payload) => {
      const res = await registerApi(payload);
      const nextUser = res?.user || res?.data?.user || null;
      const nextToken = res?.token || res?.data?.token || null;
      saveSession(nextUser, nextToken);
      return res;
    },
    [saveSession]
  );

  const login = useCallback(
    async (payload) => {
      const res = await loginApi(payload);
      const nextUser = res?.user || res?.data?.user || null;
      const nextToken = res?.token || res?.data?.token || null;
      saveSession(nextUser, nextToken);
      return res;
    },
    [saveSession]
  );

  const updateProfile = useCallback(async (payload) => {
    const res = await updateProfileApi(payload);
    const updatedUser = res?.user || res?.data?.user;
    if (updatedUser) {
      setUser(updatedUser);
    }
    return res;
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isLoading,
    saveSession,
    register,
    login,
    logout,
    updateProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};