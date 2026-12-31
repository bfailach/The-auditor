"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Lang } from "@auditor/core";
import { dict, localPath } from "@/lib/i18n";

export function AuditForm({ lang, initialUrl = "", compact = false }: { lang: Lang; initialUrl?: string; compact?: boolean }) {
  const t = dict(lang).form;
  const router = useRouter();
  const [url, setUrl] = useState(initialUrl);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/audits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, lang }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t.failed);
        setBusy(false);
        return;
      }
      router.push(localPath(lang, data.report));
    } catch {
      setError(t.offline);
      setBusy(false);
    }
  }

  if (compact) {
    return (
      <form onSubmit={submit} style={{ display: "contents" }}>
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? t.starting : t.reaudit}
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <label htmlFor="url" className="field-label">{t.label}</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <input
          id="url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="url"
          placeholder={t.placeholder}
          aria-describedby="url-help"
          aria-invalid={error ? true : undefined}
          aria-errormessage={error ? "url-error" : undefined}
          required
          className="url-input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="submit" className="btn btn--primary" style={{ minHeight: "var(--field-height, 52px)" }} disabled={busy}>
          {busy ? t.starting : t.run}
        </button>
      </div>
      <p id="url-help" className="mono" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
        {t.help}
      </p>
      {error && <p id="url-error" className="form-error" role="alert">{error}</p>}
    </form>
  );
}
