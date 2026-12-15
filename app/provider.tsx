"use client";

import * as React from "react";
import { useUser } from "@clerk/nextjs";

/** Copies name and email changes made in Clerk into our own users table. */
export default function Provider({ children }: { children: React.ReactNode }) {
  const { isSignedIn, user } = useUser();

  React.useEffect(() => {
    if (!isSignedIn) return;
    fetch("/api/users", { method: "POST" }).catch((err) =>
      console.error("Failed to sync user:", err),
    );
  }, [isSignedIn, user?.id]);

  return children;
}
