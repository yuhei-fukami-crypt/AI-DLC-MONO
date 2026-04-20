"use client";

import { Check } from "lucide-react";
import { cn } from "@philosykos/ui/lib/utils";

const fallbackStageLabelsByTemplateKey: Record<string, string[]> = {
  "standard-aidlc": ["調査と整理", "要件", "設計", "実装", "品質確認", "納品"],
  "fast-aidlc": ["調査", "設計", "実装", "品質確認", "納品"],
  "research-heavy-aidlc": ["調査", "競合分析", "市場分析", "要件", "設計", "実装", "品質確認", "納品"],
};

function findStageIndex(stageLabels: string[], matcher: (label: string) => boolean, fallback: number) {
  const index = stageLabels.findIndex((label) => matcher(label));
  return index >= 0 ? index : Math.min(fallback, Math.max(stageLabels.length - 1, 0));
}

export function resolveAidlcStageLabels(templateKey: string, stageLabels?: string[]) {
  if (stageLabels?.length) {
    return stageLabels;
  }
  return fallbackStageLabelsByTemplateKey[templateKey] ?? ["調査", "要件", "設計", "実装", "品質確認", "納品"];
}

export function getAidlcActiveStageIndex(stageLabels: string[], currentPhase: string, programStatus: string) {
  if (!stageLabels.length) {
    return -1;
  }
  if (programStatus === "completed") {
    return stageLabels.length;
  }

  switch (currentPhase) {
    case "research":
      return findStageIndex(stageLabels, (label) => /調査|競合|市場/.test(label), 0);
    case "definition":
      return findStageIndex(stageLabels, (label) => /要件|ストーリー|定義/.test(label), 1);
    case "construction":
      return findStageIndex(stageLabels, (label) => /実装/.test(label), Math.max(stageLabels.length - 3, 0));
    case "delivery":
      return findStageIndex(stageLabels, (label) => /納品/.test(label), stageLabels.length - 1);
    default:
      return 0;
  }
}

export function ProgramPhaseStepper({
  templateKey,
  stageLabels,
  currentPhase,
  programStatus,
  compact = false,
}: {
  templateKey: string;
  stageLabels?: string[];
  currentPhase: string;
  programStatus: string;
  compact?: boolean;
}) {
  const labels = resolveAidlcStageLabels(templateKey, stageLabels);
  const activeStageIndex = getAidlcActiveStageIndex(labels, currentPhase, programStatus);

  return (
    <ol className={cn("space-y-0", compact ? "max-w-[220px]" : "max-w-[240px]")}>
      {labels.map((label, index) => {
        const isDone = programStatus === "completed" || index < activeStageIndex;
        const isActive = programStatus !== "completed" && index === activeStageIndex;
        const stateLabel = isDone ? "完了" : isActive ? (programStatus === "needs_revision" ? "差し戻し中" : "進行中") : "待機中";

        return (
          <li key={`${label}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
            <div className="relative flex w-8 shrink-0 justify-center">
              {index < labels.length - 1 ? (
                <div className={cn("absolute top-8 bottom-0 w-px", isDone || isActive ? "bg-sky-400" : "bg-border")} />
              ) : null}
              <div
                className={cn(
                  "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold",
                  isDone && "border-sky-500 bg-sky-500 text-white",
                  isActive && "border-sky-500 bg-white text-sky-600 shadow-sm",
                  !isDone && !isActive && "border-border bg-muted text-muted-foreground",
                )}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </div>
            </div>

            <div className="min-w-0 pb-1">
              <div className={cn("text-sm font-medium", isDone || isActive ? "text-foreground" : "text-muted-foreground")}>
                {label}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{stateLabel}</div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
