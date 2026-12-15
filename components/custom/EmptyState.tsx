import { FilePlus2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import CreateNewBoardDialogue from "./CreateNewBoardDialogue";

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-16 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
        <FilePlus2 className="size-6" />
      </div>

      <h2 className="mt-5 text-lg font-semibold">No whiteboards yet</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Create your first whiteboard to start sketching ideas and handing them
        to agents.
      </p>

      <div className="pt-2">
        <CreateNewBoardDialogue />
      </div>
    </div>
  );
}
