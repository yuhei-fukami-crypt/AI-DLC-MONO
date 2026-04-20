"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/platform/auth";
import { useWorkspaceStore } from "@/platform/workspace";
import { api } from "@/platform/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@philosykos/ui/components/ui/card";
import { Loader2 } from "lucide-react";

type LoginState = {
  next?: string;
  cliCallback?: string;
  cliState?: string;
  autoDaemon?: boolean;
};

function validateCliCallback(cliCallback: string): boolean {
  try {
    const cbUrl = new URL(cliCallback);
    if (cbUrl.protocol !== "http:") return false;
    if (cbUrl.hostname !== "localhost" && cbUrl.hostname !== "127.0.0.1") {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function redirectToCliCallback(
  cliCallback: string,
  token: string,
  cliState: string,
) {
  const separator = cliCallback.includes("?") ? "&" : "?";
  window.location.href = `${cliCallback}${separator}token=${encodeURIComponent(token)}&state=${encodeURIComponent(cliState)}`;
}

function parseLoginState(rawState: string | null): LoginState {
  if (!rawState) return {};
  try {
    return JSON.parse(atob(rawState)) as LoginState;
  } catch {
    return {};
  }
}

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const hydrateWorkspace = useWorkspaceStore((s) => s.hydrateWorkspace);
  const [error, setError] = useState("");

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam) {
      setError(errorParam === "access_denied" ? "Access denied" : errorParam);
      return;
    }

    const code = searchParams.get("code");
    if (!code) {
      setError("Missing authorization code");
      return;
    }

    const loginState = parseLoginState(searchParams.get("state"));
    const redirectUri = `${window.location.origin}/auth/callback`;

    loginWithGoogle(code, redirectUri)
      .then(async () => {
        const wsList = await api.listWorkspaces();
        const lastWsId = localStorage.getItem("philosykos_workspace_id");
        await hydrateWorkspace(wsList, lastWsId);

        if (
          loginState.cliCallback &&
          validateCliCallback(loginState.cliCallback)
        ) {
          const token = localStorage.getItem("philosykos_token");
          if (!token) {
            setError("Missing session token after login");
            return;
          }
          redirectToCliCallback(
            loginState.cliCallback,
            token,
            loginState.cliState || "",
          );
          return;
        }

        router.push(loginState.next || "/issues");
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Login failed");
      });
  }, [searchParams, loginWithGoogle, hydrateWorkspace, router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Login Failed</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <a
              href="/login"
              className="text-primary underline-offset-4 hover:underline"
            >
              Back to login
            </a>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Signing in...</CardTitle>
          <CardDescription>
            Please wait while we complete your login
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={null}>
      <CallbackContent />
    </Suspense>
  );
}
