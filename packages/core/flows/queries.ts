import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";

export const flowKeys = {
  list: (wsId: string) => ["flows", wsId] as const,
};

export function flowListOptions(wsId: string) {
  return queryOptions({
    queryKey: flowKeys.list(wsId),
    queryFn: () => api.listFlows(),
    enabled: !!wsId,
  });
}

export function useFlowsWorkspaceId() {
  return useWorkspaceId();
}
