import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";
import { flowKeys } from "./queries";

export function useCreateFlow() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: api.createFlow.bind(api),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: flowKeys.list(wsId) });
    },
  });
}

export function useUpdateFlow() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { name: string; description: string; stages: string[] } }) => api.updateFlow(id, data),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: flowKeys.list(wsId) });
    },
  });
}

export function usePublishFlow() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();
  return useMutation({
    mutationFn: ({ id, makeDefault }: { id: string; makeDefault?: boolean }) => api.publishFlow(id, { make_default: makeDefault }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: flowKeys.list(wsId) });
    },
  });
}
