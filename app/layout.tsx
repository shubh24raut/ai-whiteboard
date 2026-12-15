import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import type { Metadata } from "next";
import Provider from "./provider";
import { Inter, Raleway, Nunito_Sans } from "next/font/google";
import { clerkTheme } from "@/lib/clerkAppearance";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toast";

const nunitoSansHeading = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
});

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: {
    default: "Inkline — the whiteboard that thinks alongside you",
    template: "%s · Inkline",
  },
  description:
    "Inkline is an infinite, agentic whiteboard. Sketch an idea, then hand it to an agent that turns rough strokes and plain language into clean diagrams, flows, and specs.",
  applicationName: "Inkline",
};

const isClerkConfigured =
  !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
  !!process.env.CLERK_SECRET_KEY;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const tree = (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("font-sans", inter.variable, nunitoSansHeading.variable)}
    >
      <body style={{ margin: 0, padding: 0 }}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Provider>{children}</Provider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );

  if (!isClerkConfigured) {
    return tree;
  }

  return <ClerkProvider appearance={clerkTheme}>{tree}</ClerkProvider>;
}
