import { spawn } from "node:child_process";
import path from "node:path";
import { config } from "./config";

/**
 * Starts the worker for one audit.
 * - "cloudrun": one execution of the Cloud Run job, with the audit id as its argument.
 * - "local": a background process on this machine (development).
 */
export async function launchAudit(id: string): Promise<void> {
  if (config.launcher === "cloudrun") return launchCloudRunJob(id);
  const workerDir = process.env.LOCAL_WORKER_DIR ?? path.resolve(process.cwd(), "../worker");
  const child = spawn(process.execPath, ["--import", "tsx", "src/main.ts", id], {
    cwd: workerDir,
    detached: true,
    stdio: "ignore",
    env: process.env,
  });
  child.unref();
}

async function launchCloudRunJob(id: string) {
  const { GoogleAuth } = await import("google-auth-library");
  const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
  const client = await auth.getClient();
  const name = `projects/${config.gcpProject}/locations/${config.gcpRegion}/jobs/${config.jobName}`;
  await client.request({
    url: `https://run.googleapis.com/v2/${name}:run`,
    method: "POST",
    data: { overrides: { containerOverrides: [{ args: [id] }], taskCount: 1 } },
  });
}
