import type { Metadata } from "next";
import Link from "next/link";

import { PageMessage } from "@/components/custom/PageMessage";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <PageMessage
      title="Nothing here"
      text="This page or board doesn't exist, or it isn't shared with you. If someone sent you the link, ask them to check that sharing is still on."
    >
      <Link href="/dashboard" className={buttonVariants()}>
        Go to your boards
      </Link>
      <Link href="/" className={buttonVariants({ variant: "outline" })}>
        Home
      </Link>
    </PageMessage>
  );
}
