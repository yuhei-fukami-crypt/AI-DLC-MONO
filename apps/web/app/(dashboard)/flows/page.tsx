"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@philosykos/ui/components/ui/badge";
import { Button } from "@philosykos/ui/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@philosykos/ui/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@philosykos/ui/components/ui/dialog";
import { Input } from "@philosykos/ui/components/ui/input";
import { Label } from "@philosykos/ui/components/ui/label";
import { Switch } from "@philosykos/ui/components/ui/switch";
import { Textarea } from "@philosykos/ui/components/ui/textarea";
import { GitBranch, Pencil, Plus, ShieldAlert, Upload, WandSparkles } from "lucide-react";
import { useCreateFlow, usePublishFlow, useUpdateFlow } from "@philosykos/core/flows/mutations";
import { flowListOptions, useFlowsWorkspaceId } from "@philosykos/core/flows/queries";
import type { AidlcFlowTemplate } from "@philosykos/core/types";

function FlowEditorDialog({
  open,
  onOpenChange,
  initialFlow,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFlow?: AidlcFlowTemplate | null;
}) {
  const createFlow = useCreateFlow();
  const updateFlow = useUpdateFlow();
  const isEditing = !!initialFlow;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [stagesText, setStagesText] = useState("");
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    setName(initialFlow?.name ?? "");
    setDescription(initialFlow?.description ?? "");
    setStagesText((initialFlow?.stages ?? []).join("\n"));
    setIsDefault(initialFlow?.is_default ?? false);
  }, [initialFlow, open]);

  const handleSave = async () => {
    const stages = stagesText
      .split(/\n|,/)
      .map((item) => item.trim())
      .filter(Boolean);

    if (!name.trim() || stages.length === 0) {
      toast.error("名前とステージを入力してください");
      return;
    }

    try {
      if (isEditing && initialFlow) {
        await updateFlow.mutateAsync({
          id: initialFlow.id,
          data: { name: name.trim(), description: description.trim(), stages },
        });
        toast.success(initialFlow.status === "published" ? "新しい下書き版を作成しました" : "フローを更新しました");
      } else {
        await createFlow.mutateAsync({
          name: name.trim(),
          description: description.trim(),
          stages,
          is_default: isDefault,
        });
        toast.success("フローを作成しました");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "フローの保存に失敗しました");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? "フローを編集" : "フローを作成"}</DialogTitle>
          <DialogDescription>公開済みフローを編集すると、新しい draft version を作成します。</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="flow-name">名前</Label>
            <Input id="flow-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="例: 標準 AI-DLC" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="flow-description">説明</Label>
            <Textarea
              id="flow-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="このフローが向いている案件を説明します"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="flow-stages">ステージ</Label>
            <Textarea
              id="flow-stages"
              value={stagesText}
              onChange={(e) => setStagesText(e.target.value)}
              placeholder={"調査\n要件\n設計\n実装\n品質確認\n納品"}
              rows={6}
            />
            <p className="text-xs text-muted-foreground">改行またはカンマ区切りで入力します。</p>
          </div>

          {!isEditing ? (
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="text-sm font-medium">既定フローにする</div>
                <div className="text-xs text-muted-foreground">新しい案件で優先表示するフローにします。</div>
              </div>
              <Switch checked={isDefault} onCheckedChange={setIsDefault} />
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            閉じる
          </Button>
          <Button onClick={handleSave} disabled={createFlow.isPending || updateFlow.isPending}>
            保存する
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function FlowsPage() {
  const wsId = useFlowsWorkspaceId();
  const { data: flows = [], isLoading } = useQuery(flowListOptions(wsId));
  const publishFlow = usePublishFlow();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingFlow, setEditingFlow] = useState<AidlcFlowTemplate | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, AidlcFlowTemplate[]>();
    for (const flow of flows) {
      const current = map.get(flow.template_key) ?? [];
      current.push(flow);
      map.set(flow.template_key, current);
    }
    return Array.from(map.values());
  }, [flows]);

  const handlePublish = async (flow: AidlcFlowTemplate) => {
    try {
      await publishFlow.mutateAsync({ id: flow.id, makeDefault: true });
      toast.success("フローを公開しました");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "フローの公開に失敗しました");
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">フロー</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              ワークスペースごとの AI-DLC フローを管理します。公開した版だけが新しい案件に適用されます。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5">
              <GitBranch className="h-3.5 w-3.5" />
              Versioned
            </Badge>
            <Button
              size="sm"
              onClick={() => {
                setEditingFlow(null);
                setEditorOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              新しいフロー
            </Button>
          </div>
        </div>

        {isLoading ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">読み込み中...</CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {grouped.map((versions) => {
              const latest = versions[0];
              if (!latest) {
                return null;
              }

              return (
                <Card key={latest.template_key}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-2 text-base">
                      <span>{latest.name}</span>
                      <div className="flex items-center gap-2">
                        {versions.some((item) => item.is_default) ? <Badge>既定</Badge> : <Badge variant="outline">選択可</Badge>}
                        <Badge variant="outline">{latest.template_key}</Badge>
                      </div>
                    </CardTitle>
                    <CardDescription>{latest.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm text-muted-foreground">
                    <div className="flex flex-wrap gap-2">
                      {latest.stages.map((stage) => (
                        <Badge key={stage} variant="secondary">
                          {stage}
                        </Badge>
                      ))}
                    </div>

                    <div className="space-y-2 rounded-lg border p-3">
                      <div className="text-xs font-medium text-foreground">バージョン</div>
                      <div className="space-y-2">
                        {versions.map((flow) => (
                          <div key={flow.id} className="flex items-center justify-between gap-3 rounded-md border p-2">
                            <div className="min-w-0">
                              <div className="text-sm font-medium">v{flow.version}</div>
                              <div className="text-xs text-muted-foreground">
                                {flow.status}
                                {flow.is_default ? " ・ 既定" : ""}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingFlow(flow);
                                  setEditorOpen(true);
                                }}
                              >
                                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                編集
                              </Button>
                              {flow.status !== "published" ? (
                                <Button size="sm" onClick={() => handlePublish(flow)} disabled={publishFlow.isPending}>
                                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                                  公開
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4" />
              運用ルール
            </CardTitle>
            <CardDescription>フローは安全に編集できるように version 管理されます。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <WandSparkles className="h-4 w-4" />進行中の案件は作成時の version を固定します。
            </div>
            <div className="flex items-center gap-2">
              <WandSparkles className="h-4 w-4" />公開すると、次の案件からそのフローが使われます。
            </div>
            <div className="flex items-center gap-2">
              <WandSparkles className="h-4 w-4" />公開済みを編集すると新しい draft version を作成します。
            </div>
          </CardContent>
        </Card>
      </div>

      <FlowEditorDialog open={editorOpen} onOpenChange={setEditorOpen} initialFlow={editingFlow} />
    </div>
  );
}
