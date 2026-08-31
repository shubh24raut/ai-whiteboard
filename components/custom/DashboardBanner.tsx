"use client";

import { useUser } from "@clerk/nextjs";
import { Plus, WandSparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

export function DashboardBanner() {
  const { user } = useUser();
  const firstName = user?.firstName;

  return (
    <div className="relative overflow-hidden rounded-2xl border bg-linear-to-br from-indigo-500/10 via-violet-500/10 to-sky-400/10 p-6 dark:border-white/10 dark:from-indigo-500/25 dark:via-violet-500/20 dark:to-sky-400/15 sm:p-8">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/25"
      />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Welcome back{firstName ? `, ${firstName}` : ""} 👋
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s what&apos;s happening in your workspace.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <Button size="lg" className="gap-2">
            <Plus className="size-4" />
            Create New Whiteboard
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="gap-2 border-border bg-background shadow-sm hover:bg-background/90"
          >
            <WandSparkles className="size-4" />
            AI Helper
          </Button>
        </div>
      </div>
    </div>
  );
}
