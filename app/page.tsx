import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import {
  ArrowRight,
  Bot,
  Check,
  MousePointerClick,
  PenTool,
  Share2,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";

import { ThemeToggle } from "@/components/custom/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const features = [
  {
    icon: Bot,
    title: "Agents that draw with you",
    body: "Describe a flow, a wireframe, or a system diagram in plain language. Agents lay it out on the canvas as real, editable shapes.",
  },
  {
    icon: MousePointerClick,
    title: "Infinite, tactile canvas",
    body: "Pan, zoom, group, and connect. Snapping, smart guides, and pressure-aware ink make it feel like a physical whiteboard.",
  },
  {
    icon: Workflow,
    title: "Turn sketches into structure",
    body: "Select any messy cluster and ask for a clean diagram, a task list, or a spec. The agent rewrites it in place.",
  },
  {
    icon: Share2,
    title: "Realtime multiplayer",
    body: "Cursors, comments, and live edits. Bring the whole team — and their agents — into the same room.",
  },
  {
    icon: PenTool,
    title: "Shape recognition",
    body: "Rough strokes become crisp rectangles, arrows, and connectors automatically, without breaking your flow.",
  },
  {
    icon: Zap,
    title: "Runs on the edge",
    body: "Next.js 16 App Router, server components, and streaming responses keep the canvas responsive under load.",
  },
];

const steps = [
  {
    n: "01",
    title: "Drop an idea on the canvas",
    body: "Start with a sketch, a screenshot, or a single sentence. Anything is a valid seed.",
  },
  {
    n: "02",
    title: "Ask an agent to take it further",
    body: "“Turn this into an onboarding flow.” “Diagram the data model.” “Cluster these notes by theme.”",
  },
  {
    n: "03",
    title: "Refine together",
    body: "Edit the output by hand, nudge the agent, and share a link when it’s ready.",
  },
];

export default async function Home() {
  const { userId } = await auth();

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      {/* graph-paper grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%)",
        }}
      />
      {/* glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 -top-40 -z-10 h-128 w-208 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{
          background:
            "radial-gradient(closest-side, oklch(0.62 0.19 275), transparent)",
        }}
      />

      {/* nav */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="size-4" />
          </span>
          <span>Inkline</span>
        </Link>

        <nav className="hidden items-center gap-8 text-sm text-muted-foreground sm:flex">
          <a
            href="#features"
            className="transition-colors hover:text-foreground"
          >
            Features
          </a>
          <a href="#how" className="transition-colors hover:text-foreground">
            How it works
          </a>
        </nav>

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
            <>
              <Link
                href="/sign-in"
                className={buttonVariants({ variant: "ghost", size: "sm" })}
              >
                Sign in
              </Link>
              <Link href="/sign-up" className={buttonVariants({ size: "sm" })}>
                Get started
              </Link>
            </>
          )}
        </div>
      </header>

      {/* hero */}
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-6 pb-16 pt-16 text-center sm:pt-24">
        <Badge
          variant="secondary"
          className="mb-6 gap-1.5 rounded-full px-3 py-1"
        >
          <Sparkles className="size-3.5" />
          Agentic whiteboarding
        </Badge>

        <h1 className="text-balance text-4xl font-extrabold tracking-tight sm:text-6xl">
          The whiteboard that{" "}
          <span className="bg-linear-to-r from-indigo-500 via-violet-500 to-sky-400 bg-clip-text text-transparent">
            thinks alongside you
          </span>
        </h1>

        <p className="mt-6 text-pretty text-lg text-muted-foreground">
          Sketch an idea, then hand it to an agent. Inkline turns rough strokes
          and plain language into clean diagrams, flows, and specs — on one
          infinite canvas.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
            Open the whiteboard
            <ArrowRight className="size-4" />
          </Link>
          <a
            href="#how"
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            See how it works
          </a>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          No credit card · 3 free agent runs to start
        </p>
      </section>

      {/* canvas mock */}
      <section className="mx-auto w-full max-w-5xl px-6 pb-24">
        <Card className="overflow-hidden border-border/70 bg-card/60 shadow-2xl backdrop-blur">
          <div className="flex items-center gap-1.5 border-b border-border/70 bg-muted/40 px-4 py-3">
            <span className="size-3 rounded-full bg-red-400/80" />
            <span className="size-3 rounded-full bg-amber-400/80" />
            <span className="size-3 rounded-full bg-emerald-400/80" />
            <span className="ml-3 text-xs text-muted-foreground">
              board · product-onboarding
            </span>
          </div>
          <CardContent className="relative grid min-h-76 gap-4 p-6 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-background/80 p-4 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Sticky
              </p>
              <p className="mt-1 text-sm">Users drop off at email verify</p>
            </div>
            <div className="rounded-xl border border-border bg-background/80 p-4 shadow-sm">
              <p className="text-xs font-medium text-muted-foreground">
                Sticky
              </p>
              <p className="mt-1 text-sm">Idea: magic-link fallback</p>
            </div>
            <div className="rounded-xl border border-dashed border-indigo-400/60 bg-indigo-500/5 p-4">
              <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-500">
                <Bot className="size-3.5" />
                Agent
              </p>
              <p className="mt-1 text-sm">
                Drafted a 4-step flow from these notes →
              </p>
            </div>

            <div className="sm:col-span-3">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background/80 p-4">
                {["Sign up", "Verify", "Magic link", "Welcome"].map((s, i) => (
                  <div key={s} className="flex items-center gap-3">
                    <span className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-medium">
                      {s}
                    </span>
                    {i < 3 && (
                      <ArrowRight className="size-4 text-muted-foreground" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* features */}
      <section id="features" className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Built for thinking out loud
          </h2>
          <p className="mt-3 text-muted-foreground">
            Every feature is designed to keep you in flow while agents handle
            the busywork.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <Card
              key={title}
              className="group border-border/70 bg-card/60 backdrop-blur transition-colors hover:border-foreground/20"
            >
              <CardContent className="p-6">
                <span className="grid size-10 place-items-center rounded-xl border border-border bg-background transition-colors group-hover:bg-secondary">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section id="how" className="mx-auto w-full max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            From scribble to spec in three moves
          </h2>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {steps.map(({ n, title, body }) => (
            <div key={n} className="relative">
              <span className="font-mono text-sm font-semibold text-muted-foreground">
                {n}
              </span>
              <h3 className="mt-2 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* cta band */}
      <section className="mx-auto w-full max-w-6xl px-6 pb-24">
        <Card className="border-border/70 bg-linear-to-br from-secondary/60 to-card/40 backdrop-blur">
          <CardContent className="flex flex-col items-center gap-6 p-10 text-center sm:p-14">
            <h2 className="max-w-xl text-balance text-2xl font-bold tracking-tight sm:text-3xl">
              Give your next idea an agent
            </h2>
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {[
                "Infinite canvas",
                "Realtime multiplayer",
                "Bring your own model",
              ].map((item) => (
                <li key={item} className="flex items-center gap-1.5">
                  <Check className="size-4 text-emerald-500" />
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
              Open the whiteboard
              <ArrowRight className="size-4" />
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* footer */}
      <footer className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-sm text-muted-foreground sm:flex-row">
          <span className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-md bg-primary text-primary-foreground">
              <Sparkles className="size-3" />
            </span>
            Inkline
          </span>
          <span>© {new Date().getFullYear()} · Built with Next.js & Clerk</span>
        </div>
      </footer>
    </main>
  );
}
