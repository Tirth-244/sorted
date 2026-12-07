import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authService } from "../services/authService";
import {
  getStoredToken,
  registerUnauthorizedHandler,
  setStoredToken,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const token = getStoredToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const profile = await authService.getMe();
        if (active) setUser(profile);
      } catch {
        clearSession();
      } finally {
        if (active) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const data = await authService.login({ email, password });
    setStoredToken(data.access_token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async ({ email, fullName, password }) => {
      await authService.register({ email, fullName, password });
      return login({ email, password });
    },
    [login]
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await authService.logout();
      }
    } catch {
      // Clear local token even if server session already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
