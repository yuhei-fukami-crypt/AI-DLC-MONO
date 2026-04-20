import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";

export const memberActivityKeys = {
  detail: (wsId: string, memberId: string) => ["members", wsId, memberId, "activity"] as const,
};

export function memberActivityOptions(wsId: string, memberId: string) {
  return queryOptions({
    queryKey: memberActivityKeys.detail(wsId, memberId),
    queryFn: () => api.listMemberActivity(memberId),
    enabled: !!wsId && !!memberId,
  });
}

export function useMembersWorkspaceId() {
  return useWorkspaceId();
}
