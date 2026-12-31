"use client";
import { useState } from "react";
import type { Lang } from "@auditor/core";
import { dict } from "@/lib/i18n";

export function CopyButton({ text, label, lang, className = "btn" }: { text: string; label: string; lang: Lang; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const t = dict(lang).copy;
  const value = text.startsWith("/") && typeof window !== "undefined" ? window.location.origin + text : text;
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("done");
        } catch {
          setState("failed"); // no clipboard permission, or not a secure page
        }
        setTimeout(() => setState("idle"), 2500);
      }}
    >
      {state === "done" ? t.done : state === "failed" ? t.failed : label}
      <span className="sr-only" aria-live="polite">{state === "done" ? t.doneLong : state === "failed" ? t.failedLong : ""}</span>
    </button>
  );
}
