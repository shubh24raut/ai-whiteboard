"use client";

import "./ink.css";

import * as React from "react";

/** Whiteboard dots that light up around the pointer. Fills its parent. */
export function DotField() {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const field = ref.current!;
    const area = field.parentElement!;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const box = field.getBoundingClientRect();
      field.style.setProperty("--x", `${e.clientX - box.left}px`);
      field.style.setProperty("--y", `${e.clientY - box.top}px`);
    };
    area.addEventListener("pointermove", onMove);
    return () => area.removeEventListener("pointermove", onMove);
  }, []);

  return <div ref={ref} aria-hidden className="dot-field" />;
}
