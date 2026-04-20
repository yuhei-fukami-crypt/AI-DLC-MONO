import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";

export const approvalKeys = {
  list: (wsId: string) => ["approvals", wsId] as const,
};

export function approvalListOptions(wsId: string) {
  return queryOptions({
    queryKey: approvalKeys.list(wsId),
    queryFn: () => api.listApprovals(),
    enabled: !!wsId,
  });
}

export function useApprovalsWorkspaceId() {
  return useWorkspaceId();
}
