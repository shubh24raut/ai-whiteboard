"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";

type Role = "viewer" | "editor";
type Member = { email: string; role: Role };
type BoardRef = { name: string; projectId: string };

/** Calls /api/share. Throws an Error whose message can be shown as is. */
async function share<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  data: Record<string, string | boolean>,
): Promise<T> {
  const inQuery = method === "GET" || method === "DELETE";
  const query = new URLSearchParams(data as Record<string, string>);
  const res = await fetch(inQuery ? `/api/share?${query}` : "/api/share", {
    method,
    headers: { "Content-Type": "application/json" },
    body: inQuery ? undefined : JSON.stringify(data),
  }).catch(() => {
    throw new Error("Network error. Try again.");
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? "Please try again.");
  return body;
}

export function ShareDialog({
  board,
  open,
  onOpenChange,
}: {
  board: BoardRef;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) router.refresh(); // the dashboard lists shared boards
      }}
    >
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share “{board.name}”</DialogTitle>
          <DialogDescription>
            Covers both the whiteboard and the doc.
          </DialogDescription>
        </DialogHeader>
        {/* mounted per opening, so it always shows the current state */}
        <ShareSettings projectId={board.projectId} />
      </DialogContent>
    </Dialog>
  );
}

function ShareSettings({ projectId }: { projectId: string }) {
  const [token, setToken] = React.useState<string | null>(null);
  const [members, setMembers] = React.useState<Member[] | null>(null);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<Role>("viewer");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /** Runs one request; the dialog only changes once the server agreed. */
  const run = React.useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, []);

  const load = React.useCallback(
    () =>
      run(async () => {
        const state = await share<{ token: string | null; members: Member[] }>(
          "GET",
          { projectId },
        );
        setToken(state.token);
        setMembers(state.members);
      }),
    [run, projectId],
  );

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows it is loading
    void load();
  }, [load]);

  const setLink = (link: boolean) =>
    run(async () => {
      const state = await share<{ token: string | null }>("PATCH", {
        projectId,
        link,
      });
      setToken(state.token);
    });

  const invite = () =>
    run(async () => {
      const { member } = await share<{ member: Member }>("POST", {
        projectId,
        email,
        role,
      });
      setMembers((list) => [
        ...(list ?? []).filter((m) => m.email !== member.email),
        member,
      ]);
      setEmail("");
    });

  const changeRole = (member: Member, next: Role) =>
    run(async () => {
      await share("POST", { projectId, email: member.email, role: next });
      setMembers((list) =>
        (list ?? []).map((m) =>
          m.email === member.email ? { ...m, role: next } : m,
        ),
      );
    });

  const remove = (member: Member) =>
    run(async () => {
      await share("DELETE", { projectId, email: member.email });
      setMembers((list) =>
        (list ?? []).filter((m) => m.email !== member.email),
      );
    });

  const problem = error && (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );

  if (!members) {
    return error ? (
      <div className="flex flex-col items-start gap-3">
        {problem}
        <Button size="sm" variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    ) : (
      <div className="flex flex-col gap-3" role="status" aria-label="Loading">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="share-link">Public link</Label>
            <p className="mt-1 text-sm text-muted-foreground">
              Anyone with the link can view, without an account.
            </p>
          </div>
          <Switch
            id="share-link"
            checked={!!token}
            disabled={busy}
            onCheckedChange={(link) => void setLink(link)}
          />
        </div>
        {token && (
          <>
            <CopyField label="Public link" path={`/s/${token}`} />
            <p className="text-xs text-muted-foreground">
              Turning this off stops the link for good. Turning it on again
              makes a new one.
            </p>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t pt-5">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void invite();
          }}
        >
          <Label htmlFor="share-email">Invite people</Label>
          <div className="flex flex-wrap gap-2">
            <Input
              id="share-email"
              inputMode="email"
              autoComplete="off"
              placeholder="name@example.com"
              className="min-w-40 flex-1"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
            />
            <RoleSelect label="Role" value={role} onChange={setRole} />
            <Button type="submit" disabled={busy || !email.trim()}>
              Invite
            </Button>
          </div>
        </form>
        {problem}

        {members.length > 0 && (
          <>
            <ul className="flex flex-col gap-2">
              {members.map((member) => (
                <li key={member.email} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {member.email}
                  </span>
                  <RoleSelect
                    label={`Role for ${member.email}`}
                    value={member.role}
                    disabled={busy}
                    onChange={(next) => void changeRole(member, next)}
                  />
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={busy}
                    aria-label={`Remove ${member.email}`}
                    onClick={() => void remove(member)}
                  >
                    <X />
                  </Button>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              Inkline doesn&apos;t send emails. Send them this link yourself;
              they sign in with the address above.
            </p>
            <CopyField
              label="Link for invited people"
              path={`/board/${projectId}`}
            />
          </>
        )}
      </section>
    </div>
  );
}

function RoleSelect({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: Role;
  onChange: (role: Role) => void;
  disabled?: boolean;
}) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as Role)}
    >
      <NativeSelectOption value="viewer">Can view</NativeSelectOption>
      <NativeSelectOption value="editor">Can edit</NativeSelectOption>
    </NativeSelect>
  );
}

function CopyField({ label, path }: { label: string; path: string }) {
  const [copied, setCopied] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  const url = `${window.location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      input.current?.select(); // blocked: leave it ready for Ctrl+C
    }
  }

  return (
    <div className="flex gap-2">
      <Input
        ref={input}
        readOnly
        aria-label={label}
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <Button variant="outline" onClick={() => void copy()}>
        {copied ? <Check /> : <Copy />}
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </Button>
    </div>
  );
}
