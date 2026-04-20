"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { memberListOptions } from "@philosykos/core/workspace/queries";
import { memberActivityOptions, useMembersWorkspaceId } from "@philosykos/core/members/queries";

export default function MemberDetailPage() {
  const params = useParams<{ id: string }>();
  const wsId = useMembersWorkspaceId();
  const memberId = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: members = [] } = useQuery(memberListOptions(wsId));
  const { data: activity = [], isLoading } = useQuery(memberActivityOptions(wsId, memberId));
  const member = members.find((item) => item.user_id === memberId || item.id === memberId) ?? null;

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">メンバーの活動</h1>
            <p className="mt-1 text-sm text-muted-foreground">このメンバーの最近の更新、コメント、進行への関与を確認できます。</p>
          </div>
          <Link href="/members" className="text-sm text-muted-foreground underline-offset-4 hover:underline">一覧へ戻る</Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{member?.name ?? "メンバー"}</CardTitle>
            <CardDescription>{member?.email ?? ""}</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            権限: {member?.role ?? "不明"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">最近の活動</CardTitle>
            <CardDescription>最新 50 件を表示します。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="text-sm text-muted-foreground">読み込み中...</div>
            ) : activity.length === 0 ? (
              <div className="text-sm text-muted-foreground">まだ活動はありません。</div>
            ) : (
              activity.map((entry) => (
                <Link key={`${entry.type}-${entry.id}`} href={`/issues/${entry.issue_id}`} className="block rounded-lg border p-3 transition-colors hover:bg-accent/40">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{entry.issue_identifier}</span>
                        <span>・</span>
                        <span>{new Date(entry.created_at).toLocaleString("ja-JP")}</span>
                      </div>
                      <div className="text-sm font-medium">{entry.issue_title}</div>
                      <div className="text-xs text-muted-foreground">{entry.type === "activity" ? entry.action : entry.content}</div>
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
