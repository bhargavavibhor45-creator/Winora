import { createContext, useContext, useEffect, useState } from "react";
import { api, setToken, getToken } from "../api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api
      .get("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const data = await api.post("/auth/login", { email, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(name, email, password) {
    const data = await api.post("/auth/register", { name, email, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  // Updates the current user's profile and syncs the cached user.
  async function updateProfile(fields) {
    const data = await api.put("/auth/profile", fields);
    setUser(data.user);
    return data.user;
  }

  // Refreshes the cached user from the server (e.g. after a role change).
  async function refreshUser() {
    const data = await api.get("/auth/me");
    setUser(data.user);
    return data.user;
  }

  const value = { user, loading, login, register, logout, updateProfile, refreshUser, setUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
