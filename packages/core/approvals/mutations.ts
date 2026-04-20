import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { useWorkspaceId } from "../hooks";
import { approvalKeys } from "./queries";
import { artifactKeys } from "../artifacts/queries";
import { programKeys } from "../programs/queries";

export function useResolveApproval() {
  const qc = useQueryClient();
  const wsId = useWorkspaceId();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) =>
      action === "approve" ? api.approveApproval(id) : api.rejectApproval(id),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: approvalKeys.list(wsId) });
      qc.invalidateQueries({ queryKey: artifactKeys.list(wsId) });
      qc.invalidateQueries({ queryKey: programKeys.list(wsId) });
    },
  });
}
