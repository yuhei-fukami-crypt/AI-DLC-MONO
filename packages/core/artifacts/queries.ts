import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";

export const artifactKeys = {
  list: (wsId: string) => ["artifacts", wsId] as const,
  detail: (wsId: string, artifactId: string) => ["artifacts", wsId, artifactId] as const,
};

export function artifactListOptions(wsId: string) {
  return queryOptions({
    queryKey: artifactKeys.list(wsId),
    queryFn: () => api.listArtifacts(),
    enabled: !!wsId,
  });
}

export function useArtifactsWorkspaceId() {
  return useWorkspaceId();
}

export function artifactDetailOptions(wsId: string, artifactId: string) {
  return queryOptions({
    queryKey: artifactKeys.detail(wsId, artifactId),
    queryFn: () => api.getArtifact(artifactId),
    enabled: !!wsId && !!artifactId,
  });
}
