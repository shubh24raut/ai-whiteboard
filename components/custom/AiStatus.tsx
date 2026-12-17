"use client";

import * as React from "react";

import type { AiStatusText } from "@/lib/aiStatus";
import { cn } from "@/lib/utils";

/** News can come quicker than anyone can read it. */
const SHOW_FOR_MS = 1400;
/** This long without news, and a waiting line takes its place. */
const NEWS_LASTS_MS = 4500;
const LETTER_MS = 18;

/** Types its text out. Gone from the page for screen readers. */
export function Typed({ text }: { text: string }) {
  const [typed, setTyped] = React.useState(0);
  const letters = React.useMemo(() => [...text], [text]);

  React.useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startedAt = performance.now();
    const timer = setInterval(() => {
      // By the clock, so a busy page doesn't slow it down.
      const due = Math.ceil((performance.now() - startedAt) / LETTER_MS);
      const next = still ? letters.length : Math.min(due, letters.length);
      setTyped(next);
      if (next === letters.length) clearInterval(timer);
    }, LETTER_MS);
    return () => clearInterval(timer);
  }, [letters]);

  return (
    <span
      aria-hidden
      className={cn(
        "min-w-0 truncate bg-clip-text text-transparent",
        "bg-[linear-gradient(110deg,var(--muted-foreground)_35%,var(--foreground)_50%,var(--muted-foreground)_65%)] bg-[length:200%_100%]",
        "animate-[ai-shimmer_2.4s_linear_infinite] motion-reduce:animate-none",
        "motion-reduce:bg-none motion-reduce:text-muted-foreground",
      )}
    >
      {letters.slice(0, typed).join("")}
    </span>
  );
}

/**
 * One line that says what the AI is doing. It types out the latest `status`,
 * and goes through the `waiting` lines while there is no news.
 */
export function AiStatus({
  status,
  waiting,
  className,
  quiet,
}: {
  status: AiStatusText;
  waiting: string[];
  className?: string;
  /** Another AiStatus on the page already reads the news out. */
  quiet?: boolean;
}) {
  const [line, setLine] = React.useState(status.text);
  const [spoken, setSpoken] = React.useState(status.text);
  const latest = React.useRef(status.text);
  // Only whole stages are read out, not every shape.
  if (!status.detail && status.text !== spoken) setSpoken(status.text);

  React.useEffect(() => {
    latest.current = status.text;
  }, [status]);

  React.useEffect(() => {
    let shown = latest.current;
    let shownAt = Date.now();
    let turn = 0;
    const timer = setInterval(() => {
      const age = Date.now() - shownAt;
      if (latest.current !== shown && age >= SHOW_FOR_MS) {
        shown = latest.current;
        setLine(shown);
      } else if (waiting.length && age >= NEWS_LASTS_MS) {
        setLine(waiting[turn++ % waiting.length]);
      } else return;
      shownAt = Date.now();
    }, 200);
    return () => clearInterval(timer);
  }, [waiting]);

  return (
    <span className={cn("flex min-w-0 items-center text-sm", className)}>
      <Typed key={line} text={line} />
      {!quiet && (
        <span role="status" className="sr-only">
          {spoken}
        </span>
      )}
    </span>
  );
}
