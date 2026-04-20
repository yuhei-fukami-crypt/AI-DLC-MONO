"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { memberListOptions } from "@philosykos/core/workspace/queries";
import { useWorkspaceId } from "@philosykos/core/hooks";
import { MembersTab } from "../settings/_components/members-tab";

export default function MembersPage() {
  const wsId = useWorkspaceId();
  const { data: members = [] } = useQuery(memberListOptions(wsId));

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">メンバー</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ワークスペースに参加している人と権限を確認し、各メンバーの活動ログを追跡します。
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">活動を見る</CardTitle>
            <CardDescription>メンバーを押すと、その人の最近の活動を確認できます。</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {members.map((member) => (
              <Link key={member.id} href={`/members/${member.user_id}`} className="rounded-lg border p-3 transition-colors hover:bg-accent/40">
                <div className="text-sm font-medium">{member.name}</div>
                <div className="text-xs text-muted-foreground">{member.email}</div>
                <div className="pt-1 text-xs text-muted-foreground">権限: {member.role}</div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <MembersTab />
      </div>
    </div>
  );
}
