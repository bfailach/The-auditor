"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AuditForm({ initialUrl = "", compact = false }: { initialUrl?: string; compact?: boolean }) {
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
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        setBusy(false);
        return;
      }
      router.push(data.report);
    } catch {
      setError("Couldn't reach the auditor. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (compact) {
    return (
      <form onSubmit={submit} style={{ display: "contents" }}>
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? "Starting…" : "Re-audit now ▸"}
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <label htmlFor="url" className="field-label">WEBSITE ADDRESS</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <input
          id="url"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="url"
          placeholder="https://your-site.com"
          aria-describedby="url-help"
          aria-invalid={error ? true : undefined}
          aria-errormessage={error ? "url-error" : undefined}
          required
          className="url-input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button type="submit" className="btn btn--primary" style={{ minHeight: "var(--field-height, 52px)" }} disabled={busy}>
          {busy ? "Starting…" : "Run audit ▸"}
        </button>
      </div>
      <p id="url-help" className="mono" style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>
        Public sites only. Home page plus up to 10 linked pages. Takes about a minute.
      </p>
      {error && <p id="url-error" className="form-error" role="alert">{error}</p>}
    </form>
  );
}
