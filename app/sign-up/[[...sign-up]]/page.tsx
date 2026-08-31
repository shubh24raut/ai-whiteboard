import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";

import { AuthLayout } from "@/components/custom/AuthLayout";
import { clerkAppearance } from "@/lib/clerkAppearance";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignUpPage() {
  return (
    <AuthLayout>
      <SignUp appearance={clerkAppearance} />
    </AuthLayout>
  );
}
