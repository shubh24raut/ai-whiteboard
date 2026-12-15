import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";

import { aiUsage, db } from "@/db";
import type { AiLimitCode } from "@/lib/aiErrors";

function limitFrom(value: string | undefined, fallback: number) {
  const limit = Number(value);
  return value && Number.isInteger(limit) && limit >= 0 ? limit : fallback;
}

/** AI requests one person can make per day (UTC). */
export const USER_DAILY_LIMIT = limitFrom(process.env.AI_DAILY_LIMIT_USER, 20);
/** AI requests everyone together can make per day: the ceiling on the bill. */
export const APP_DAILY_LIMIT = limitFrom(process.env.AI_DAILY_LIMIT_APP, 200);

const EVERYONE = "app";
export const userUsageKey = (userId: number) => `user:${userId}`;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Counts one request if there is room. Checking and counting are a single
 * statement, so requests sent at the same moment can't all slip under the limit.
 */
async function take(key: string, day: string, limit: number) {
  if (limit === 0) return false;
  const counted = await db
    .insert(aiUsage)
    .values({ key, day, count: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.key, aiUsage.day],
      set: { count: sql`${aiUsage.count} + 1` },
      setWhere: lt(aiUsage.count, limit),
    })
    .returning({ count: aiUsage.count });
  return counted.length > 0;
}

async function giveBack(key: string, day: string) {
  await db
    .update(aiUsage)
    .set({ count: sql`greatest(${aiUsage.count} - 1, 0)` })
    .where(and(eq(aiUsage.key, key), eq(aiUsage.day, day)));
}

/**
 * Uses up one of the person's AI requests for today. Call `refund` if the
 * request then fails before producing anything.
 */
export async function takeAiRequest(
  userId: number,
): Promise<
  | { refund: () => Promise<void>; code?: undefined }
  | { code: AiLimitCode; refund?: undefined }
> {
  const day = today();
  const key = userUsageKey(userId);

  if (!(await take(key, day, USER_DAILY_LIMIT))) return { code: "limit" };
  if (!(await take(EVERYONE, day, APP_DAILY_LIMIT))) {
    await giveBack(key, day);
    return { code: "app-limit" };
  }
  return {
    refund: async () => {
      await Promise.all([giveBack(key, day), giveBack(EVERYONE, day)]);
    },
  };
}

/** How many requests the person has used today. */
export async function getAiUsage(userId: number) {
  const [row] = await db
    .select({ count: aiUsage.count })
    .from(aiUsage)
    .where(
      and(eq(aiUsage.key, userUsageKey(userId)), eq(aiUsage.day, today())),
    );
  return row?.count ?? 0;
}
