"use client";

import dynamic from "next/dynamic";

import { DocLoading } from "@/components/custom/DocLoading";

// Browser-only, and kept out of the bundle until someone opens a doc.
export const BoardDocument = dynamic(
  () => import("@/components/custom/DocEditor").then((m) => m.DocEditor),
  { ssr: false, loading: () => <DocLoading /> },
);
