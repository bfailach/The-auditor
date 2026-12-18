import { readFileSync, readdirSync } from "node:fs";

/**
 * Samples how much memory this audit really uses: the worker process plus every
 * Chromium process it started. Uses PSS (proportional set size) where the kernel
 * offers it, so memory shared between Chromium's processes is not counted twice.
 * Also reads the container's cgroup peak, which is what Cloud Run enforces.
 */
export class MemorySampler {
  private timer: NodeJS.Timeout | null = null;
  private stage = "start";
  peakTreeKb = 0;
  byStageKb: Record<string, number> = {};

  constructor(private intervalMs = 250) {}

  start() {
    this.sample();
    this.timer = setInterval(() => this.sample(), this.intervalMs);
    this.timer.unref();
  }

  setStage(stage: string) {
    this.stage = stage;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.sample();
  }

  report() {
    const mb = (kb: number) => Math.round(kb / 1024);
    const byStage: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.byStageKb)) byStage[k] = mb(v);
    return { peakTreeRssMb: mb(this.peakTreeKb), cgroupPeakMb: readCgroupPeakMb(), byStage };
  }

  private sample() {
    try {
      const kb = treeMemoryKb(process.pid);
      if (kb > this.peakTreeKb) this.peakTreeKb = kb;
      if (kb > (this.byStageKb[this.stage] ?? 0)) this.byStageKb[this.stage] = kb;
    } catch {
      // /proc is not available (e.g. macOS): leave the numbers at zero.
    }
  }
}

function descendants(root: number): number[] {
  const children = new Map<number, number[]>();
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const stat = readFileSync(`/proc/${name}/stat`, "utf8");
      // The command name is in parentheses and may contain spaces.
      const ppid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
      const list = children.get(ppid) ?? [];
      list.push(Number(name));
      children.set(ppid, list);
    } catch {
      // process exited between readdir and read
    }
  }
  const out = [root];
  for (let i = 0; i < out.length; i++) out.push(...(children.get(out[i]!) ?? []));
  return out;
}

function processKb(pid: number): number {
  try {
    const rollup = readFileSync(`/proc/${pid}/smaps_rollup`, "utf8");
    const m = rollup.match(/^Pss:\s+(\d+) kB/m);
    if (m) return Number(m[1]);
  } catch {}
  try {
    const status = readFileSync(`/proc/${pid}/status`, "utf8");
    const m = status.match(/^VmRSS:\s+(\d+) kB/m);
    if (m) return Number(m[1]);
  } catch {}
  return 0;
}

export function treeMemoryKb(root: number): number {
  return descendants(root).reduce((sum, pid) => sum + processKb(pid), 0);
}

function readCgroupPeakMb(): number | null {
  for (const p of ["/sys/fs/cgroup/memory.peak", "/sys/fs/cgroup/memory/memory.max_usage_in_bytes"]) {
    try {
      return Math.round(Number(readFileSync(p, "utf8").trim()) / 1024 / 1024);
    } catch {}
  }
  return null;
}
