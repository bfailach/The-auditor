"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { categoryLabel, type Lang, type LogLine } from "@auditor/core";
import { dict, localPath } from "@/lib/i18n";
import { Meter } from "./Meter";

interface Status {
  status: "queued" | "running" | "done" | "failed" | "cancelled";
  progress: number;
  stage: string | null;
  pagesDone: number;
  pagesTotal: number;
  log: LogLine[];
  partial: Record<string, number>;
  error: string | null;
}

const CATS = [
  ["security", "#FF9C9C"],
  ["accessibility", "#6FF0F0"],
  ["seo", "#B48CFF"],
  ["performance", "#FFE14D"],
] as const;

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function LiveProgress({ id, lang, initial }: { id: string; lang: Lang; initial: Status }) {
  const t = dict(lang).live;
  const router = useRouter();
  const [s, setS] = useState<Status>(initial);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    // Local to this run of the effect: React mounts effects twice in development, and a
    // flag that outlived the first run would leave the page without updates.
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stopped) return;
      try {
        const res = await fetch(`/api/audits/${id}?lang=${lang}`, { cache: "no-store" });
        if (res.ok) {
          const next = (await res.json()) as Status;
          setS(next);
          if (next.status !== "queued" && next.status !== "running") {
            stopped = true;
            router.refresh();
            return;
          }
        }
      } catch {}
      if (!stopped) timer = setTimeout(tick, 2000);
    };
    timer = setTimeout(tick, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, lang, router]);

  // Show the latest "run" line only while it is the newest line, so finished steps read as OK.
  const lines = s.log.filter((l, i) => l.status !== "run" || i === s.log.length - 1);
  const stageOrder = ["security", "accessibility", "seo", "performance"];
  const currentIdx = stageOrder.indexOf(s.stage ?? "");

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
        <div style={{ flex: "1 1 480px", minWidth: 0, display: "flex", flexDirection: "column", gap: 6, font: "400 13px/1.4 var(--mono)" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span id="pl">{s.status === "queued" ? t.waiting : t.progress}</span>
            <span style={{ color: "var(--yellow)" }}>{s.progress}%</span>
          </div>
          <div role="progressbar" aria-labelledby="pl" aria-valuenow={s.progress} aria-valuemin={0} aria-valuemax={100} className="meter" style={{ height: 18, padding: 3 }}>
            <div style={{ width: `${s.progress}%`, backgroundImage: "repeating-linear-gradient(90deg,#FFE14D 0 8px,transparent 8px 11px)" }} />
          </div>
        </div>
        <button
          type="button"
          className="btn"
          disabled={cancelling}
          onClick={async () => {
            setCancelling(true);
            setCancelError(null);
            const res = await fetch(`/api/audits/${id}?lang=${lang}`, { method: "DELETE" }).catch(() => null);
            if (res?.ok) return;
            setCancelling(false);
            const data = await res?.json().catch(() => null);
            setCancelError(data?.error ?? t.cancelFailed);
          }}
        >
          {cancelling ? t.cancelling : t.cancel}
        </button>
        {cancelError && <p className="form-error" role="alert">{cancelError}</p>}
      </div>

      <div className="row">
        <section className="win" aria-labelledby="log" style={{ flex: "3 1 620px", padding: "14px 20px 22px" }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span><span className="rule" /><h2 id="log">{t.log}</h2><span className="rule" /><span>{t.live}</span>
          </div>
          <ol className="log" aria-live="polite" aria-relevant="additions">
            {lines.length === 0 && (
              <li><span className="warn">[ .. ]</span><span>{t.waitingLong}</span><span /></li>
            )}
            {lines.map((l, i) => {
              const live = l.status === "run" && i === lines.length - 1;
              return (
                <li key={`${l.t}-${i}`} className={live ? "run" : ""}>
                  <span className={live ? "" : l.status} style={live ? { color: "var(--yellow)" } : undefined}>{t.tags[l.status]}</span>
                  <span>{l.text}{live && <span className="blink" aria-hidden="true">_</span>}</span>
                  <span style={{ color: live ? undefined : "var(--muted)" }}>{clock(l.t)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="win win--violet" aria-labelledby="mon" style={{ flex: "2 1 400px", padding: "14px 20px 22px" }}>
          <div className="bar">
            <span aria-hidden="true">[■]</span><span className="rule" /><h2 id="mon">{t.found}</h2><span className="rule" />
          </div>
          <ul style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 18, font: "400 14px/1.4 var(--mono)" }}>
            {CATS.map(([key, color]) => {
              const done = s.partial[key] != null;
              const running = !done && s.stage === key;
              const idx = stageOrder.indexOf(key);
              const width = done ? 100 : running && key === "accessibility" && s.pagesTotal ? (s.pagesDone / s.pagesTotal) * 100 : running ? 40 : 0;
              return (
                <li key={key} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <span>{categoryLabel(key, lang).toUpperCase()}</span>
                    <span style={{ color: done ? "var(--green)" : running ? "var(--yellow)" : undefined }}>
                      {done ? t.done(s.partial[key]!) : running ? t.running : idx < currentIdx ? t.skipped : t.queued}
                    </span>
                  </div>
                  <div style={{ ["--muted" as string]: "#D9D0F2" }}>
                    <Meter value={width} color={color} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <p className="mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
        {t.close} {localPath(lang, `/r/${id}`)}
      </p>
    </>
  );
}
