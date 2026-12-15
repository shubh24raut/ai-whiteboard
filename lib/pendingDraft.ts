import type { DocAiRequest } from "@/components/custom/DocAiPanel";

// Handed from AI Helper to the doc editor across one in-app navigation. Kept in
// memory on purpose: a reload shouldn't start (and charge for) another draft.
let pending: { projectId: string; request: DocAiRequest } | null = null;

export function setPendingDraft(projectId: string, request: DocAiRequest) {
  pending = { projectId, request };
}

export function peekPendingDraft(projectId: string) {
  return pending?.projectId === projectId ? pending.request : null;
}

export function takePendingDraft(projectId: string) {
  const request = peekPendingDraft(projectId);
  if (request) pending = null;
  return request;
}
