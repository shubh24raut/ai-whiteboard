import "./ink.css";

import * as React from "react";

import {
  arrow,
  ITEM_MS,
  outline,
  type InkEdge,
  type InkNode,
  type InkScene,
} from "@/components/landing/ink";
import { cn } from "@/lib/utils";

const LINE = 19;

/** Lines of text centred on a point. */
function Label({ text, x, y }: { text: string; x: number; y: number }) {
  const lines = text.split("\n");
  return lines.map((line, i) => (
    <tspan key={i} x={x} y={y + 5.5 + (i - (lines.length - 1) / 2) * LINE}>
      {line}
    </tspan>
  ));
}

/**
 * A diagram that draws itself. Plain CSS does the drawing, so it works on the
 * server, and people who ask for less motion get the finished picture.
 */
export const InkDiagram = React.memo(function InkDiagram({
  scene,
  startMs = 0,
  className,
}: {
  scene: InkScene;
  /** Wait this long before the first stroke. */
  startMs?: number;
  className?: string;
}) {
  const nodes = new Map(
    scene.items
      .filter((item): item is InkNode => "shape" in item)
      .map((node) => [node.id, node]),
  );
  const after = (i: number, extra = 0) => ({
    animationDelay: `${startMs + i * ITEM_MS + extra}ms`,
  });

  const edge = ({ from, to, label }: InkEdge, i: number) => {
    const { line, head, label: at } = arrow(nodes.get(from)!, nodes.get(to)!);
    return (
      <g key={i} className="ink-edge">
        <path d={line} pathLength={1} className="ink-line" style={after(i)} />
        <path
          d={head}
          pathLength={1}
          className="ink-line"
          style={after(i, 260)}
        />
        {label && (
          <text
            {...at}
            className="ink-text ink-edge-label"
            style={after(i, 200)}
          >
            <Label text={label} {...at} />
          </text>
        )}
      </g>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${scene.width} ${scene.height}`}
      aria-hidden
      className={cn("ink block h-auto w-full", className)}
    >
      {scene.items.map((item, i) => {
        if ("from" in item) return edge(item, i);
        if ("code" in item) {
          const { x, y, w, h, code } = item;
          return (
            <g key={i}>
              <rect
                {...{ x, y, width: w, height: h, rx: 6 }}
                className="ink-card ink-text"
                style={after(i)}
              />
              {code.map((line, n) => (
                <text
                  key={n}
                  x={x + 16}
                  y={y + 27 + n * 22}
                  className="ink-code"
                  style={after(i, 250 + n * 350)}
                >
                  {line}
                </text>
              ))}
            </g>
          );
        }
        return (
          <g key={i} className={`ink-${item.tone}`}>
            <path
              d={outline(item, 0)}
              className="ink-fill"
              style={after(i, 300)}
            />
            {[0, 1].map((pass) => (
              <path
                key={pass}
                d={outline(item, pass)}
                pathLength={1}
                className="ink-line"
                style={after(i, pass * 120)}
              />
            ))}
            <text
              x={item.x}
              y={item.y}
              className="ink-text"
              style={after(i, 380)}
            >
              <Label text={item.label} x={item.x} y={item.y} />
            </text>
          </g>
        );
      })}
    </svg>
  );
});
