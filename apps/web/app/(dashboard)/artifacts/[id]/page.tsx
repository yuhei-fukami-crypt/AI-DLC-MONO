"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@philosykos/ui/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { artifactDetailOptions, useArtifactsWorkspaceId } from "@philosykos/core/artifacts/queries";

export default function ArtifactDetailPage() {
  const params = useParams<{ id: string }>();
  const wsId = useArtifactsWorkspaceId();
  const artifactId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data, isLoading } = useQuery(artifactDetailOptions(wsId, artifactId));

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">成果物詳細</h1>
            <p className="mt-1 text-sm text-muted-foreground">成果物の中身と、どの案件に属しているかを確認できます。</p>
          </div>
          <Link href="/artifacts" className="text-sm text-muted-foreground underline-offset-4 hover:underline">一覧へ戻る</Link>
        </div>

        {isLoading ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">読み込み中...</CardContent></Card>
        ) : !data ? (
          <Card><CardContent className="py-6 text-sm text-muted-foreground">成果物が見つかりません。</CardContent></Card>
        ) : (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{data.title}</CardTitle>
                    <CardDescription>{data.issue_identifier} ・ {data.current_phase}</CardDescription>
                  </div>
                  <Badge variant="outline">{data.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <div>案件: <Link href={`/issues/${data.issue_id}`} className="underline-offset-4 hover:underline">{data.program_title}</Link></div>
                <div>種類: {data.artifact_type}</div>
                <div>更新: {new Date(data.updated_at).toLocaleString("ja-JP")}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">内容</CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 p-4 text-sm leading-6">{data.content_md || "まだ内容は生成されていません。"}</pre>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
