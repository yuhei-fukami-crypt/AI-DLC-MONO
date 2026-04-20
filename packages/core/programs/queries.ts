import { queryOptions } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";

export const programKeys = {
  list: (wsId: string) => ["programs", wsId] as const,
  artifacts: (wsId: string, programId: string) => ["programs", wsId, programId, "artifacts"] as const,
};

export function programListOptions(wsId: string) {
  return queryOptions({
    queryKey: programKeys.list(wsId),
    queryFn: () => api.listPrograms(),
    enabled: !!wsId,
  });
}

export function programArtifactOptions(wsId: string, programId: string) {
  return queryOptions({
    queryKey: programKeys.artifacts(wsId, programId),
    queryFn: () => api.listProgramArtifacts(programId),
    enabled: !!wsId && !!programId,
  });
}

export function useProgramsWorkspaceId() {
  return useWorkspaceId();
}
