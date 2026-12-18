import type { Severity } from "@auditor/core";

export const SEV_SHAPE: Record<Severity, string> = { critical: "▲", serious: "◆", minor: "●" };

export function SeverityTag({ severity }: { severity: Severity }) {
  return (
    <span className={`sev sev--${severity}`}>
      <span aria-hidden="true">{SEV_SHAPE[severity]}</span>
      {severity.toUpperCase()}
    </span>
  );
}
