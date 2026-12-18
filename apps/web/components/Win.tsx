import type { ReactNode } from "react";

type Tone = "desk" | "blue" | "violet" | "paper" | "lavender" | "yellow";

/** A bordered "terminal window" with a double-rule title bar. */
export function Win({
  title,
  titleId,
  aside,
  tone = "desk",
  as: Tag = "section",
  headingLevel = 2,
  className = "",
  style,
  children,
}: {
  title: ReactNode;
  titleId?: string;
  aside?: ReactNode;
  tone?: Tone;
  as?: "section" | "div" | "article";
  headingLevel?: 2 | 3 | null;
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  const lite = tone === "paper" || tone === "lavender";
  const H = headingLevel ? (`h${headingLevel}` as "h2" | "h3") : "span";
  return (
    <Tag
      className={`win ${tone !== "desk" ? `win--${tone}` : ""} ${lite ? "lite" : ""} ${className}`}
      aria-labelledby={Tag === "div" ? undefined : titleId}
      style={style}
    >
      <div className="bar">
        <span aria-hidden="true">[■]</span>
        <span className="rule" />
        <H id={titleId}>{title}</H>
        <span className="rule" />
        {aside != null && <span>{aside}</span>}
      </div>
      {children}
    </Tag>
  );
}
