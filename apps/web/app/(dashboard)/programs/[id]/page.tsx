"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@philosykos/ui/components/ui/badge";
import { Button } from "@philosykos/ui/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { programArtifactOptions, programListOptions, useProgramsWorkspaceId } from "@philosykos/core/programs/queries";
import { approvalListOptions } from "@philosykos/core/approvals/queries";
import { useResolveApproval } from "@philosykos/core/approvals/mutations";
import { flowListOptions } from "@philosykos/core/flows/queries";
import { ProgramPhaseStepper, resolveAidlcStageLabels } from "@/features/aidlc/components/program-phase-stepper";

const statusLabel: Record<string, string> = {
  pending: "承認待ち",
  queued: "待機中",
  approved: "承認済み",
  rejected: "差し戻し",
  done: "完了",
  in_progress: "進行中",
  needs_revision: "修正待ち",
  research: "調査中",
  definition: "定義中",
  construction: "実装中",
  delivery: "納品準備中",
  completed: "完了",
};

export default function ProgramDetailPage() {
  const params = useParams<{ id: string }>();
  const wsId = useProgramsWorkspaceId();
  const programId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: programs = [], isLoading: programLoading } = useQuery(programListOptions(wsId));
  const { data: artifacts = [], isLoading: artifactLoading } = useQuery(programArtifactOptions(wsId, programId));
  const { data: approvals = [], isLoading: approvalLoading } = useQuery(approvalListOptions(wsId));
  const { data: flows = [] } = useQuery(flowListOptions(wsId));
  const approvalMutation = useResolveApproval();

  const program = useMemo(() => programs.find((item) => item.id === programId) ?? null, [programId, programs]);
  const programApprovals = useMemo(() => approvals.filter((item) => item.program_id === programId).sort((a, b) => a.gate_order - b.gate_order), [approvals, programId]);
  const pendingApproval = programApprovals.find((item) => item.status === "pending") ?? null;
  const selectedFlow = useMemo(() => {
    if (!program) {
      return null;
    }
    return (
      flows.find((item) => item.template_key === program.flow_template && item.status === "published") ??
      flows.find((item) => item.template_key === program.flow_template) ??
      null
    );
  }, [flows, program]);
  const timelineStages = useMemo(() => {
    if (!program) {
      return [];
    }
    return resolveAidlcStageLabels(program.flow_template, selectedFlow?.stages);
  }, [program, selectedFlow]);
  const approvedCount = useMemo(() => programApprovals.filter((item) => item.status === "approved").length, [programApprovals]);

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">プログラム詳細</h1>
            <p className="mt-1 text-sm text-muted-foreground">承認の流れ、成果物、現在のフェーズをまとめて確認できます。</p>
          </div>
          <Link href="/programs" className="text-sm text-muted-foreground underline-offset-4 hover:underline">一覧へ戻る</Link>
        </div>

        {programLoading ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">読み込み中...</CardContent></Card>
        ) : !program ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">プログラムが見つかりません。</CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{program.title}</CardTitle>
                    <CardDescription>{program.issue_identifier} ・ {statusLabel[program.current_phase] ?? program.current_phase}</CardDescription>
                  </div>
                  <Badge variant="outline">{statusLabel[program.status] ?? program.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm text-muted-foreground md:grid-cols-2 xl:grid-cols-4">
                <div>依頼内容: <span className="text-foreground">{program.request_text}</span></div>
                <div>対象リポジトリ: <span className="text-foreground">{program.repository || "未設定"}</span></div>
                <div>承認者: <span className="text-foreground">{program.approver_name ?? "未設定"}</span></div>
                <div>元タスク: <Link href={`/issues/${program.issue_id}`} className="underline-offset-4 hover:underline">{program.issue_identifier}</Link></div>
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">成果物の進行</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  完了 {program.completed_artifact_count} / 全体 {program.artifact_count}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">承認ゲート</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {programApprovals.filter((item) => item.status === "approved").length} / {programApprovals.length} 件完了
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">次に必要なこと</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  {pendingApproval ? `${pendingApproval.title} の判断` : "現在、承認待ちはありません。"}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">フェーズ進行</CardTitle>
                <CardDescription>
                  {selectedFlow ? `${selectedFlow.name} v${selectedFlow.version}` : "選択されたフロー"} に沿って進みます。
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {timelineStages.length === 0 ? (
                  <div className="text-sm text-muted-foreground">フロー定義がまだありません。</div>
                ) : (
                  <div className="grid gap-8 lg:grid-cols-[260px,minmax(0,1fr)]">
                    <ProgramPhaseStepper
                      templateKey={program.flow_template}
                      stageLabels={timelineStages}
                      currentPhase={program.current_phase}
                      programStatus={program.status}
                    />

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border p-4">
                        <div className="text-xs text-muted-foreground">いまのフェーズ</div>
                        <div className="mt-1 text-sm font-medium">{statusLabel[program.current_phase] ?? program.current_phase}</div>
                      </div>
                      <div className="rounded-xl border p-4">
                        <div className="text-xs text-muted-foreground">完了済み</div>
                        <div className="mt-1 text-sm font-medium">{approvedCount} フェーズ相当</div>
                      </div>
                      <div className="rounded-xl border p-4">
                        <div className="text-xs text-muted-foreground">次の判断</div>
                        <div className="mt-1 text-sm font-medium">{pendingApproval ? pendingApproval.title : "いまは不要"}</div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">承認の流れ</CardTitle>
                <CardDescription>人間はこの承認ゲートだけを判断します。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {approvalLoading ? (
                  <div className="text-sm text-muted-foreground">読み込み中...</div>
                ) : programApprovals.length === 0 ? (
                  <div className="text-sm text-muted-foreground">承認ステップはまだありません。</div>
                ) : (
                  programApprovals.map((approval) => (
                    <div key={approval.id} className="rounded-xl border p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-sm font-medium">{approval.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {approval.issue_identifier} ・ {statusLabel[approval.current_phase] ?? approval.current_phase}
                          </div>
                        </div>
                        <Badge variant="outline">{statusLabel[approval.status] ?? approval.status}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span>承認者 {approval.approver_name ?? "未設定"}</span>
                        {approval.requested_at ? <span>依頼 {new Date(approval.requested_at).toLocaleString("ja-JP")}</span> : null}
                        {approval.responded_at ? <span>応答 {new Date(approval.responded_at).toLocaleString("ja-JP")}</span> : null}
                      </div>
                      {approval.status === "pending" ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            onClick={() => approvalMutation.mutate({ id: approval.id, action: "approve" })}
                            disabled={approvalMutation.isPending}
                          >
                            承認する
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => approvalMutation.mutate({ id: approval.id, action: "reject" })}
                            disabled={approvalMutation.isPending}
                          >
                            差し戻す
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">成果物一覧</CardTitle>
                <CardDescription>このプログラムに紐づく成果物です。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {artifactLoading ? (
                  <div className="text-sm text-muted-foreground">読み込み中...</div>
                ) : artifacts.length === 0 ? (
                  <div className="text-sm text-muted-foreground">成果物はまだありません。</div>
                ) : (
                  artifacts.sort((a, b) => a.sort_order - b.sort_order).map((artifact) => (
                    <Link key={artifact.id} href={`/artifacts/${artifact.id}`} className="block rounded-xl border p-4 transition-colors hover:bg-accent/40">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-sm font-medium">{artifact.title}</div>
                          <div className="text-xs text-muted-foreground">{artifact.artifact_type}</div>
                        </div>
                        <Badge variant="outline">{statusLabel[artifact.status] ?? artifact.status}</Badge>
                      </div>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
