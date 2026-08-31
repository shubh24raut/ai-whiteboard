import React from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return <>{children}</>;
}

export default ProtectedLayout;
