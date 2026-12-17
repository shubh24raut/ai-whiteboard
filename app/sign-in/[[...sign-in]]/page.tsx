import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";

import { AuthLayout } from "@/components/custom/AuthLayout";
import { clerkAppearance } from "@/lib/clerkAppearance";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function SignInPage() {
  return (
    <AuthLayout page="sign-in">
      <SignIn appearance={clerkAppearance} />
    </AuthLayout>
  );
}
