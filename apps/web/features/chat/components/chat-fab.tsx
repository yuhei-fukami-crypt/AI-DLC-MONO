"use client";

import { useChatStore } from "../store";

export function ChatFab() {
  const isOpen = useChatStore((s) => s.isOpen);
  const toggle = useChatStore((s) => s.toggle);

  if (isOpen) return null;

  return (
    <button
      onClick={toggle}
      className="fixed bottom-4 right-4 z-50 rounded-full border bg-background px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      Philosykos に相談
    </button>
  );
}
