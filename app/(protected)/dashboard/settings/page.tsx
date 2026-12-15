import type { Metadata } from "next";
import { UserProfile } from "@clerk/nextjs";

import { DeleteAccount } from "@/components/custom/DeleteAccount";
import { PageHeading } from "@/components/custom/PageHeading";
import { ThemePicker } from "@/components/custom/ThemePicker";
import { Progress } from "@/components/ui/progress";
import { getAiAllowance } from "@/lib/getAiHistory";

export const metadata: Metadata = { title: "Settings" };

const profileAppearance = {
  elements: {
    rootBox: { width: "100%" },
    cardBox: {
      width: "100%",
      maxWidth: "none",
      boxShadow: "none",
      border: "1px solid var(--border)",
    },
  },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t pt-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const { used, limit } = await getAiAllowance();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <PageHeading title="Settings" />

      <Section title="Theme">
        <ThemePicker />
      </Section>

      <Section title="AI requests">
        <div className="flex max-w-md flex-col gap-3">
          <p className="flex justify-between text-sm">
            <span className="font-medium">Used today</span>
            <span className="text-muted-foreground tabular-nums">
              {used} of {limit}
            </span>
          </p>
          <Progress
            value={used}
            max={limit}
            aria-label="AI requests used today"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Each diagram or doc draft is one request. The count starts again every
          day at midnight UTC.
        </p>
      </Section>

      <Section title="Profile and sign-in">
        <UserProfile routing="hash" appearance={profileAppearance} />
      </Section>

      <Section title="Delete account">
        <p className="text-sm text-muted-foreground">
          Removes your boards, docs, shared links, AI history and account for
          good.
        </p>
        <DeleteAccount />
      </Section>
    </div>
  );
}
