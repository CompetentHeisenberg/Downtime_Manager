import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import { AuthContext } from "./context";

export function AuthProvider({ children }) {
  const qc = useQueryClient();

  const session = useQuery({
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
    staleTime: 30000,
    refetchInterval: 60000,
  });

  const login = async (email, password) => {
    const res = await api("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    await qc.cancelQueries({ queryKey: ["me"] });
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    qc.setQueryData(["me"], res.user);
  };

  const logout = async () => {
    await api("/auth/logout", { method: "POST" });
    await qc.cancelQueries({ queryKey: ["me"] });
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };

  return (
    <AuthContext.Provider
      value={{
        user: session.data ?? null,
        isLoading: session.isLoading,
        session,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
