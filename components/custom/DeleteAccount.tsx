"use client";

import * as React from "react";
import { useClerk } from "@clerk/nextjs";
import { Loader2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CONFIRM_WORD = "delete";

export function DeleteAccount() {
  const { signOut } = useClerk();
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const confirmed = typed.trim().toLowerCase() === CONFIRM_WORD;

  async function remove() {
    if (!confirmed || deleting) return;
    setDeleting(true);
    setError(null);
    const res = await fetch("/api/account", { method: "DELETE" }).catch(
      () => null,
    );
    if (!res?.ok) {
      const data = await res?.json().catch(() => null);
      setError(data?.message ?? "Couldn't delete your account. Try again.");
      setDeleting(false);
      return;
    }
    // The account is gone already; this only clears the session in the browser.
    await signOut().catch(() => {});
    // A full page load, so nothing of the old account stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <>
      <Button
        variant="destructive"
        className="w-fit max-md:h-11"
        onClick={() => {
          setTyped("");
          setError(null);
          setOpen(true);
        }}
      >
        Delete account
      </Button>

      <AlertDialog
        open={open}
        onOpenChange={(next) => !deleting && setOpen(next)}
      >
        <AlertDialogContent>
          <form
            className="contents"
            onSubmit={(e) => {
              e.preventDefault();
              void remove();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>
                This deletes all your boards and docs, including for the people
                you shared them with, and your sign-in account. It can&apos;t be
                undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm-delete">
                Type &ldquo;{CONFIRM_WORD}&rdquo; to confirm
              </Label>
              <Input
                id="confirm-delete"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                disabled={deleting}
                autoComplete="off"
                autoCapitalize="none"
              />
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
              <Button
                type="submit"
                variant="destructive"
                disabled={!confirmed || deleting}
              >
                {deleting && <Loader2 className="animate-spin" />}
                Delete everything
              </Button>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
