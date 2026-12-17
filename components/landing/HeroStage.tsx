"use client";

import * as React from "react";
import { Pause, Play, Sparkles } from "lucide-react";

import { Typed } from "@/components/custom/AiStatus";
import { ITEM_MS, nameOf } from "@/components/landing/ink";
import { InkDiagram } from "@/components/landing/InkDiagram";
import { EXAMPLES } from "@/components/landing/scenes";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

const TICK_MS = 50;
const PROMPT_AT = 300;
const PROMPT_LETTER_MS = 38;
const DRAW_AT = 3000;
const DOC_LETTER_MS = 22;
/** How long the finished example stays. */
const REST_MS = 5000;
/** Long enough to read one message before the next. */
const NEWS_MS = 1200;

/** Text that fills in up to `shown` letters, and never moves the layout. */
function Writing({ text, shown }: { text: string; shown: number }) {
  const at = Math.max(0, Math.min(shown, text.length));
  return (
    <>
      {text.slice(0, at)}
      <span className="opacity-0">{text.slice(at)}</span>
    </>
  );
}

/** One idea becoming a diagram and a doc, over and over. */
export function HeroStage() {
  const reduced = useReducedMotion();
  const [{ index, t, run }, setShow] = React.useState({
    ...{ index: 0, t: 0, run: 0 },
  });
  const [paused, setPaused] = React.useState(false);
  const [visible, setVisible] = React.useState(true);
  const ref = React.useRef<HTMLDivElement>(null);

  const { prompt, scene, doc } = EXAMPLES[index];
  const docAt = DRAW_AT + scene.items.length * ITEM_MS + 700;
  const blocks = [doc.title, doc.goal, ...doc.list];
  const docMs = blocks.join("").length * DOC_LETTER_MS;
  const doneAt = docAt + docMs;
  const now = reduced ? doneAt : t;
  const running = !paused && visible && !reduced;

  React.useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () =>
        setShow((show) =>
          show.t < doneAt + REST_MS
            ? { ...show, t: show.t + TICK_MS }
            : {
                index: (show.index + 1) % EXAMPLES.length,
                ...{ t: 0, run: show.run + 1 },
              },
        ),
      TICK_MS,
    );
    return () => clearInterval(timer);
  }, [running, doneAt]);

  function pick(next: number) {
    setShow((show) => ({ index: next, t: 0, run: show.run + 1 }));
    setPaused(false);
  }

  let status = "Waiting for an idea…";
  if (now >= doneAt) status = "Done. It's all yours to edit.";
  else if (now >= docAt) status = `Writing ${doc.title}…`;
  else if (now >= DRAW_AT) {
    const since = Math.floor((now - DRAW_AT) / NEWS_MS) * NEWS_MS;
    const drawn = scene.items.slice(0, Math.floor(since / ITEM_MS) + 1);
    status = `Adding ${drawn.map(nameOf).filter(Boolean).at(-1)}…`;
  } else if (now >= DRAW_AT - 1000) status = "Thinking it through…";

  const typed = Math.floor((now - PROMPT_AT) / PROMPT_LETTER_MS);
  const typing = typed < prompt.length;
  const written = Math.floor((now - docAt) / DOC_LETTER_MS);
  const before = blocks.map((_, i) => blocks.slice(0, i).join("").length);

  return (
    <div ref={ref}>
      <div
        role="img"
        aria-label={`Example: from "${prompt}", AI draws a diagram and writes a doc called ${doc.title}.`}
        data-paused={!running}
        className="overflow-hidden rounded-2xl border bg-card shadow-[0_24px_70px_-30px_color-mix(in_oklab,var(--ink-accent)_55%,transparent)]"
      >
        <div className="flex items-center gap-3 border-b px-4 py-3.5 sm:px-5">
          <Sparkles className="size-4 shrink-0 text-(--ink-accent)" />
          <p className="min-w-0 text-sm font-medium sm:text-base">
            {prompt.slice(0, Math.max(0, typed))}
            <span
              className={cn(
                "ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[0.2em] bg-(--ink-accent)",
                !typing && "animate-pulse motion-reduce:hidden",
              )}
            />
            <span className="opacity-0">
              {prompt.slice(Math.max(0, typed))}
            </span>
          </p>
        </div>

        <div className="grid sm:grid-cols-[1fr_13rem]">
          <div className="bg-[radial-gradient(color-mix(in_oklab,var(--foreground)_11%,transparent)_1px,transparent_1.2px)] bg-[length:20px_20px] p-2 sm:p-4">
            <InkDiagram key={run} scene={scene} startMs={DRAW_AT} />
          </div>
          <div className="border-t p-5 text-[0.8125rem] leading-relaxed sm:border-t-0 sm:border-l">
            <p className="font-heading text-lg leading-snug font-bold">
              <Writing text={blocks[0]} shown={written} />
            </p>
            <p className="mt-3 text-muted-foreground">
              <Writing text={blocks[1]} shown={written - before[1]} />
            </p>
            <ul className="mt-4 space-y-2.5">
              {doc.list.map((item, i) => {
                const shown = written - before[i + 2];
                return (
                  <li key={item} className="flex gap-2">
                    <span
                      className={cn(
                        "mt-[0.2em] size-3.5 shrink-0 rounded-[4px] border border-foreground/40 transition-opacity",
                        shown <= 0 && "opacity-0",
                      )}
                    />
                    <span>
                      <Writing text={item} shown={shown} />
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="flex h-11 items-center border-t px-4 text-sm sm:px-5">
          <Typed key={status} text={status} />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <div role="group" aria-label="Examples" className="flex gap-1.5">
          {EXAMPLES.map(({ name }, i) => (
            <button
              key={name}
              type="button"
              aria-pressed={i === index}
              onClick={() => pick(i)}
              className="min-h-9 rounded-full border border-transparent px-3.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-border aria-pressed:bg-card aria-pressed:text-foreground max-md:min-h-11"
            >
              {name}
            </button>
          ))}
        </div>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? "Play the example" : "Pause the example"}
            className="ml-auto grid size-9 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 max-md:size-11"
          >
            {paused ? (
              <Play className="size-4" />
            ) : (
              <Pause className="size-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
