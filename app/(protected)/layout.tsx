import React from "react";
import { auth } from "@clerk/nextjs/server";

async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { userId, redirectToSignIn } = await auth();

  if (!userId) {
    // Comes back to this page afterwards, so invite links work for new people.
    return redirectToSignIn();
  }

  return <>{children}</>;
}

export default ProtectedLayout;
