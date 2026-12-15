import type { Metadata } from "next";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";

import { IdeaToBoard } from "@/components/custom/IdeaToBoard";
import { PageHeading } from "@/components/custom/PageHeading";
import { getAiAllowance, getAiHistory } from "@/lib/getAiHistory";

export const metadata: Metadata = { title: "AI Helper" };
// The diagram is drawn by a request from this page, which can take a while.
export const maxDuration = 120;

export default async function AiHelperPage() {
  const [{ left }, history] = await Promise.all([
    getAiAllowance(),
    getAiHistory(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <PageHeading title="AI Helper">
        Describe an idea once and get a new board with a diagram and a doc that
        match. You can edit both.
      </PageHeading>

      <IdeaToBoard left={left} />

      {history.length > 0 && (
        <section className="flex flex-col gap-3 border-t pt-6">
          <h2 className="text-sm font-medium">Your recent AI requests</h2>
          <ul className="divide-y">
            {history.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <span className="shrink-0 text-sm font-medium sm:w-40">
                  {item.kind}
                </span>
                <span className="line-clamp-2 min-w-0 flex-1 text-sm wrap-anywhere text-muted-foreground">
                  {item.prompt}
                </span>
                <span className="flex shrink-0 items-baseline gap-3 text-sm">
                  {item.board && (
                    <Link
                      href={`/board/${item.board.projectId}`}
                      className="max-w-48 truncate rounded-sm underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      {item.board.name}
                    </Link>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(item.createdAt, { addSuffix: true })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
