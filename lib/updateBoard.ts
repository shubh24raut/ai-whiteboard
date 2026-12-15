/** Renames, archives or restores a board. Returns what went wrong, or null. */
export async function updateBoard(
  projectId: string,
  changes: { name?: string; archived?: boolean },
): Promise<string | null> {
  try {
    const res = await fetch("/api/boards", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, ...changes }),
    });
    if (res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.message ?? "Please try again.";
  } catch {
    return "Network error. Try again.";
  }
}
