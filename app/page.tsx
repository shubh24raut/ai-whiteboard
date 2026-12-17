import Image from "next/image";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight } from "lucide-react";

import docDark from "@/public/screenshots/doc-dark.webp";
import docLight from "@/public/screenshots/doc-light.webp";
import whiteboardDark from "@/public/screenshots/whiteboard-dark.webp";
import whiteboardLight from "@/public/screenshots/whiteboard-light.webp";
import { DotField } from "@/components/landing/DotField";
import { DrawInView } from "@/components/landing/DrawInView";
import { HeroStage } from "@/components/landing/HeroStage";
import { outline } from "@/components/landing/ink";
import { InkDiagram } from "@/components/landing/InkDiagram";
import { MODELS_SCENE } from "@/components/landing/scenes";
import { Screenshot } from "@/components/custom/Screenshot";
import { ThemeToggle } from "@/components/custom/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import { USER_DAILY_LIMIT } from "@/lib/aiLimit";
import { SITE_NAME, SOURCE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";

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
    title: "Go back in time",
    body: "Save a checkpoint before a big change, or use the one kept each day. Restore the drawing, the doc or both.",
  },
  {
    title: "Code beside the diagram",
    body: "Ask for code and it arrives as cards, linked to the shapes they belong to.",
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
    title: "Yours to take or delete",
    body: "Archive boards you're done with and restore them later. Delete your account and everything in it goes too.",
  },
];

/** The brand's ink on the buttons that matter most. */
const inkButton =
  "bg-(--ink-accent) text-white hover:bg-(--ink-accent)/85 dark:text-[#10131f]";

/** A step's number in a circle drawn by hand. */
function StepNumber({ n }: { n: number }) {
  const circle = { shape: "ellipse", tone: "blue", label: "" } as const;
  const place = { id: `step${n}`, x: 26, y: 26, w: 44, h: 44 };
  return (
    <svg viewBox="0 0 52 52" aria-hidden className="ink size-13">
      <g className="ink-blue">
        {[0, 1].map((pass) => (
          <path
            key={pass}
            d={outline({ ...circle, ...place }, pass)}
            pathLength={1}
            className="ink-line"
            style={{ animationDelay: `${n * 250 + pass * 150}ms` }}
          />
        ))}
        <text x="26" y="33" className="ink-text" style={{ fontSize: 21 }}>
          {n}
        </text>
      </g>
    </svg>
  );
}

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
      <header className="sticky top-0 z-40 border-b border-transparent bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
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
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main>
        <section className="relative isolate -mt-15 pt-15">
          <DotField />
          <div className="relative mx-auto grid w-full max-w-7xl items-center gap-x-12 gap-y-12 px-4 pt-12 pb-20 sm:px-6 sm:pt-16 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[5fr_7fr] lg:pb-16">
            <div>
              <h1 className="font-heading text-[2.75rem] leading-[1.05] font-extrabold tracking-tight sm:text-6xl">
                Describe an idea. Watch it{" "}
                <span className="relative inline-block whitespace-nowrap">
                  draw itself.
                  <svg
                    viewBox="0 0 300 20"
                    preserveAspectRatio="none"
                    aria-hidden
                    className="absolute inset-x-0 -bottom-3 h-4 w-full text-(--ink-accent)"
                  >
                    <path
                      d="M4 12 C60 4 130 5 180 8 S270 13 296 6 M40 17 C110 11 190 12 250 15"
                      pathLength={1}
                      strokeWidth={4}
                      className="ink-underline"
                    />
                  </svg>
                </span>
              </h1>
              <p className="mt-8 max-w-lg text-lg text-pretty text-muted-foreground">
                {SITE_NAME} is a whiteboard with a doc on the other side. AI
                drafts both from one sentence, and everything it makes stays
                yours to edit.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={start}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    inkButton,
                    "max-sm:h-12 sm:px-5",
                  )}
                >
                  {userId ? "Open your boards" : "Create an account"}
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href={demoToken ? `/s/${demoToken}` : "#how-it-works"}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "lg" }),
                    "max-sm:h-12 sm:px-5",
                  )}
                >
                  {demoToken ? "View live demo" : "See how it works"}
                </Link>
              </div>
              <p className="mt-5 text-sm text-muted-foreground">
                {demoToken && "The demo needs no account. "}
                Free, with {USER_DAILY_LIMIT} AI requests a day.
              </p>
            </div>
            <div className="min-w-0">
              <HeroStage />
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 pt-20 sm:px-6 sm:pt-28"
        >
          <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            From a sentence to a board
          </h2>
          <DrawInView className="mt-10">
            <ol className="grid gap-10 md:grid-cols-3">
              {steps.map(({ title, body }, i) => (
                <li key={title}>
                  <StepNumber n={i + 1} />
                  <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                  <p className="mt-2 text-muted-foreground">{body}</p>
                </li>
              ))}
            </ol>
          </DrawInView>
          <div className="rise-in mt-16">
            <Screenshot
              light={whiteboardLight}
              dark={whiteboardDark}
              alt="A board in Inkline with a flowchart of how borrowing a tool works, from search to return."
              sizes="(min-width: 1152px) 1104px, 100vw"
            />
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              The right AI for each job
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Drawing and writing take different skills, so different models do
              them. If one is busy or runs out, another takes over.
            </p>
            <p className="mt-4 text-muted-foreground">
              You see what it&apos;s doing while it works, and which model did
              it when it&apos;s done.
            </p>
          </div>
          <DrawInView>
            <p className="sr-only">
              Your idea goes to GLM 5.3, which draws, and to GPT-OSS, which
              writes. If GLM 5.3 is busy, GPT-OSS draws too. Both end up on your
              board.
            </p>
            <InkDiagram scene={MODELS_SCENE} />
          </DrawInView>
        </section>

        <section className="border-y bg-muted/40">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[3fr_2fr]">
            <div className="rise-in max-lg:order-last">
              <Screenshot
                light={docLight}
                dark={docDark}
                alt="The same board's doc: a product brief with a checklist and a table."
                sizes="(min-width: 1024px) 640px, 100vw"
              />
            </div>
            <div>
              <h2 className="font-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Every board has a doc
              </h2>
              <p className="mt-4 text-lg text-muted-foreground">
                Switch between the drawing and the writing without leaving the
                board. AI can write the doc from your whiteboard, or draw the
                diagram from your doc.
              </p>
              <p className="mt-4 text-muted-foreground">
                AI text arrives as a draft. It only becomes part of the doc when
                you keep it.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            Made for real work
          </h2>
          <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {details.map(({ title, body }) => (
              <div key={title}>
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-2 text-muted-foreground">{body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="relative isolate border-t">
          <DotField />
          <div className="relative mx-auto flex w-full max-w-3xl flex-col items-center px-4 py-24 text-center sm:px-6 sm:py-32">
            <h2 className="font-heading text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
              What&apos;s the idea?
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              One sentence is enough to start.
            </p>
            <Link
              href={start}
              className={cn(
                buttonVariants({ size: "lg" }),
                inkButton,
                "mt-8 px-5 max-sm:h-12",
              )}
            >
              {userId ? "Open your boards" : "Create an account"}
              <ArrowRight className="size-4" />
            </Link>
          </div>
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
