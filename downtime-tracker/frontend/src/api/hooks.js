import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";
import { api } from "./client";

const toQuery = (obj) => {
  const sp = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== "" && v != null) sp.set(k, v);
  });
  return sp.toString();
};

export const useReference = () =>
  useQuery({
    queryKey: ["reference"],
    queryFn: () => api("/reference"),
    staleTime: 5 * 60 * 1000,
  });

export const useDowntimes = (params) =>
  useQuery({
    queryKey: ["downtimes", params],
    queryFn: () => api(`/downtimes?${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });

export const useStats = (params) =>
  useQuery({
    queryKey: ["stats", params],
    queryFn: () => api(`/stats?${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });

export function useCreateDowntime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api("/downtimes", { method: "POST", body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["downtimes"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}

export function useEndDowntime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, comment }) =>
      api(`/downtimes/${id}/end`, { method: "PATCH", body: { comment } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["downtimes"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}

export const useUsers = () =>
  useQuery({ queryKey: ["users"], queryFn: () => api("/users") });

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => api("/users", { method: "POST", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/users/${id}`, { method: "PATCH", body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}
