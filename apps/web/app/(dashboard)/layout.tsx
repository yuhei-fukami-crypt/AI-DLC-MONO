"use client";

import { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useNavigationStore } from "@philosykos/core/navigation";
import { SidebarProvider, SidebarInset } from "@philosykos/ui/components/ui/sidebar";
import { useAuthStore } from "@/platform/auth";
import { useWorkspaceStore } from "@/platform/workspace";
import { WorkspaceIdProvider } from "@philosykos/core/hooks";
import { ModalRegistry } from "@philosykos/views/modals/registry";
import { SearchCommand } from "@/features/search";
import { AppSidebar } from "./_components/app-sidebar";
import { ChatFab, ChatWindow } from "@/features/chat";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const isLoading = useAuthStore((s) => s.isLoading);
  const workspace = useWorkspaceStore((s) => s.workspace);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    useNavigationStore.getState().onPathChange(pathname);
  }, [pathname]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
          <span>Philosykos を読み込んでいます</span>
        </div>
      </div>
    );
  }

  if (!user) return null;

  if (!workspace) {
    return (
      <div className="flex h-svh items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
          <span>ワークスペースを準備しています</span>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceIdProvider wsId={workspace.id}>
      <SidebarProvider className="h-svh">
        <AppSidebar />
        <SidebarInset className="overflow-hidden">
          {children}
          <ModalRegistry />
        </SidebarInset>
        <ChatWindow />
        <ChatFab />
        <SearchCommand />
      </SidebarProvider>
    </WorkspaceIdProvider>
  );
}
