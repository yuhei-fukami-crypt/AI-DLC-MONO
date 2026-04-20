"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@philosykos/ui/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { FileSearch, FileStack, ClipboardCheck, Rocket, ArrowRight } from "lucide-react";
import { artifactListOptions, useArtifactsWorkspaceId } from "@philosykos/core/artifacts/queries";
import { programListOptions } from "@philosykos/core/programs/queries";
import { flowListOptions } from "@philosykos/core/flows/queries";
import { ProgramPhaseStepper, resolveAidlcStageLabels } from "@/features/aidlc/components/program-phase-stepper";

const artifactMeta: Record<string, { label: string; icon: typeof FileSearch }> = {
  research: { label: "調査", icon: FileSearch },
  competitor_analysis: { label: "競合分析", icon: FileSearch },
  market_analysis: { label: "市場分析", icon: FileSearch },
  requirements: { label: "要件定義", icon: FileStack },
  user_stories: { label: "ユーザーストーリー", icon: FileStack },
  blueprint: { label: "設計", icon: FileStack },
  qa_report: { label: "品質確認", icon: ClipboardCheck },
  handoff: { label: "納品", icon: Rocket },
};

const statusLabel: Record<string, string> = {
  queued: "待機中",
  in_progress: "進行中",
  done: "完了",
  approved: "承認済み",
  completed: "完了",
  planning: "計画中",
  construction: "実装中",
  delivery: "納品準備中",
  research: "調査中",
  definition: "定義中",
};

export default function ArtifactsPage() {
  const wsId = useArtifactsWorkspaceId();
  const { data: artifacts = [], isLoading } = useQuery(artifactListOptions(wsId));
  const { data: programs = [] } = useQuery(programListOptions(wsId));
  const { data: flows = [] } = useQuery(flowListOptions(wsId));

  const programMap = useMemo(() => new Map(programs.map((program) => [program.id, program])), [programs]);

  const groupedPrograms = useMemo(() => {
    const map = new Map<string, typeof artifacts>();
    for (const artifact of artifacts) {
      const current = map.get(artifact.program_id) ?? [];
      current.push(artifact);
      map.set(artifact.program_id, current);
    }

    return Array.from(map.entries())
      .map(([programId, items]) => {
        const program = programMap.get(programId);
        const selectedFlow = program
          ? (
              flows.find((item) => item.template_key === program.flow_template && item.status === "published") ??
              flows.find((item) => item.template_key === program.flow_template) ??
              null
            )
          : null;

        return {
          programId,
          program,
          items: [...items].sort((a, b) => a.sort_order - b.sort_order),
          stageLabels: resolveAidlcStageLabels(program?.flow_template ?? "standard-aidlc", selectedFlow?.stages),
          lastUpdated: Math.max(...items.map((item) => new Date(item.updated_at).getTime())),
        };
      })
      .sort((a, b) => b.lastUpdated - a.lastUpdated);
  }, [artifacts, flows, programMap]);

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">成果物</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            この画面では、成果物を横断的に確認できます。案件ごとの確認は Projects から行えます。
          </p>
        </div>

        {isLoading ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">読み込み中...</CardContent></Card>
        ) : groupedPrograms.length === 0 ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">まだ成果物はありません。AI-DLC Program を作成すると、ここにプロジェクト単位で並びます。</CardContent></Card>
        ) : (
          <div className="space-y-5">
            {groupedPrograms.map(({ programId, program, items, stageLabels }) => {
              const currentPhase = program?.current_phase ?? items[0]?.current_phase ?? "research";
              const currentTitle = program?.title ?? items[0]?.program_title ?? "未命名プロジェクト";
              const issueIdentifier = program?.issue_identifier ?? items[0]?.issue_identifier ?? "Program";

              return (
              <Card key={programId} className="overflow-hidden">
                <CardHeader className="border-b bg-muted/20">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{issueIdentifier}</span>
                        <span>・</span>
                        <span>{statusLabel[currentPhase] ?? currentPhase}</span>
                      </div>
                      <CardTitle className="mt-1 text-lg">{currentTitle}</CardTitle>
                      <CardDescription className="mt-1">
                        {program?.repository ? `対象リポジトリ: ${program.repository}` : "リポジトリが未接続でも、進行状況と成果物はここでまとめて確認できます。"}
                      </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{statusLabel[program?.status ?? ""] ?? program?.status ?? "進行中"}</Badge>
                      <Badge variant="secondary">{items.filter((item) => item.status === "done").length} / {items.length} 完了</Badge>
                      <Link href={`/programs/${programId}`} className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground">
                        プロジェクトを見る
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="grid gap-8 p-6 lg:grid-cols-[260px,minmax(0,1fr)]">
                  <div className="border-b pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6">
                    <div className="mb-3 text-sm font-medium">進行プロセス</div>
                    <ProgramPhaseStepper
                      templateKey={program?.flow_template ?? "standard-aidlc"}
                      stageLabels={stageLabels}
                      currentPhase={currentPhase}
                      programStatus={program?.status ?? "planning"}
                    />
                  </div>

                  <div className="space-y-3">
                    <div className="text-sm font-medium">このプロジェクトの成果物</div>
                    <div className="grid gap-3 xl:grid-cols-2">
                      {items.map((item) => {
                        const meta = artifactMeta[item.artifact_type] ?? { label: item.artifact_type, icon: FileStack };
                        const Icon = meta.icon;

                        return (
                          <Link key={item.id} href={`/artifacts/${item.id}`} className="block rounded-xl border p-4 transition-colors hover:bg-accent/40">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Icon className="h-3.5 w-3.5" />
                                  <span>{meta.label}</span>
                                </div>
                                <div className="mt-1 text-sm font-medium">{item.title}</div>
                                <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                  {item.content_md.replace(/^#+\s*/gm, "").slice(0, 120)}
                                </div>
                              </div>
                              <Badge variant="outline">{statusLabel[item.status] ?? item.status}</Badge>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
