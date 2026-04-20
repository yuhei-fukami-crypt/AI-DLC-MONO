"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@philosykos/ui/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { Sparkles, ShieldCheck, FileStack, ArrowRight } from "lucide-react";
import { programListOptions, useProgramsWorkspaceId } from "@philosykos/core/programs/queries";

const statusLabel: Record<string, string> = {
  pending: "承認待ち",
  queued: "待機中",
  approved: "承認済み",
  rejected: "差し戻し",
  done: "完了",
  in_progress: "進行中",
  needs_revision: "修正待ち",
  research: "調査中",
  definition: "要件整理中",
  construction: "実装中",
  delivery: "納品準備中",
  completed: "完了",
  planning: "計画中",
};

export default function ProgramsPage() {
  const wsId = useProgramsWorkspaceId();
  const { data: programs = [], isLoading } = useQuery(programListOptions(wsId));

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">プログラム</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              この画面では、AI-DLC の進行を横断的に確認できます。案件単位の確認は Projects から行えます。
            </p>
          </div>
          <Badge variant="secondary" className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            AI 主導・人が判断
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">これから作るもの</CardTitle>
              <CardDescription>AI-DLC プログラムは、通常タスクとは別にここから追跡できます。</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              タスク作成で「AI-DLC Program」を選ぶと、調査、要件、設計、実装、品質確認、納品までの流れが自動で組み立てられます。
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">人間の役割</CardTitle>
              <CardDescription>人間は承認ゲートに集中します。</CardDescription>
            </CardHeader>
            <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              承認、差し戻し、中止だけを判断し、実行そのものは AI とランタイムに任せます。
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">成果物の見え方</CardTitle>
              <CardDescription>各フェーズで成果物が蓄積されます。</CardDescription>
            </CardHeader>
            <CardContent className="flex items-start gap-2 text-sm text-muted-foreground">
              <FileStack className="mt-0.5 h-4 w-4 shrink-0" />
              調査、競合分析、市場分析、要件、ユーザーストーリー、設計、QA、納品物を確認できます。
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI-DLC Program 一覧</CardTitle>
              <CardDescription>全案件をまたいでプログラムだけを確認したい時に利用する補助画面です。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="text-sm text-muted-foreground">読み込み中...</div>
            ) : programs.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                プログラムはまだありません。タスク作成で「AI-DLC Program」を選択すると、ここに表示されます。
              </div>
            ) : (
              programs.map((program) => (
                <Link
                  key={program.id}
                  href={`/programs/${program.id}`}
                  className="block rounded-xl border p-4 transition-colors hover:bg-accent/40"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{program.issue_identifier}</span>
                        <span>・</span>
                        <span>{statusLabel[program.current_phase] ?? program.current_phase}</span>
                      </div>
                      <div className="text-sm font-medium">{program.title}</div>
                      <p className="line-clamp-2 text-sm text-muted-foreground">{program.request_text}</p>
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                        <span>成果物 {program.completed_artifact_count}/{program.artifact_count}</span>
                        {program.approver_name ? <span>承認者 {program.approver_name}</span> : null}
                        {program.repository ? <span className="truncate">{program.repository}</span> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{statusLabel[program.status] ?? program.status}</Badge>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
