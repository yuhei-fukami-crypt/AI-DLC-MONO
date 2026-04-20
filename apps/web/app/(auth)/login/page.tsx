"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/platform/auth";
import { setLoggedInCookie } from "@/features/auth/auth-cookie";
import { useWorkspaceStore } from "@/platform/workspace";
import { api } from "@/platform/api";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@philosykos/ui/components/ui/card";
import { Button } from "@philosykos/ui/components/ui/button";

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

function encodeLoginState(state: LoginState): string {
  return btoa(JSON.stringify(state));
}

function buildGoogleAuthUrl(state: LoginState, clientId: string) {
  const redirectUri = `${window.location.origin}/auth/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state: encodeLoginState(state),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const hydrateWorkspace = useWorkspaceStore((s) => s.hydrateWorkspace);
  const isAutoDaemon = searchParams.get("auto_daemon") === "1";
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const localBootstrapStarted = useRef(false);

  const cliCallback = searchParams.get("cli_callback");
  const cliState = searchParams.get("cli_state") || "";
  const nextPath = searchParams.get("next") || "/issues";
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const isLocalPersonalMode =
    process.env.NEXT_PUBLIC_LOCAL_PERSONAL_MODE === "1" ||
    (!googleClientId &&
      (process.env.NEXT_PUBLIC_API_URL?.includes("localhost") ?? false));

  const encodedState = useMemo(() => {
    const state: LoginState = { next: nextPath };
    if (cliCallback && validateCliCallback(cliCallback)) {
      state.cliCallback = cliCallback;
      state.cliState = cliState;
      if (isAutoDaemon) state.autoDaemon = true;
    }
    return state;
  }, [cliCallback, cliState, isAutoDaemon, nextPath]);

  useEffect(() => {
    if (isLoading || !user) return;

    if (!cliCallback) {
      router.replace(nextPath);
      return;
    }

    const token = localStorage.getItem("philosykos_token");
    if (!token || !validateCliCallback(cliCallback)) {
      router.replace(nextPath);
      return;
    }

    redirectToCliCallback(cliCallback, token, cliState);
  }, [cliCallback, cliState, isLoading, nextPath, router, user]);

  useEffect(() => {
    if (!isLocalPersonalMode || isLoading || user || localBootstrapStarted.current) {
      return;
    }

    localBootstrapStarted.current = true;
    setSubmitting(true);
    setError("");

    api
      .localLogin()
      .then(async ({ token, user: localUser }) => {
        localStorage.setItem("philosykos_token", token);
        api.setToken(token);
        setLoggedInCookie();
        useAuthStore.setState({ user: localUser, isLoading: false });

        const wsList = await api.listWorkspaces();
        const lastWsId = localStorage.getItem("philosykos_workspace_id");
        await hydrateWorkspace(wsList, lastWsId);

        if (cliCallback && validateCliCallback(cliCallback)) {
          redirectToCliCallback(cliCallback, token, cliState);
          return;
        }

        router.replace(nextPath);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "ローカルセッションを開始できませんでした",
        );
        localBootstrapStarted.current = false;
      })
      .finally(() => {
        setSubmitting(false);
      });
  }, [
    cliCallback,
    cliState,
    hydrateWorkspace,
    isLoading,
    isLocalPersonalMode,
    nextPath,
    router,
    user,
  ]);

  const handleGoogleLogin = () => {
    if (!googleClientId) {
      setError("Google ログインが設定されていません");
      return;
    }
    setSubmitting(true);
    window.location.href = buildGoogleAuthUrl(encodedState, googleClientId);
  };

  const title = isAutoDaemon ? "Philosykos daemon を接続" : "Philosykos";
  const description = isLocalPersonalMode
    ? "ローカル環境の準備が完了すると、そのまま管理画面へ移動します。"
    : isAutoDaemon
      ? "Google ログインが完了すると、そのまま daemon 接続まで進みます。"
      : "Google ログイン後、そのまま管理画面を利用できます。";
  const buttonLabel = isAutoDaemon
    ? "Google で daemon を接続する"
    : "Google でログイン";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <p className="text-sm text-muted-foreground">
            {isLocalPersonalMode
              ? "認証なしでローカル用の個人ワークスペースを自動で準備しています。"
              : "メール入力は使用せず、Google ログインのみで開始します。"}
          </p>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          {isLocalPersonalMode ? (
            <Button type="button" className="w-full" size="lg" disabled>
              {submitting ? "ローカル環境を準備中..." : "ローカル環境を開始中..."}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              size="lg"
              onClick={handleGoogleLogin}
              disabled={submitting}
            >
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              {submitting ? "Google へ移動中..." : buttonLabel}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
