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
      qc.invalidateQueries({ queryKey: ["analytics"] });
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
      qc.invalidateQueries({ queryKey: ["analytics"] });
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

export const useAnalytics = (params) =>
  useQuery({
    queryKey: ["analytics", params],
    queryFn: () => api(`/analytics?${toQuery(params)}`),
    placeholderData: keepPreviousData,
  });

export const useCatalog = () =>
  useQuery({ queryKey: ["catalog"], queryFn: () => api("/catalog") });

export function useCatalogMutations(type) {
  const qc = useQueryClient();
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["catalog"] });
    qc.invalidateQueries({ queryKey: ["reference"] }); // списки у формах
  };

  const create = useMutation({
    mutationFn: (body) => api(`/catalog/${type}`, { method: "POST", body }),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, ...body }) =>
      api(`/catalog/${type}/${id}`, { method: "PATCH", body }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id) => api(`/catalog/${type}/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
  return { create, update, remove };
}

export function useDeleteDowntime() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => api(`/downtimes/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["downtimes"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
    },
  });
}
