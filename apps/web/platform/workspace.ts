import { createWorkspaceStore, registerWorkspaceStore } from "@philosykos/core/workspace";
import { toast } from "sonner";
import { api } from "./api";
import { webStorage } from "./storage";

export const useWorkspaceStore = createWorkspaceStore(api, {
  storage: webStorage,
  onError: (msg) => toast.error(msg),
});

registerWorkspaceStore(useWorkspaceStore);
