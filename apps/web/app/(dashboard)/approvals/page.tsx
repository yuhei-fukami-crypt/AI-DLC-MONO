"use client";

import Link from "next/link";
import { Inbox, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import { Button } from "@philosykos/ui/components/ui/button";

export default function ApprovalsPage() {
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <Card className="border-sky-200/70 bg-sky-50/70">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/10 text-sky-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>承認は受信トレイに集約しています</CardTitle>
                <CardDescription>
                  人が判断する項目は受信トレイに集約し、通常通知と同じ流れで確認できるようにしています。
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <Link href="/inbox">
              <Button>
                <Inbox className="mr-2 h-4 w-4" />
                受信トレイで確認する
              </Button>
            </Link>
            <p className="text-sm text-muted-foreground">
              案件全体の進行や成果物は Projects から確認できます。この画面は補助ページとして残しています。
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
