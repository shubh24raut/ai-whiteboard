import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";

const points = [
  "Infinite canvas with agentic drawing",
  "Turn rough sketches into clean diagrams",
  "Realtime multiplayer with your team",
];

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* brand panel */}
      <div className="relative hidden overflow-hidden border-r bg-linear-to-br from-indigo-500/10 via-violet-500/10 to-sky-400/10 p-12 lg:flex lg:flex-col lg:justify-between dark:from-indigo-500/20 dark:via-violet-500/15 dark:to-sky-400/10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px)",
            backgroundSize: "38px 38px",
            maskImage:
              "radial-gradient(ellipse 90% 80% at 30% 20%, black 30%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 90% 80% at 30% 20%, black 30%, transparent 100%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 top-1/3 size-96 rounded-full opacity-40 blur-3xl"
          style={{
            background:
              "radial-gradient(closest-side, oklch(0.62 0.19 275), transparent)",
          }}
        />

        <Link
          href="/"
          className="relative flex items-center gap-2.5 font-semibold"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 ring-1 ring-border">
            <Image src="/logo.svg" alt="Inkline" width={22} height={22} />
          </span>
          Inkline
        </Link>

        <div className="relative">
          <h1 className="max-w-md text-3xl font-bold tracking-tight">
            The whiteboard that thinks alongside you
          </h1>
          <ul className="mt-6 space-y-3 text-sm text-muted-foreground">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Check className="size-4 shrink-0 text-emerald-500" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          © {new Date().getFullYear()} Inkline
        </p>
      </div>

      {/* form panel */}
      <div className="flex flex-col items-center justify-center gap-8 p-6 sm:p-10">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold lg:hidden"
        >
          <span className="grid size-8 place-items-center rounded-lg bg-primary/10 ring-1 ring-border">
            <Image src="/logo.svg" alt="Inkline" width={20} height={20} />
          </span>
          Inkline
        </Link>
        {children}
      </div>
    </main>
  );
}
