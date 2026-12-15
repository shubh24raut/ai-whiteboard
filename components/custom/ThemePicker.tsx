"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";

const THEMES = [
  { id: "light", name: "Light", icon: Sun },
  { id: "dark", name: "Dark", icon: Moon },
  { id: "system", name: "Same as device", icon: Monitor },
];

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  // The choice lives in the browser, so the server can't know it.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="flex flex-col gap-2 sm:flex-row"
    >
      {THEMES.map(({ id, name, icon: Icon }) => (
        <label
          key={id}
          className={cn(
            "flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border bg-card px-3.5 text-sm font-medium transition-colors hover:border-foreground/20 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50 sm:h-10",
            mounted && theme === id && "border-primary ring-1 ring-primary",
          )}
        >
          <input
            type="radio"
            name="theme"
            className="sr-only"
            checked={mounted && theme === id}
            onChange={() => setTheme(id)}
          />
          <Icon className="size-4" />
          {name}
        </label>
      ))}
    </div>
  );
}
