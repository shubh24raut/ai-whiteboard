import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight } from "lucide-react";

import docDark from "@/public/screenshots/doc-dark.webp";
import docLight from "@/public/screenshots/doc-light.webp";
import whiteboardDark from "@/public/screenshots/whiteboard-dark.webp";
import whiteboardLight from "@/public/screenshots/whiteboard-light.webp";
import { Screenshot } from "@/components/custom/Screenshot";
import { ThemeToggle } from "@/components/custom/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import { USER_DAILY_LIMIT } from "@/lib/aiLimit";
import { SITE_NAME, SOURCE_URL } from "@/lib/site";

const steps = [
  {
    title: "Describe an idea",
    body: "Write a sentence or two, then pick the kind of diagram and doc you need.",
  },
  {
    title: "Get a first version",
    body: "AI draws the diagram, then writes the doc from what it drew. You can stop the writing at any time.",
  },
  {
    title: "Make it yours",
    body: "Move shapes, rewrite sentences, keep or discard each AI draft. Then share the board.",
  },
];

const details = [
  {
    title: "Share by link or by email",
    body: "Turn on a view-only link that needs no account, or invite people to view or edit. Turning a link off kills it for good.",
  },
  {
    title: "Your work isn't overwritten",
    body: "Changes save by themselves. If a board was changed somewhere else, you choose which copy to keep.",
  },
  {
    title: "Docs with real formatting",
    body: "Headings, checklists, tables and code blocks, with Markdown shortcuts. Download any doc as Markdown.",
  },
  {
    title: "Nothing to lose",
    body: "Archive boards you're done with and restore them later. Delete your account and everything in it goes too.",
  },
];

function Logo() {
  return (
    <span className="flex items-center gap-2 font-semibold">
      <span className="grid size-8 place-items-center rounded-lg bg-primary/10 ring-1 ring-border">
        <Image src="/logo.svg" alt="" width={18} height={18} />
      </span>
      {SITE_NAME}
    </span>
  );
}

export default async function Home() {
  const { userId } = await auth();
  // A board the site's owner has shared, so visitors can look without signing up.
  const demoToken = process.env.DEMO_SHARE_TOKEN;
  const start = userId ? "/dashboard" : "/sign-up";

  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {userId ? (
            <>
              <Link
                href="/dashboard"
                className={buttonVariants({ size: "sm" })}
              >
                Dashboard
              </Link>
              <UserButton />
            </>
          ) : (
            <Link
              href="/sign-in"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-14 pb-14 text-center sm:px-6 sm:pt-20">
          <h1 className="text-4xl font-extrabold tracking-tight text-balance sm:text-6xl">
            <span className="block">Describe an idea.</span> Get the diagram and
            the doc.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-pretty text-muted-foreground">
            {SITE_NAME} is a whiteboard with a doc on the other side. AI drafts
            both from one sentence, and everything it makes stays yours to edit.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {demoToken && (
              <Link
                href={`/s/${demoToken}`}
                className={buttonVariants({ size: "lg" })}
              >
                View live demo
                <ArrowRight className="size-4" />
              </Link>
            )}
            <Link
              href={start}
              className={buttonVariants({
                variant: demoToken ? "outline" : "default",
                size: "lg",
              })}
            >
              {userId ? "Open your boards" : "Create an account"}
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            {demoToken && "The demo needs no account. "}
            {SITE_NAME} is free, with {USER_DAILY_LIMIT} AI requests a day.
          </p>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <Screenshot
            light={whiteboardLight}
            dark={whiteboardDark}
            alt="A board in Inkline with a flowchart of how borrowing a tool works, from search to return."
            sizes="(min-width: 1152px) 1104px, 100vw"
            preload
          />
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map(({ title, body }, i) => (
              <li key={title} className="border-t pt-5">
                <h3 className="font-semibold">
                  {i + 1}. {title}
                </h3>
                <p className="mt-2 text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y bg-muted/40">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[2fr_3fr]">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-balance">
                Every board has a doc
              </h2>
              <p className="mt-4 text-lg text-muted-foreground">
                Switch between the drawing and the writing without leaving the
                board. AI can read the labels and arrows on your whiteboard, so
                the doc matches what you drew.
              </p>
              <p className="mt-4 text-muted-foreground">
                AI text arrives as a draft. It only becomes part of the doc when
                you keep it.
              </p>
            </div>
            <Screenshot
              light={docLight}
              dark={docDark}
              alt="The same board's doc: a product brief with a checklist and a table."
              sizes="(min-width: 1024px) 640px, 100vw"
            />
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="text-3xl font-bold tracking-tight">The details</h2>
          <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {details.map(({ title, body }) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-2 text-muted-foreground">{body}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <Logo />
          <p>
            Built with Next.js, Excalidraw and Tiptap.{" "}
            <a
              href={SOURCE_URL}
              className="text-foreground underline underline-offset-4"
            >
              Source code
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
