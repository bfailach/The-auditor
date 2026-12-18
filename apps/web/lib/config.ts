const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export const config = {
  perVisitorPerHour: num(process.env.RATE_LIMIT_PER_VISITOR_HOUR, 3),
  sitePerDay: num(process.env.RATE_LIMIT_SITE_DAY, 50),
  maxRunning: num(process.env.MAX_RUNNING_AUDITS, 3),
  launcher: (process.env.AUDIT_LAUNCHER ?? "local") as "local" | "cloudrun",
  gcpProject: process.env.GCP_PROJECT_ID ?? "the-auditor-518100",
  gcpRegion: process.env.GCP_REGION ?? "us-central1",
  jobName: process.env.AUDIT_JOB_NAME ?? "audit-worker",
  allowPrivate: process.env.AUDITOR_UNSAFE_ALLOW_PRIVATE === "1",
};
