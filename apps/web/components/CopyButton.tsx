"use client";
import { useState } from "react";

export function CopyButton({ text, label, className = "btn" }: { text: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  const value = text.startsWith("/") && typeof window !== "undefined" ? window.location.origin + text : text;
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {}
      }}
    >
      {done ? "Copied ✓" : label}
      <span className="sr-only" aria-live="polite">{done ? "Copied to clipboard" : ""}</span>
    </button>
  );
}
