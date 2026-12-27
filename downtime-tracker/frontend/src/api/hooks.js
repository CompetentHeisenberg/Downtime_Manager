import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

function toQuery(params) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== "" && value != null) query.set(key, value);
  }
  return query.toString();
}

function useReport(name, params, { enabled = true } = {}) {
  return useQuery({
    queryKey: [name, params],
    queryFn: () => api(`/${name}?${toQuery(params)}`),
    enabled,
    refetchInterval: params.archive ? false : 30000,
  });
}

export const useDashboard = (params) => useReport("dashboard", params);
export const useDowntimes = (params, options) =>
  useReport("downtimes", params, options);
export const useStats = (params, options) =>
  useReport("stats", params, options);
export const useAnalytics = (params, options) =>
  useReport("analytics", params, options);

export const useReference = () =>
  useQuery({
    queryKey: ["reference"],
    queryFn: () => api("/reference"),
    refetchInterval: 60000,
  });
export const useUsers = () =>
  useQuery({
    queryKey: ["users"],
    queryFn: () => api("/users"),
    refetchInterval: 60000,
  });
export const useCatalog = () =>
  useQuery({
    queryKey: ["catalog"],
    queryFn: () => api("/catalog"),
    refetchInterval: 60000,
  });

const reports = ["downtimes", "stats", "analytics", "dashboard"];
function useChange(mutationFn, keys = reports) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of keys) client.invalidateQueries({ queryKey: [key] });
    },
  });
}

export const useCreateDowntime = () =>
  useChange((body) => api("/downtimes", { method: "POST", body }));

export const useRepair = () =>
  useChange(({ id, accept }) =>
    api(`/downtimes/${id}/repair${accept ? "/accept" : ""}`, {
      method: accept ? "PATCH" : "POST",
    }),
  );

export const useEndDowntime = () =>
  useChange(({ id, comment, repairSeconds }) =>
    api(`/downtimes/${id}/end`, {
      method: "PATCH",
      body: { comment, repairSeconds },
    }),
  );

export const useDeleteDowntime = () =>
  useChange((id) => api(`/downtimes/${id}`, { method: "DELETE" }));

export const useRestoreDowntime = () =>
  useChange((id) => api(`/downtimes/${id}/restore`, { method: "PATCH" }));

export const useCreateUser = () =>
  useChange((body) => api("/users", { method: "POST", body }), ["users"]);

export const useUpdateUser = () =>
  useChange(
    ({ id, ...body }) => api(`/users/${id}`, { method: "PATCH", body }),
    ["users", "me"],
  );

export function useCatalogMutations(type) {
  const keys = ["catalog", "reference", "users", ...reports];
  const path = `/catalog/${type}`;
  const create = useChange((body) => api(path, { method: "POST", body }), keys);
  const update = useChange(
    ({ id, ...body }) => api(`${path}/${id}`, { method: "PATCH", body }),
    keys,
  );
  const remove = useChange(
    (id) => api(`${path}/${id}`, { method: "DELETE" }),
    keys,
  );
  return { create, update, remove };
}
