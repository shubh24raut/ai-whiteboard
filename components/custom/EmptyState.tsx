import Link from "next/link";
import { FilePlus2 } from "lucide-react";

import CreateNewBoardDialogue from "./CreateNewBoardDialogue";

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <FilePlus2 className="size-6" />
      </div>

      <h2 className="mt-5 text-lg font-semibold">No whiteboards yet</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Create one and start drawing, or describe an idea to{" "}
        <Link
          href="/dashboard/ai-helper"
          className="text-foreground underline underline-offset-4"
        >
          AI Helper
        </Link>{" "}
        and get a diagram and a doc to start from.
      </p>

      <div className="pt-2">
        <CreateNewBoardDialogue />
      </div>
    </div>
  );
}
