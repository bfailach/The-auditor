"use client";
import { useId, useState, type ComponentProps } from "react";
import { Win } from "./Win";

/** A window that folds down to its title bar on phones. On wider screens it is always open. */
export function FoldWin({ title, className = "", children, ...rest }: ComponentProps<typeof Win>) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Win
      {...rest}
      className={`fold ${className}`}
      title={
        <>
          <span className="fold-title">{title}</span>
          <button type="button" className="fold-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
            {title}
          </button>
        </>
      }
    >
      <div id={id} className="fold-body" data-open={open}>{children}</div>
    </Win>
  );
}
