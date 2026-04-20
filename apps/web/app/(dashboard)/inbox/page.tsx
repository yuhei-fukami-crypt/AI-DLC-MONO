"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useDefaultLayout } from "react-resizable-panels";
import { useQuery } from "@tanstack/react-query";
import { useWorkspaceId } from "@philosykos/core/hooks";
import { approvalListOptions } from "@philosykos/core/approvals/queries";
import { useResolveApproval } from "@philosykos/core/approvals/mutations";
import {
  inboxListOptions,
  deduplicateInboxItems,
} from "@philosykos/core/inbox/queries";
import {
  useMarkInboxRead,
  useArchiveInbox,
  useMarkAllInboxRead,
  useArchiveAllInbox,
  useArchiveAllReadInbox,
  useArchiveCompletedInbox,
} from "@philosykos/core/inbox/mutations";
import { IssueDetail, StatusIcon, PriorityIcon } from "@philosykos/views/issues/components";
import { STATUS_CONFIG, PRIORITY_CONFIG } from "@philosykos/core/issues/config";
import { useActorName } from "@philosykos/core/workspace/hooks";
import { ActorAvatar } from "@philosykos/views/common/actor-avatar";
import { toast } from "sonner";
import {
  MoreHorizontal,
  Inbox,
  CheckCheck,
  Archive,
  BookCheck,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import type { InboxItem, InboxItemType, IssueStatus, IssuePriority } from "@philosykos/core/types";
import { Button } from "@philosykos/ui/components/ui/button";
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from "@philosykos/ui/components/ui/resizable";
import { Skeleton } from "@philosykos/ui/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@philosykos/ui/components/ui/dropdown-menu";
import { Badge } from "@philosykos/ui/components/ui/badge";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const typeLabels: Record<InboxItemType, string> = {
  issue_assigned: "担当が設定されました",
  unassigned: "担当が解除されました",
  assignee_changed: "担当が変更されました",
  status_changed: "ステータスが更新されました",
  priority_changed: "優先度が更新されました",
  due_date_changed: "期限が更新されました",
  new_comment: "新しいコメントがあります",
  mentioned: "メンションがあります",
  review_requested: "レビュー依頼があります",
  task_completed: "タスクが完了しました",
  task_failed: "タスクが失敗しました",
  agent_blocked: "AI エージェントが停止しました",
  agent_completed: "AI エージェントが完了しました",
  reaction_added: "リアクションがあります",
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function shortDate(dateStr: string): string {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("ja-JP", {
    month: "numeric",
    day: "numeric",
  });
}

// ---------------------------------------------------------------------------
// InboxDetailLabel — renders rich subtitle per notification type
// ---------------------------------------------------------------------------

function InboxDetailLabel({ item }: { item: InboxItem }) {
  const { getActorName } = useActorName();
  const details = item.details ?? {};

  switch (item.type) {
    case "status_changed": {
      if (!details.to) return <span>{typeLabels[item.type]}</span>;
      const label = STATUS_CONFIG[details.to as IssueStatus]?.label ?? details.to;
      return (
        <span className="inline-flex items-center gap-1">
          ステータス
          <StatusIcon status={details.to as IssueStatus} className="h-3 w-3" />
          {label}
        </span>
      );
    }
    case "priority_changed": {
      if (!details.to) return <span>{typeLabels[item.type]}</span>;
      const label = PRIORITY_CONFIG[details.to as IssuePriority]?.label ?? details.to;
      return (
        <span className="inline-flex items-center gap-1">
          優先度
          <PriorityIcon priority={details.to as IssuePriority} className="h-3 w-3" />
          {label}
        </span>
      );
    }
    case "issue_assigned": {
      if (details.new_assignee_id) {
        return <span>{getActorName(details.new_assignee_type ?? "member", details.new_assignee_id)} が担当になりました</span>;
      }
      return <span>{typeLabels[item.type]}</span>;
    }
    case "unassigned":
      return <span>担当が解除されました</span>;
    case "assignee_changed": {
      if (details.new_assignee_id) {
        return <span>{getActorName(details.new_assignee_type ?? "member", details.new_assignee_id)} が担当になりました</span>;
      }
      return <span>{typeLabels[item.type]}</span>;
    }
    case "due_date_changed": {
      if (details.to) return <span>期限を {shortDate(details.to)} に設定しました</span>;
      return <span>期限を解除しました</span>;
    }
    case "new_comment": {
      if (item.body) return <span>{item.body}</span>;
      return <span>{typeLabels[item.type]}</span>;
    }
    case "reaction_added": {
      const emoji = details.emoji;
      if (emoji) return <span>コメントに {emoji} のリアクションがありました</span>;
      return <span>{typeLabels[item.type]}</span>;
    }
    default:
      return <span>{typeLabels[item.type] ?? item.type}</span>;
  }
}

// ---------------------------------------------------------------------------
// InboxListItem
// ---------------------------------------------------------------------------

function InboxListItem({
  item,
  isSelected,
  onClick,
  onArchive,
}: {
  item: InboxItem;
  isSelected: boolean;
  onClick: () => void;
  onArchive: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`group flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
        isSelected ? "bg-accent" : "hover:bg-accent/50"
      }`}
    >
      <ActorAvatar
        actorType={item.actor_type ?? item.recipient_type}
        actorId={item.actor_id ?? item.recipient_id}
        size={28}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {!item.read && (
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
            )}
            <span
              className={`truncate text-sm ${!item.read ? "font-medium" : "text-muted-foreground"}`}
            >
              {item.title}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <span
              role="button"
              tabIndex={-1}
              title="Archive"
              onClick={(e) => {
                e.stopPropagation();
                onArchive();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  onArchive();
                }
              }}
              className="hidden rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground group-hover:inline-flex"
            >
              <Archive className="h-3.5 w-3.5" />
            </span>
            {item.issue_status && (
              <StatusIcon status={item.issue_status} className="h-3.5 w-3.5 shrink-0" />
            )}
          </div>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className={`min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-xs ${item.read ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
            <InboxDetailLabel item={item} />
          </p>
          <span className={`shrink-0 text-xs ${item.read ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
            {timeAgo(item.created_at)}
          </span>
        </div>
      </div>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function InboxPage() {
  const searchParams = useSearchParams();
  const urlIssue = searchParams.get("issue") ?? "";

  const [selectedKey, setSelectedKeyState] = useState(() => urlIssue);

  // Sync from URL when searchParams change (e.g. Next.js navigation)
  useEffect(() => {
    setSelectedKeyState(urlIssue);
  }, [urlIssue]);

  const setSelectedKey = useCallback((key: string) => {
    setSelectedKeyState(key);
    const url = key ? `/inbox?issue=${key}` : "/inbox";
    window.history.replaceState(null, "", url);
  }, []);

  const wsId = useWorkspaceId();
  const { data: rawItems = [], isLoading: loading } = useQuery(inboxListOptions(wsId));
  const { data: approvals = [] } = useQuery(approvalListOptions(wsId));
  const items = useMemo(() => deduplicateInboxItems(rawItems), [rawItems]);
  const resolveApproval = useResolveApproval();

  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: "philosykos_inbox_layout",
  });

  const selected = items.find((i) => (i.issue_id ?? i.id) === selectedKey) ?? null;
  const unreadCount = items.filter((i) => !i.read).length;
  const pendingApprovals = useMemo(
    () => approvals.filter((item) => item.status === "pending").sort((a, b) => a.gate_order - b.gate_order),
    [approvals],
  );
  const selectedPendingApprovals = useMemo(
    () => pendingApprovals.filter((item) => item.issue_id === selected?.issue_id),
    [pendingApprovals, selected?.issue_id],
  );

  const markReadMutation = useMarkInboxRead();
  const archiveMutation = useArchiveInbox();
  const markAllReadMutation = useMarkAllInboxRead();
  const archiveAllMutation = useArchiveAllInbox();
  const archiveAllReadMutation = useArchiveAllReadInbox();
  const archiveCompletedMutation = useArchiveCompletedInbox();

  // Click-to-read: select + auto-mark-read
  const handleSelect = (item: InboxItem) => {
    setSelectedKey(item.issue_id ?? item.id);
    if (!item.read) {
      markReadMutation.mutate(item.id, {
        onError: () => toast.error("Failed to mark as read"),
      });
    }
  };

  const handleArchive = (id: string) => {
    const archived = items.find((i) => i.id === id);
    if (archived && (archived.issue_id ?? archived.id) === selectedKey) setSelectedKey("");
    archiveMutation.mutate(id, {
      onError: () => toast.error("Failed to archive"),
    });
  };

  // Batch operations
  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, {
      onError: () => toast.error("Failed to mark all as read"),
    });
  };

  const handleArchiveAll = () => {
    setSelectedKey("");
    archiveAllMutation.mutate(undefined, {
      onError: () => toast.error("Failed to archive all"),
    });
  };

  const handleArchiveAllRead = () => {
    const readKeys = items.filter((i) => i.read).map((i) => i.issue_id ?? i.id);
    if (readKeys.includes(selectedKey)) setSelectedKey("");
    archiveAllReadMutation.mutate(undefined, {
      onError: () => toast.error("Failed to archive read items"),
    });
  };

  const handleArchiveCompleted = () => {
    setSelectedKey("");
    archiveCompletedMutation.mutate(undefined, {
      onError: () => toast.error("Failed to archive completed"),
    });
  };

  if (loading) {
    return (
      <ResizablePanelGroup orientation="horizontal" className="flex-1 min-h-0" defaultLayout={defaultLayout} onLayoutChanged={onLayoutChanged}>
        <ResizablePanel id="list" defaultSize={320} minSize={240} maxSize={480} groupResizeBehavior="preserve-pixel-size">
          <div className="flex flex-col border-r h-full">
            <div className="flex h-12 shrink-0 items-center border-b px-4">
              <Skeleton className="h-5 w-16" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1 p-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                  <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel id="detail" minSize="40%">
          <div className="p-6">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="mt-4 h-4 w-32" />
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    );
  }

  return (
    <ResizablePanelGroup orientation="horizontal" className="flex-1 min-h-0" defaultLayout={defaultLayout} onLayoutChanged={onLayoutChanged}>
      <ResizablePanel id="list" defaultSize={320} minSize={240} maxSize={480} groupResizeBehavior="preserve-pixel-size">
      {/* Left column — inbox list */}
      <div className="flex flex-col border-r h-full">
        <div className="flex h-12 shrink-0 items-center justify-between border-b px-4">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-semibold">受信トレイ</h1>
            {unreadCount + pendingApprovals.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {unreadCount + pendingApprovals.length}
              </span>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="text-muted-foreground"
                />
              }
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuItem onClick={handleMarkAllRead}>
                <CheckCheck className="h-4 w-4" />
                すべて既読にする
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleArchiveAll}>
                <Archive className="h-4 w-4" />
                すべてアーカイブ
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleArchiveAllRead}>
                <BookCheck className="h-4 w-4" />
                既読をすべてアーカイブ
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleArchiveCompleted}>
                <ListChecks className="h-4 w-4" />
                完了分をアーカイブ
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
        <div>
          <div className="border-b px-4 py-2">
            <div className="text-xs font-medium text-muted-foreground">通知</div>
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <Inbox className="mb-3 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm">{pendingApprovals.length > 0 ? "通知はありません" : "通知はありません"}</p>
            </div>
          ) : (
            <div>
              {items.map((item) => (
                <InboxListItem
                  key={item.id}
                  item={item}
                  isSelected={(item.issue_id ?? item.id) === selectedKey}
                  onClick={() => handleSelect(item)}
                  onArchive={() => handleArchive(item.id)}
                />
              ))}
            </div>
          )}
        </div>
        </div>
      </div>
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="detail" minSize="40%">
      {/* Right column — detail */}
      <div className="flex flex-col min-h-0 h-full">
        {selected?.issue_id ? (
          <>
            {selectedPendingApprovals.length > 0 && (
              <div className="border-b bg-sky-50/60 px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/10 text-sky-700">
                        <ShieldCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-sm font-medium">このタスクは承認待ちです</div>
                        <div className="text-xs text-muted-foreground">この画面から判断を行い、そのまま次の段階へ進められます。</div>
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      {selectedPendingApprovals.map((approval) => (
                        <div key={approval.id} className="rounded-xl border bg-background px-3 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-medium">{approval.title}</div>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {approval.issue_identifier} ・ {approval.current_phase}
                              </div>
                            </div>
                            <Badge variant="outline">判断待ち</Badge>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button
                              size="sm"
                              onClick={() => resolveApproval.mutate({ id: approval.id, action: "approve" })}
                              disabled={resolveApproval.isPending}
                            >
                              承認
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => resolveApproval.mutate({ id: approval.id, action: "reject" })}
                              disabled={resolveApproval.isPending}
                            >
                              差し戻し
                            </Button>
                            <span className="text-[11px] text-muted-foreground">
                              {approval.requested_at ? new Date(approval.requested_at).toLocaleString("ja-JP") : ""}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
            <IssueDetail
              key={selected.id}
              issueId={selected.issue_id}
              defaultSidebarOpen={false}
              layoutId="philosykos_inbox_issue_detail_layout"
              highlightCommentId={selected.details?.comment_id ?? undefined}
              onDelete={() => {
                handleArchive(selected.id);
              }}
            />
          </>
        ) : selected ? (
          <div className="p-6">
            <h2 className="text-lg font-semibold">{selected.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {typeLabels[selected.type]} · {timeAgo(selected.created_at)}
            </p>
            {selected.body && (
              <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">
                {selected.body}
              </div>
            )}
            <div className="mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleArchive(selected.id)}
              >
                <Archive className="mr-1.5 h-3.5 w-3.5" />
                Archive
              </Button>
            </div>
          </div>
        ) : pendingApprovals.length > 0 ? (
          <div className="flex h-full flex-col overflow-y-auto">
            <div className="border-b bg-sky-50/60 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500/10 text-sky-700">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-medium">承認待ちはこの画面で進めます</h2>
                  <p className="text-xs text-muted-foreground">通知一覧を増やさず、この画面で順に判断できるようにしています。</p>
                </div>
              </div>
            </div>
            <div className="space-y-3 p-6">
              {pendingApprovals.map((approval) => (
                <div key={approval.id} className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span>{approval.issue_identifier}</span>
                        <span>・</span>
                        <span>{approval.current_phase}</span>
                      </div>
                      <div className="mt-1 text-sm font-medium">{approval.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">{approval.program_title}</div>
                    </div>
                    <Badge variant="outline">判断待ち</Badge>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => resolveApproval.mutate({ id: approval.id, action: "approve" })}
                      disabled={resolveApproval.isPending}
                    >
                      承認
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => resolveApproval.mutate({ id: approval.id, action: "reject" })}
                      disabled={resolveApproval.isPending}
                    >
                      差し戻し
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedKey(approval.issue_id)}
                    >
                      タスク詳細を見る
                    </Button>
                    <span className="text-[11px] text-muted-foreground">
                      {approval.requested_at ? new Date(approval.requested_at).toLocaleString("ja-JP") : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
            <Inbox className="mb-3 h-10 w-10 text-muted-foreground/30" />
            <p className="text-sm">
              {items.length === 0
                ? "受信トレイに新しい項目はありません"
                : "通知を選択すると詳細を確認できます"}
            </p>
          </div>
        )}
      </div>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
