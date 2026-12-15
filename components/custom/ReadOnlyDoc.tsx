"use client";

import dynamic from "next/dynamic";

import { DocLoading } from "@/components/custom/DocLoading";

/** The doc for people who can read but not change it. Never saves. */
export const ReadOnlyDoc = dynamic(
  () => import("@/components/custom/DocReader").then((m) => m.DocReader),
  { ssr: false, loading: () => <DocLoading /> },
);
