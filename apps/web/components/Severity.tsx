import { severityLabel, type Lang, type Severity } from "@auditor/core";

export const SEV_SHAPE: Record<Severity, string> = { critical: "▲", serious: "◆", minor: "●" };

export function SeverityTag({ severity, lang }: { severity: Severity; lang: Lang }) {
  return (
    <span className={`sev sev--${severity}`}>
      <span aria-hidden="true">{SEV_SHAPE[severity]}</span>
      {severityLabel(severity, lang).toUpperCase()}
    </span>
  );
}
