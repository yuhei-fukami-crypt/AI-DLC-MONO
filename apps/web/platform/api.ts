import { ApiClient } from "@philosykos/core/api/client";
import { setApiInstance } from "@philosykos/core/api";
import { createLogger } from "@philosykos/core/logger";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "";

export const api = new ApiClient(API_BASE_URL, {
  logger: createLogger("api"),
  onUnauthorized: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("philosykos_token");
      localStorage.removeItem("philosykos_workspace_id");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
  },
});

// Register as the global singleton for @philosykos/core queries/mutations
setApiInstance(api);

// Hydrate from localStorage
if (typeof window !== "undefined") {
  const token = localStorage.getItem("philosykos_token");
  if (token) api.setToken(token);
  const wsId = localStorage.getItem("philosykos_workspace_id");
  if (wsId) api.setWorkspaceId(wsId);
}
