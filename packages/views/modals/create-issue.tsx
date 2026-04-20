"use client";

import { useEffect, useRef, useState } from "react";
import { useNavigation } from "../navigation";
import { CalendarDays, Check, ChevronRight, FolderKanban, GitBranch, Maximize2, Minimize2, ShieldCheck, Sparkles, UserMinus, X as XIcon } from "lucide-react";
import { cn } from "@philosykos/ui/lib/utils";
import { toast } from "sonner";
import type { IssueMode, IssueStatus, IssuePriority, IssueAssigneeType } from "@philosykos/core/types";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@philosykos/ui/components/ui/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@philosykos/ui/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@philosykos/ui/components/ui/dropdown-menu";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@philosykos/ui/components/ui/popover";
import { Calendar } from "@philosykos/ui/components/ui/calendar";
import { Tooltip, TooltipTrigger, TooltipContent } from "@philosykos/ui/components/ui/tooltip";
import { Button } from "@philosykos/ui/components/ui/button";
import { ContentEditor, type ContentEditorRef } from "../editor";
import { StatusIcon, PriorityIcon } from "../issues/components";
import { ALL_STATUSES, STATUS_CONFIG, PRIORITY_ORDER, PRIORITY_CONFIG } from "@philosykos/core/issues/config";
import { useWorkspaceStore } from "@philosykos/core/workspace";
import { useActorName } from "@philosykos/core/workspace/hooks";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWorkspaceId } from "@philosykos/core/hooks";
import { memberListOptions, agentListOptions, workspaceKeys } from "@philosykos/core/workspace/queries";
import { projectListOptions } from "@philosykos/core/projects/queries";
import { flowListOptions } from "@philosykos/core/flows/queries";
import { runtimeKeys, runtimeListOptions } from "@philosykos/core/runtimes/queries";
import { useIssueDraftStore } from "@philosykos/core/issues/stores/draft-store";
import { useCreateIssue } from "@philosykos/core/issues/mutations";
import { useFileUpload } from "@philosykos/core/hooks/use-file-upload";
import { api } from "@philosykos/core/api";
import { FileUploadButton } from "@philosykos/ui/components/common/file-upload-button";
import { ActorAvatar } from "../common/actor-avatar";

// ---------------------------------------------------------------------------
// Pill trigger — shared rounded-full button style for toolbar
// ---------------------------------------------------------------------------

