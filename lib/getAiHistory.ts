import "server-only";
import { desc, eq } from "drizzle-orm";

import { aiRequests, db } from "@/db";
import { getAiUsage, USER_DAILY_LIMIT } from "@/lib/aiLimit";
import { getLocalUser } from "@/lib/getLocalUser";
import { getSharedBoards } from "@/lib/getSharedBoards";
import { getUserBoards } from "@/lib/getUserBoards";

const HISTORY_LENGTH = 20;

export async function getAiAllowance() {
  const user = await getLocalUser();
  const used = user ? await getAiUsage(user.id) : 0;
  return {
    used: Math.min(used, USER_DAILY_LIMIT),
    limit: USER_DAILY_LIMIT,
    left: Math.max(USER_DAILY_LIMIT - used, 0),
  };
}

/** The person's latest AI requests, with the board if they can still open it. */
export async function getAiHistory() {
  const user = await getLocalUser();
  if (!user) return [];

  const [requests, mine, shared] = await Promise.all([
    db
      .select()
      .from(aiRequests)
      .where(eq(aiRequests.userId, user.id))
      .orderBy(desc(aiRequests.createdAt), desc(aiRequests.id))
      .limit(HISTORY_LENGTH),
    getUserBoards(),
    getSharedBoards(),
  ]);
  const boards = new Map(
    [...mine, ...shared].map((b) => [b.projectId, b.name]),
  );
  return requests.map(({ id, kind, prompt, projectId, createdAt }) => {
    const name = projectId ? boards.get(projectId) : undefined;
    return {
      id,
      kind,
      prompt,
      createdAt,
      board: projectId && name ? { projectId, name } : null,
    };
  });
}
