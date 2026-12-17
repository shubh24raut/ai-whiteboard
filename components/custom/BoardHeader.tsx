"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { useTheme } from "next-themes";
import {
  Check,
  ChevronLeft,
  History,
  Loader2,
  Moon,
  Save,
  Share2,
  Sun,
  TriangleAlert,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { CheckpointPanel } from "@/components/custom/CheckpointPanel";
import { ShareDialog } from "@/components/custom/ShareDialog";
import { ThemeToggle } from "@/components/custom/ThemeToggle";
import { ViewSwitch } from "@/components/custom/ViewSwitch";
import { useBoardCanvas } from "@/components/custom/BoardCanvasProvider";
import { useIsMobile } from "@/hooks/use-mobile";
import type { SaveStatus } from "@/lib/autoSaver";

const STATUS_TEXT: Record<SaveStatus, string> = {
  idle: "",
  saving: "Saving",
  saved: "Saved",
  retrying: "Not saved, retrying",
  failed: "Not saved",
  conflict: "Not saved, changed somewhere else",
};

export function BoardHeader({
  board,
  viewOnly,
  canShare,
}: {
  board: { name: string; projectId: string };
  /** Why there is nothing to save, e.g. "Archived"; null when editable. */
  viewOnly: string | null;
  canShare: boolean;
}) {
  const [shareOpen, setShareOpen] = React.useState(false);
  const [checkpointsOpen, setCheckpointsOpen] = React.useState(false);
  const { save, canSave, status, message } = useBoardCanvas();
  const { resolvedTheme, setTheme } = useTheme();
  const isMobile = useIsMobile();
  const isDark = resolvedTheme === "dark";

  const saving = status === "saving";
  const unsaved =
    status === "retrying" || status === "failed" || status === "conflict";
  const statusText =
    status === "failed" && message
      ? `Not saved. ${message}`
      : STATUS_TEXT[status];
  const StatusIcon = unsaved
    ? TriangleAlert
    : saving
      ? Loader2
      : status === "saved"
        ? Check
        : Save;

  return (
    <>
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-3 max-md:gap-1.5 max-md:px-1.5">
        {/* left: back + brand + board name */}
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "max-md:size-11",
            )}
          >
            <ChevronLeft className="size-4" />
          </Link>

          <span className="hidden size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 ring-1 ring-border md:flex">
            <Image src="/logo.svg" alt="Inkline" width={16} height={16} />
          </span>

          <span className="truncate text-sm font-medium">{board.name}</span>
        </div>

        {/* center: view switcher */}
        <ViewSwitch />

        {/* right: actions */}
        <div className="flex shrink-0 items-center gap-1">
          {statusText && (
            <span
              className={cn(
                "mr-1 hidden items-center gap-1 text-xs md:flex",
                unsaved
                  ? "font-medium text-destructive"
                  : "text-muted-foreground",
              )}
            >
              <StatusIcon
                className={cn(
                  "size-3.5",
                  saving && "animate-spin",
                  status === "saved" && "text-emerald-500",
                )}
              />
              {statusText}
            </span>
          )}
          {viewOnly ? (
            <span className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground">
              {viewOnly}
            </span>
          ) : (
            <>
              <Button
                size="sm"
                onClick={() => void save()}
                disabled={!canSave}
                className="gap-2 max-md:hidden"
              >
                <Save className="size-4" />
                Save
              </Button>
              {/* phones: one button that both saves and shows the status */}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void save()}
                disabled={!canSave}
                aria-label={statusText ? `Save. ${statusText}` : "Save"}
                className={cn(
                  "size-11 md:hidden",
                  unsaved && "text-destructive",
                )}
              >
                <StatusIcon
                  className={cn("size-5", saving && "animate-spin")}
                />
              </Button>
              {/* on phones Checkpoints is in the profile menu */}
              <Button
                variant="ghost"
                size="icon"
                className="max-md:hidden"
                aria-label="Checkpoints"
                title="Checkpoints"
                onClick={() => setCheckpointsOpen(true)}
              >
                <History className="size-4" />
              </Button>
              <CheckpointPanel
                projectId={board.projectId}
                open={checkpointsOpen}
                onOpenChange={setCheckpointsOpen}
              />
            </>
          )}
          {/* on phones Share is in the board's menu on the dashboard */}
          {canShare && (
            <>
              <Button
                size="sm"
                variant="outline"
                className="ml-1 gap-2 max-md:hidden"
                onClick={() => setShareOpen(true)}
              >
                <Share2 className="size-4" />
                Share
              </Button>
              <ShareDialog
                board={board}
                open={shareOpen}
                onOpenChange={setShareOpen}
              />
            </>
          )}
          <Separator
            orientation="vertical"
            className="mx-1 h-5 max-md:hidden"
          />
          <div className="max-md:hidden">
            <ThemeToggle />
          </div>
          <UserButton>
            {isMobile && (
              <UserButton.MenuItems>
                {!viewOnly && (
                  <UserButton.Action
                    label="Checkpoints"
                    labelIcon={<History className="size-4" />}
                    onClick={() => setCheckpointsOpen(true)}
                  />
                )}
                <UserButton.Action
                  label={isDark ? "Light theme" : "Dark theme"}
                  labelIcon={
                    isDark ? (
                      <Sun className="size-4" />
                    ) : (
                      <Moon className="size-4" />
                    )
                  }
                  onClick={() => setTheme(isDark ? "light" : "dark")}
                />
              </UserButton.MenuItems>
            )}
          </UserButton>
        </div>
      </header>
      {/* A failed save has to be readable on a phone and heard by screen
          readers. Routine "Saving"/"Saved" is deliberately not announced. */}
      <div
        role="status"
        className={cn(
          unsaved
            ? "border-b bg-destructive/10 px-3 py-1.5 text-center text-xs font-medium text-destructive md:sr-only"
            : "sr-only",
        )}
      >
        {unsaved && statusText}
      </div>
    </>
  );
}
