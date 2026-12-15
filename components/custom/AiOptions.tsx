import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

type Option<Id extends string> = {
  id: Id;
  name: string;
  desc: string;
  icon: LucideIcon;
  iconClass: string;
};

/** Tiles for picking what AI should make. Exactly one is always chosen. */
export function AiOptions<Id extends string>({
  options,
  value,
  onChange,
  disabled,
  className,
}: {
  options: Option<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-2", className)}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === value}
          disabled={disabled}
          onClick={() => onChange(option.id)}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border bg-card p-2.5 text-left outline-none transition-colors hover:border-foreground/20 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-60",
            option.id === value && "border-primary ring-1 ring-primary",
          )}
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg",
              option.iconClass,
            )}
          >
            <option.icon className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm leading-tight font-medium">
              {option.name}
            </span>
            <span className="mt-0.5 block truncate text-xs text-muted-foreground max-sm:hidden">
              {option.desc}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
