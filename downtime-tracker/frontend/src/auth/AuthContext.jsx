import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { AuthContext } from "./context";

export function AuthProvider({ children }) {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return (await api("/auth/me")).user;
      } catch (e) {
        if (e.status === 401) return null;
        throw e;
      }
    },
    retry: false,
    staleTime: Infinity,
  });

  const login = async (email, password) => {
    const res = await api("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    qc.setQueryData(["me"], res.user);
  };

  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // навіть якщо запит не вдався, виходимо локально
    }
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };

  return (
    <AuthContext.Provider
      value={{ user: data ?? null, isLoading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
