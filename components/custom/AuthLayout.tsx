import Image from "next/image";
import Link from "next/link";
import { ClerkFailed, ClerkLoaded, ClerkLoading } from "@clerk/nextjs";

import { DotField } from "@/components/landing/DotField";
import { InkDiagram } from "@/components/landing/InkDiagram";
import { nextScene } from "@/components/landing/scenes";
import { SITE_NAME } from "@/lib/site";

const pages = {
  "sign-in": {
    title: "Pick up where you left off",
    scene: nextScene("You sign in"),
  },
  "sign-up": {
    title: "Your first board is one sentence away",
    scene: nextScene("You create\nan account"),
  },
};

function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5 font-semibold">
      <span className="grid size-9 place-items-center rounded-xl bg-primary/10 ring-1 ring-border">
        <Image src="/logo.svg" alt="" width={22} height={22} />
      </span>
      {SITE_NAME}
    </Link>
  );
}

/** Keeps the form's place while the sign-in service loads. */
function FormLoading() {
  return (
    <div
      role="status"
      className="flex w-full max-w-[26rem] flex-col gap-4 rounded-2xl border bg-card p-8 shadow-xl"
    >
      <span className="sr-only">Loading the form</span>
      {["h-6 w-2/3 self-center", "h-4 w-1/2 self-center", "mt-4 h-9", "h-9"]
        .concat("mt-4 h-9", "h-9")
        .map((shape, i) => (
          <div
            key={i}
            className={`animate-pulse rounded-lg bg-muted motion-reduce:animate-none ${shape}`}
          />
        ))}
    </div>
  );
}

/** The sign-in and sign-up pages: the form, beside what happens after it. */
export function AuthLayout({
  page,
  children,
}: {
  page: keyof typeof pages;
  children: React.ReactNode;
}) {
  const { title, scene } = pages[page];
  return (
    <main className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <div className="relative isolate hidden flex-col justify-between gap-8 overflow-hidden border-r bg-muted/40 p-10 lg:flex">
        <DotField />
        <div className="relative">
          <Logo />
        </div>
        <InkDiagram
          scene={scene}
          startMs={500}
          className="relative mx-auto max-h-[58svh] max-w-xl"
        />
        <p className="relative max-w-md font-heading text-4xl leading-tight font-extrabold tracking-tight text-balance">
          {title}
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-8 p-6 sm:p-10">
        <div className="lg:hidden">
          <Logo />
        </div>
        <ClerkLoading>
          <FormLoading />
        </ClerkLoading>
        <ClerkFailed>
          <p role="alert" className="max-w-sm text-center text-pretty">
            The form couldn&apos;t load. Check your connection, or turn off any
            ad blocker for this page, then{" "}
            <a href="" className="underline underline-offset-4">
              reload the page
            </a>
            .
          </p>
        </ClerkFailed>
        <ClerkLoaded>{children}</ClerkLoaded>
      </div>
    </main>
  );
}
