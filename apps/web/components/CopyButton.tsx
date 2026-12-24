"use client";
import { useState } from "react";

export function CopyButton({ text, label, className = "btn" }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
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
      {state === "done" ? "Copied ✓" : state === "failed" ? "Couldn't copy" : label}
      <span className="sr-only" aria-live="polite">{state === "done" ? "Copied to clipboard" : state === "failed" ? "Couldn't copy. Select the text and copy it by hand." : ""}</span>
    </button>
  );
}