function PillButton({
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs",
        "hover:bg-accent/60 transition-colors cursor-pointer",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// CreateIssueModal
// ---------------------------------------------------------------------------

export function CreateIssueModal({ onClose, data }: { onClose: () => void; data?: Record<string, unknown> | null }) {
  const router = useNavigation();
  const workspace = useWorkspaceStore((s) => s.workspace);
  const workspaceName = workspace?.name;
  const wsId = useWorkspaceId();
  const qc = useQueryClient();
  const { data: members = [] } = useQuery(memberListOptions(wsId));
  const { data: agents = [] } = useQuery(agentListOptions(wsId));
  const { data: projects = [] } = useQuery(projectListOptions(wsId));
  const { data: flows = [] } = useQuery(flowListOptions(wsId));
  const { data: runtimes = [] } = useQuery(runtimeListOptions(wsId));
  const { getActorName } = useActorName();

  const draft = useIssueDraftStore((s) => s.draft);
  const setDraft = useIssueDraftStore((s) => s.setDraft);
  const clearDraft = useIssueDraftStore((s) => s.clearDraft);

  const [title, setTitle] = useState(draft.title);
  const descEditorRef = useRef<ContentEditorRef>(null);
  const [status, setStatus] = useState<IssueStatus>((data?.status as IssueStatus) || draft.status);
  const [priority, setPriority] = useState<IssuePriority>(draft.priority);
  const [submitting, setSubmitting] = useState(false);
  const [assigneeType, setAssigneeType] = useState<IssueAssigneeType | undefined>(draft.assigneeType);
  const [assigneeId, setAssigneeId] = useState<string | undefined>(draft.assigneeId);
  const [dueDate, setDueDate] = useState<string | null>(draft.dueDate);
  const [projectId, setProjectId] = useState<string | undefined>(
    (data?.project_id as string) || undefined,
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [issueMode, setIssueMode] = useState<IssueMode>("standard");
  const [aidlcRequest, setAidlcRequest] = useState("");
  const [aidlcRepository, setAidlcRepository] = useState(workspace?.repos?.[0]?.url ?? "");
  const [aidlcApproverId, setAidlcApproverId] = useState("");
  const [aidlcFlowTemplate, setAidlcFlowTemplate] = useState("standard-aidlc");
  const [autoCreatingAgent, setAutoCreatingAgent] = useState(false);
  const [recentSourceOptions, setRecentSourceOptions] = useState<string[]>([]);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Assignee popover
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState("");

  // Due date popover
  const [dueDateOpen, setDueDateOpen] = useState(false);

  // File upload — collect attachment IDs so we can link them after issue creation.
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const { uploadWithToast } = useFileUpload(api);
  const handleUpload = async (file: File) => {
    const result = await uploadWithToast(file);
    if (result) {
      setAttachmentIds((prev) => [...prev, result.id]);
    }
    return result;
  };

  const assigneeQuery = assigneeFilter.toLowerCase();
  const filteredMembers = members.filter((m) => m.name.toLowerCase().includes(assigneeQuery));
  const filteredAgents = agents.filter((a) => !a.archived_at && a.name.toLowerCase().includes(assigneeQuery));
  const availableAgents = agents.filter((agent) => !agent.archived_at);
  const humanMembers = members.filter((member) => ["owner", "admin", "member"].includes(member.role));
  const availableFlows = flows.filter((flow) => flow.status === "published");
  const effectiveFlows = availableFlows.length > 0 ? availableFlows : flows;
  const selectedFlow = effectiveFlows.find((flow) => flow.template_key === aidlcFlowTemplate) ?? effectiveFlows[0];
  const approverName = aidlcApproverId ? members.find((member) => member.user_id === aidlcApproverId)?.name : undefined;
  const sourceOptions = Array.from(
    new Set([
      ...(workspace?.repos?.map((repo) => repo.url).filter(Boolean) ?? []),
      ...recentSourceOptions,
    ]),
  ).slice(0, 8);
  const effectiveAidlcRequest = aidlcRequest.trim() || title.trim();
  const missingTitle = title.trim().length === 0;
  const missingRequest = issueMode !== "standard" && effectiveAidlcRequest.length === 0;
  const missingAgent = issueMode !== "standard" && !(assigneeType === "agent" && assigneeId);
  const missingApprover = issueMode === "aidlc_approval" && !aidlcApproverId;
  const showFieldErrors = submitAttempted;
  const blockingReasons =
    issueMode === "standard"
      ? (title.trim().length > 0 ? [] : ["タスク名を入力してください。"])
      : [
          ...(effectiveAidlcRequest.length > 0 ? [] : ["依頼内容、またはタスク名を入力してください。"]),
          ...(assigneeType === "agent" && assigneeId ? [] : ["担当AIを選択してください。"]),
          ...(issueMode !== "aidlc_approval" || aidlcApproverId ? [] : ["計画承認者を選択してください。"]),
        ];
  const submitLabel =
    issueMode === "standard"
      ? "タスクを作成"
      : issueMode === "aidlc_approval"
        ? "計画作成を開始"
        : "AI-DLCを開始";
  const canSubmit =
    title.trim().length > 0 &&
    (
      issueMode === "standard" ||
      (
        effectiveAidlcRequest.length > 0 &&
        assigneeType === "agent" &&
        Boolean(assigneeId) &&
        (issueMode !== "aidlc_approval" || Boolean(aidlcApproverId))
      )
    );

  const assigneeLabel =
    assigneeType && assigneeId
      ? getActorName(assigneeType, assigneeId)
      : "担当";

  const dueDateObj = dueDate ? new Date(dueDate) : undefined;

  // Sync field changes to draft store
  const updateTitle = (v: string) => { setTitle(v); setDraft({ title: v }); };
  const updateStatus = (v: IssueStatus) => { setStatus(v); setDraft({ status: v }); };
  const updatePriority = (v: IssuePriority) => { setPriority(v); setDraft({ priority: v }); };
  const updateAssignee = (type?: IssueAssigneeType, id?: string) => {
    setAssigneeType(type); setAssigneeId(id);
    setDraft({ assigneeType: type, assigneeId: id });
  };
  const updateDueDate = (v: string | null) => { setDueDate(v); setDraft({ dueDate: v }); };

  useEffect(() => {
    if (issueMode === "standard") return;
    if (title.trim().length > 0) return;
    const nextTitle = aidlcRequest
      .split("\n")
      .map((line) => line.trim())
      .find(Boolean);
    if (!nextTitle) return;
    updateTitle(nextTitle.slice(0, 120));
  }, [aidlcRequest, issueMode, title]);

  useEffect(() => {
    if (issueMode === "standard") return;
    if (assigneeType === "agent" && assigneeId) return;
    if (availableAgents.length === 0) return;
    updateAssignee("agent", availableAgents[0]!.id);
  }, [issueMode, assigneeType, assigneeId, availableAgents]);

  useEffect(() => {
    if (issueMode === "standard") return;
    if (assigneeType === "agent" && assigneeId) return;
    if (availableAgents.length > 0) return;
    if (autoCreatingAgent) return;
    const runtime = runtimes.find((item) => item.status === "online") ?? runtimes[0];
    if (!runtime) return;

    let cancelled = false;
    setAutoCreatingAgent(true);

    void api.createAgent({
      name: "Philosykos AI",
      description: "ローカル個人利用向けの既定 AI エージェントです。",
      instructions: "依頼内容に沿って、Philosykos の標準フローで着実に進めてください。",
      runtime_id: runtime.id,
      visibility: "private",
      max_concurrent_tasks: 3,
    }).then((agent) => {
      if (cancelled) return;
      qc.invalidateQueries({ queryKey: workspaceKeys.agents(wsId) });
      qc.invalidateQueries({ queryKey: runtimeKeys.list(wsId) });
      updateAssignee("agent", agent.id);
      toast.success("既定の AI を用意しました。");
    }).catch(() => {
      if (cancelled) return;
      toast.error("担当 AI を用意できませんでした。Agents 画面から追加してください。");
    }).finally(() => {
      if (!cancelled) {
        setAutoCreatingAgent(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [issueMode, assigneeType, assigneeId, availableAgents, runtimes, autoCreatingAgent, qc, wsId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem("philosykos_recent_sources");
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        setRecentSourceOptions(parsed.filter((item): item is string => typeof item === "string"));
      }
    } catch {
      // ignore invalid local storage
    }
  }, []);

  const createIssueMutation = useCreateIssue();
  const handleSubmit = async () => {
    setSubmitAttempted(true);
    if (!title.trim() || submitting) return;
    if (issueMode !== "standard") {
      if (!effectiveAidlcRequest) {
        toast.error("AI-DLC の依頼内容、またはタスク名を入力してください");
        return;
      }
      if (assigneeType !== "agent" || !assigneeId) {
        toast.error("AI-DLC では担当 AI エージェントを選択してください");
        return;
      }
      if (issueMode === "aidlc_approval" && !aidlcApproverId) {
        toast.error("承認モードでは承認者を選択してください");
        return;
      }
    }
    setSubmitting(true);
    try {
      const issue = await createIssueMutation.mutateAsync({
        title: title.trim(),
        description: descEditorRef.current?.getMarkdown()?.trim() || undefined,
        status,
        priority,
        assignee_type: assigneeType,
        assignee_id: assigneeId,
        due_date: dueDate || undefined,
        attachment_ids: attachmentIds.length > 0 ? attachmentIds : undefined,
        parent_issue_id: (data?.parent_issue_id as string) || undefined,
        project_id: projectId,
        issue_mode: issueMode,
        aidlc_request: issueMode === "standard" ? undefined : effectiveAidlcRequest,
        aidlc_repository: issueMode === "standard" ? undefined : aidlcRepository.trim() || undefined,
        aidlc_approver_id: issueMode === "aidlc_approval" ? aidlcApproverId || undefined : undefined,
        aidlc_flow_template: issueMode === "standard" ? undefined : (aidlcFlowTemplate || selectedFlow?.template_key),
      });
      if (issueMode !== "standard" && aidlcRepository.trim() && typeof window !== "undefined") {
        const nextSources = [aidlcRepository.trim(), ...recentSourceOptions.filter((item) => item !== aidlcRepository.trim())].slice(0, 8);
        window.localStorage.setItem("philosykos_recent_sources", JSON.stringify(nextSources));
        setRecentSourceOptions(nextSources);
      }
      clearDraft();
      onClose();
      toast.custom((t) => (
        <div className="bg-popover text-popover-foreground border rounded-lg shadow-lg p-4 w-[360px]">
          <div className="flex items-center gap-2 mb-2">
            <div className="flex items-center justify-center size-5 rounded-full bg-emerald-500/15 text-emerald-500">
              <Check className="size-3" />
            </div>
            <span className="text-sm font-medium">タスクを作成しました</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground ml-7">
            <StatusIcon status={issue.status} className="size-3.5 shrink-0" />
            <span className="truncate">{issue.identifier} – {issue.title}</span>
          </div>
          <button
            type="button"
            className="ml-7 mt-2 text-sm text-primary hover:underline cursor-pointer"
            onClick={() => {
              router.push(`/issues/${issue.id}`);
              toast.dismiss(t);
            }}
          >
            タスクを開く
          </button>
        </div>
      ), { duration: 5000 });
    } catch {
      toast.error("タスクを作成できませんでした");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "p-0 gap-0 flex flex-col overflow-hidden",
          "!top-1/2 !left-1/2 !-translate-x-1/2",
          "!transition-all !duration-300 !ease-out",
          isExpanded
            ? "!max-w-5xl !w-[min(96vw,80rem)] !max-h-[92vh] !h-auto !-translate-y-1/2"
            : issueMode === "standard"
              ? "!max-w-2xl !w-[min(92vw,42rem)] !max-h-[88vh] !h-auto !-translate-y-1/2"
              : "!max-w-5xl !w-[min(96vw,76rem)] !max-h-[92vh] !h-auto !-translate-y-1/2",
        )}
      >
        <DialogTitle className="sr-only">新規タスク</DialogTitle>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">{workspaceName}</span>
            <ChevronRight className="size-3 text-muted-foreground/50" />
            {typeof data?.parent_issue_identifier === "string" && (
              <>
                <span className="text-muted-foreground">{data.parent_issue_identifier}</span>
                <ChevronRight className="size-3 text-muted-foreground/50" />
              </>
            )}
            <span className="font-medium">{data?.parent_issue_id ? "サブタスクを作成" : "新規タスクを作成"}</span>
          </div>
          <div className="flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="rounded-sm p-1.5 opacity-70 hover:opacity-100 hover:bg-accent/60 transition-all cursor-pointer"
                  >
                    {isExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                  </button>
                }
              />
              <TooltipContent side="bottom">{isExpanded ? "縮小表示" : "拡大表示"}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    onClick={onClose}
                    className="rounded-sm p-1.5 opacity-70 hover:opacity-100 hover:bg-accent/60 transition-all cursor-pointer"
                  >
                    <XIcon className="size-4" />
                  </button>
                }
              />
              <TooltipContent side="bottom">閉じる</TooltipContent>
            </Tooltip>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="px-5 pb-4 space-y-4">
          {/* Title */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium">タスク名</label>
            <input
              autoFocus
              value={title}
            onChange={(e) => updateTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSubmit();
              }
            }}
              placeholder={issueMode === "standard" ? "タスク名を入力" : "依頼内容を入力すると、自動でタスク名を補います"}
              className={cn(
                "h-11 w-full rounded-lg border bg-background px-3 text-base font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                showFieldErrors && missingTitle && "border-red-500 ring-1 ring-red-500/30 focus-visible:ring-red-500/30",
              )}
            />
            <p className="text-xs text-muted-foreground">
              一目で分かる短い題名を入力してください。AI-DLC では依頼内容から自動補完もできます。
            </p>
          </div>

          <div className="space-y-3">
          <div className="grid gap-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => setIssueMode("standard")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                issueMode === "standard" ? "border-primary bg-accent/40 ring-1 ring-primary/20" : "hover:bg-accent/30",
              )}
            >
              <div className="text-sm font-medium">通常タスク</div>
              <div className="mt-1 text-xs text-muted-foreground">通常のタスク管理フローで進行します。</div>
            </button>
            <button
              type="button"
              onClick={() => setIssueMode("aidlc_approval")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                issueMode === "aidlc_approval" ? "border-primary bg-accent/40 ring-1 ring-primary/20" : "hover:bg-accent/30",
              )}
            >
              <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck className="size-4" />AI-DLC 承認</div>
              <div className="mt-1 text-xs text-muted-foreground">設計段階まで AI が進め、計画承認後に最後まで自動で進行します。</div>
            </button>
            <button
              type="button"
              onClick={() => setIssueMode("aidlc_full_auto")}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                issueMode === "aidlc_full_auto" ? "border-primary bg-accent/40 ring-1 ring-primary/20" : "hover:bg-accent/30",
              )}
            >
              <div className="flex items-center gap-2 text-sm font-medium"><Sparkles className="size-4" />AI-DLC Full Auto</div>
              <div className="mt-1 text-xs text-muted-foreground">承認を挟まず、AI が納品まで継続して進行します。</div>
            </button>
          </div>

          {issueMode !== "standard" && (
            <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr),minmax(0,0.9fr)]">
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">AI に任せたいこと</CardTitle>
                  <CardDescription>
                    依頼内容を入力すると、AI-DLC の計画と実行内容の土台として利用されます。未入力の場合はタスク名を利用します。
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <textarea
                    value={aidlcRequest}
                    onChange={(e) => setAidlcRequest(e.target.value)}
                    placeholder="例: 社内ナレッジ検索機能を追加して、設計から実装・QA・納品まで進めて"
                    className={cn(
                      "min-h-32 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      showFieldErrors && missingRequest && "border-red-500 ring-1 ring-red-500/30 focus-visible:ring-red-500/30",
                    )}
                  />
                  {showFieldErrors && missingRequest ? (
                    <p className="mt-2 text-xs text-red-600">依頼内容、またはタスク名を入力してください。</p>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">実行設定</CardTitle>
                  <CardDescription>
                    開始前に必要な設定をここで確認します。
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <label className="space-y-1.5 text-sm block">
                    <span className="text-muted-foreground">担当AI</span>
                    <select
                      value={assigneeType === "agent" ? (assigneeId ?? "") : ""}
                      onChange={(e) => updateAssignee("agent", e.target.value || undefined)}
                      className={cn(
                        "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                        showFieldErrors && missingAgent && "border-red-500 ring-1 ring-red-500/30 focus-visible:ring-red-500/30",
                      )}
                    >
                      <option value="">担当AIを選択</option>
                      {availableAgents.map((agent) => (
                        <option key={agent.id} value={agent.id}>{agent.name}</option>
                      ))}
                    </select>
                    {autoCreatingAgent && (
                      <span className="block text-xs text-muted-foreground">既定の AI エージェントを準備しています。</span>
                    )}
                    {showFieldErrors && missingAgent ? (
                      <span className="block text-xs text-red-600">担当AIを選択してください。</span>
                    ) : null}
                  </label>
                  <label className="space-y-1.5 text-sm block">
                    <span className="flex items-center gap-1.5 text-muted-foreground"><GitBranch className="size-4" />対象ソース</span>
                    <input
                      list="aidlc-source-options"
                      value={aidlcRepository}
                      onChange={(e) => setAidlcRepository(e.target.value)}
                      placeholder="GitHub の URL またはローカルフォルダのパスを入力"
                      className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    />
                    <datalist id="aidlc-source-options">
                      {sourceOptions.map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </datalist>
                    {sourceOptions.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {sourceOptions.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setAidlcRepository(item)}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-xs transition-colors",
                              aidlcRepository === item ? "border-primary bg-primary/10 text-foreground" : "hover:bg-accent/50 text-muted-foreground",
                            )}
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <span className="block text-xs text-muted-foreground">例: `https://github.com/your-org/your-repo` または `/Users/name/project`。空欄でも計画作成は開始できます。</span>
                  </label>
                  <label className="space-y-1.5 text-sm block">
                    <span className="text-muted-foreground">使用フロー</span>
                    <select
                      value={aidlcFlowTemplate}
                      onChange={(e) => setAidlcFlowTemplate(e.target.value)}
                      className="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {effectiveFlows.map((flow) => (
                        <option key={flow.id} value={flow.template_key}>{flow.name}</option>
                      ))}
                    </select>
                    <span className="block text-xs text-muted-foreground">
                      {selectedFlow?.description ?? "選択したフローに応じて、最初に整理する内容が変わります。"}
                    </span>
                  </label>
                  {issueMode === "aidlc_approval" && (
                    <label className="space-y-1.5 text-sm block">
                      <span className="text-muted-foreground">計画承認者</span>
                      <select
                        value={aidlcApproverId}
                        onChange={(e) => setAidlcApproverId(e.target.value)}
                        className={cn(
                          "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                          showFieldErrors && missingApprover && "border-red-500 ring-1 ring-red-500/30 focus-visible:ring-red-500/30",
                        )}
                      >
                        <option value="">承認者を選択</option>
                        {humanMembers.map((member) => (
                          <option key={member.user_id} value={member.user_id}>{member.name}</option>
                        ))}
                      </select>
                      {showFieldErrors && missingApprover ? (
                        <span className="block text-xs text-red-600">計画承認者を選択してください。</span>
                      ) : null}
                    </label>
                  )}
                  <div className="rounded-lg border bg-accent/20 p-3">
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p>開始すると、選択したフローに沿って AI-DLC が進行します。</p>
                      <p>依頼内容が空の場合は、タスク名を AI-DLC の依頼として利用します。</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardContent className="flex flex-wrap gap-2 p-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-1">担当AI: {assigneeType === "agent" && assigneeId ? assigneeLabel : "未選択"}</span>
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-1">承認者: {issueMode === "aidlc_approval" ? approverName ?? "未選択" : "不要"}</span>
                  <span className="inline-flex items-center gap-1 rounded-full border px-2 py-1">フロー: {selectedFlow?.name ?? "未設定"}</span>
                </CardContent>
                <CardContent className="pt-0 pb-4 text-xs text-muted-foreground">
                  {selectedFlow?.template_key === "fast-aidlc"
                    ? "このフローでは、必要最小限の調査と設計を整理した後、速やかに実装へ進みます。"
                    : selectedFlow?.template_key === "research-heavy-aidlc"
                      ? "このフローでは、リサーチ・競合分析・市場分析を厚めに整理してから次へ進みます。"
                      : "このフローでは、調査・要件・設計をバランス良く整理してから次へ進みます。"}
                </CardContent>
              </Card>
            </div>
          )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">補足説明</label>
            <div className="rounded-xl border bg-background">
              <ContentEditor
                ref={descEditorRef}
                defaultValue={draft.description}
                placeholder="補足説明を入力"
                onUpdate={(md) => setDraft({ description: md })}
                onUploadFile={handleUpload}
                debounceMs={500}
              />
            </div>
          </div>
          </div>
        </div>

        {/* Property toolbar */}
        <div className="flex items-center gap-1.5 px-4 py-2 shrink-0 flex-wrap">
          {/* Status */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <PillButton>
                  <StatusIcon status={status} className="size-3.5" />
                  <span>{STATUS_CONFIG[status].label}</span>
                </PillButton>
              }
            />
            <DropdownMenuContent align="start" className="w-44">
              {ALL_STATUSES.map((s) => (
                <DropdownMenuItem key={s} onClick={() => updateStatus(s)}>
                  <StatusIcon status={s} className="size-3.5" />
                  <span>{STATUS_CONFIG[s].label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Priority */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <PillButton>
                  <PriorityIcon priority={priority} />
                  <span>{PRIORITY_CONFIG[priority].label}</span>
                </PillButton>
              }
            />
            <DropdownMenuContent align="start" className="w-44">
              {PRIORITY_ORDER.map((p) => (
                <DropdownMenuItem key={p} onClick={() => updatePriority(p)}>
                  <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${PRIORITY_CONFIG[p].badgeBg} ${PRIORITY_CONFIG[p].badgeText}`}>
                    <PriorityIcon priority={p} className="h-3 w-3" inheritColor />
                    {PRIORITY_CONFIG[p].label}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Assignee — Popover for search support */}
          <Popover open={assigneeOpen} onOpenChange={(v) => { setAssigneeOpen(v); if (!v) setAssigneeFilter(""); }}>
            <PopoverTrigger
              render={
                <PillButton>
                  {assigneeType && assigneeId ? (
                    <>
                      <ActorAvatar actorType={assigneeType} actorId={assigneeId} size={16} />
                      <span>{assigneeLabel}</span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">担当</span>
                  )}
                </PillButton>
              }
            />
            <PopoverContent align="start" className="w-52 p-0">
              <div className="px-2 py-1.5 border-b">
                <input
                  type="text"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  placeholder="担当者または AI を検索"
                  className="w-full bg-transparent text-sm placeholder:text-muted-foreground outline-none"
                />
              </div>
              <div className="p-1 max-h-60 overflow-y-auto">
                {/* Unassigned */}
                <button
                  type="button"
                  onClick={() => {
                    updateAssignee(undefined, undefined);
                    setAssigneeOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent transition-colors"
                >
                  <UserMinus className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">未設定</span>
                </button>

                {/* Members */}
                {filteredMembers.length > 0 && (
                  <>
                    <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">メンバー</div>
                    {filteredMembers.map((m) => (
                      <button
                        type="button"
                        key={m.user_id}
                        onClick={() => {
                          updateAssignee("member", m.user_id);
                          setAssigneeOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent transition-colors"
                      >
                        <ActorAvatar actorType="member" actorId={m.user_id} size={16} />
                        <span>{m.name}</span>
                      </button>
                    ))}
                  </>
                )}

                {/* Agents */}
                {filteredAgents.length > 0 && (
                  <>
                    <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground uppercase tracking-wider">AI エージェント</div>
                    {filteredAgents.map((a) => (
                      <button
                        type="button"
                        key={a.id}
                        onClick={() => {
                          updateAssignee("agent", a.id);
                          setAssigneeOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent transition-colors"
                      >
                        <ActorAvatar actorType="agent" actorId={a.id} size={16} />
                        <span>{a.name}</span>
                      </button>
                    ))}
                  </>
                )}

                {filteredMembers.length === 0 && filteredAgents.length === 0 && assigneeFilter && (
                  <div className="px-2 py-3 text-center text-sm text-muted-foreground">該当する候補はありません</div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Due date */}
          <Popover open={dueDateOpen} onOpenChange={setDueDateOpen}>
            <PopoverTrigger
              render={
                <PillButton>
                  <CalendarDays className="size-3.5 text-muted-foreground" />
                  {dueDateObj ? (
                    <span>{dueDateObj.toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" })}</span>
                  ) : (
                    <span className="text-muted-foreground">期限</span>
                  )}
                </PillButton>
              }
            />
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dueDateObj}
                onSelect={(d: Date | undefined) => {
                  updateDueDate(d ? d.toISOString() : null);
                  setDueDateOpen(false);
                }}
              />
              {dueDateObj && (
                <div className="border-t px-3 py-2">
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      updateDueDate(null);
                      setDueDateOpen(false);
                    }}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    期限をクリア
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>

          {/* Project */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <PillButton>
                  <FolderKanban className="size-3.5 text-muted-foreground" />
                  {projectId ? (
                    <span>{projects.find((p) => p.id === projectId)?.title ?? "プロジェクト"}</span>
                  ) : (
                    <span className="text-muted-foreground">プロジェクト</span>
                  )}
                </PillButton>
              }
            />
            <DropdownMenuContent align="start" className="w-52">
              {projects.length === 0 ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">利用可能なプロジェクトはありません</div>
              ) : (
                <>
                  {projects.map((p) => (
                    <DropdownMenuItem key={p.id} onClick={() => setProjectId(p.id)}>
                      <span className="mr-1">{p.icon || "📁"}</span>
                      <span className="truncate">{p.title}</span>
                      {p.id === projectId && <Check className="ml-auto h-3.5 w-3.5 shrink-0" />}
                    </DropdownMenuItem>
                  ))}
                  {projectId && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => setProjectId(undefined)}>
                        <XIcon className="h-3.5 w-3.5 text-muted-foreground" />
                        プロジェクト未設定
                      </DropdownMenuItem>
                    </>
                  )}
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 shrink-0">
          <FileUploadButton
            onSelect={(file) => descEditorRef.current?.uploadFile(file)}
          />
          <div className="flex items-center gap-3">
            {showFieldErrors && blockingReasons.length > 0 ? (
              <span className="max-w-[28rem] text-right text-xs text-red-600">
                入力が不足している項目があります。赤く表示された欄を確認してください。
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">
                {issueMode === "standard" ? "タスク内容を確認して作成してください。" : "設定内容を確認して開始してください。"}
              </span>
            )}
            <Button size="sm" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "開始中..." : submitLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
