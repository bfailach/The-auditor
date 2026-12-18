export function Meter({ value, color, label }: { value: number; color: string; label?: string }) {
  return (
    <div
      className="meter"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ ["--c" as string]: color }}
    >
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
