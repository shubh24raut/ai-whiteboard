import { Skeleton } from "@/components/ui/skeleton";

/** Grey lines where the toolbar and text will appear. */
export function DocLoading() {
  return (
    <div className="h-full" role="status" aria-label="Loading doc">
      <div className="h-11 border-b max-md:h-12" />
      <div className="mx-auto flex w-full max-w-[43rem] flex-col gap-4 px-5 pt-12 max-md:pt-6">
        <Skeleton className="mb-4 h-9 w-2/3 rounded-md" />
        <Skeleton className="h-4 w-full rounded-md" />
        <Skeleton className="h-4 w-11/12 rounded-md" />
        <Skeleton className="h-4 w-3/5 rounded-md" />
      </div>
    </div>
  );
}
