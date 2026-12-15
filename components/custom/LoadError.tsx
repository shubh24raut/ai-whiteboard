import { Button } from "@/components/ui/button";

/** Shown instead of an editor, so nobody types over content they can't see. */
export function LoadError({
  what,
  onRetry,
}: {
  what: "doc" | "whiteboard";
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="grid h-full place-content-center justify-items-center gap-4 p-6 text-center"
    >
      <div>
        <h2 className="text-lg font-semibold">
          Couldn&apos;t load this {what}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your saved work hasn&apos;t been changed. Check your connection and
          try again.
        </p>
      </div>
      <Button className="max-md:h-11" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
