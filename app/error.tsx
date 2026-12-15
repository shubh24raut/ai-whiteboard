"use client";

import * as React from "react";

import { PageMessage } from "@/components/custom/PageMessage";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
}: {
  error: Error & { digest?: string };
}) {
  React.useEffect(() => console.error(error), [error]);

  return (
    <PageMessage
      title="Something went wrong"
      text="The page couldn't be shown. Your saved boards aren't affected."
    >
      <Button onClick={() => window.location.reload()}>Reload the page</Button>
    </PageMessage>
  );
}
