import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ThemeToggle } from "@/components/custom/ThemeToggle";
import { ViewSwitch } from "@/components/custom/ViewSwitch";
import { buttonVariants } from "@/components/ui/button";
import { getPublicBoard } from "@/lib/getBoardAccess";
import { cn } from "@/lib/utils";

type Params = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const board = await getPublicBoard((await params).token);
  return {
    title: board?.name ?? "Board not found",
    // The link is the only key: keep it out of search results, and don't send
    // it along when someone follows a link in the doc.
    robots: { index: false, follow: false },
    referrer: "no-referrer",
  };
}

export default async function PublicBoardLayout({
  children,
  params,
}: Params & { children: React.ReactNode }) {
  const board = await getPublicBoard((await params).token);
  if (!board) notFound();

  return (
    <div className="flex h-svh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-3 max-md:gap-1.5 max-md:px-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href="/"
            aria-label="Inkline home"
            className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10 ring-1 ring-border max-md:size-10"
          >
            <Image src="/logo.svg" alt="" width={16} height={16} />
          </Link>
          <span className="truncate text-sm font-medium">{board.name}</span>
          <span className="shrink-0 rounded-full border px-2.5 py-1 text-xs text-muted-foreground max-md:hidden">
            View only
          </span>
        </div>
        <ViewSwitch />
        <div className="flex flex-1 items-center justify-end gap-1">
          <ThemeToggle />
          <Link
            href="/sign-up"
            className={cn(buttonVariants({ size: "sm" }), "max-md:hidden")}
          >
            Make your own
          </Link>
        </div>
      </header>
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
