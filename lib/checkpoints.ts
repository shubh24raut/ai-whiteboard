import "server-only";
import { and, count, desc, eq, sql, type SQL } from "drizzle-orm";

import { boardCheckpoints, db, users } from "@/db";
import { visibleScene } from "@/lib/getBoardContent";

/**
 * How many checkpoints a board keeps. Each can be as large as the board, images
 * included (about 4 MB at most), so these numbers decide the storage used.
 * Automatic and safety copies replace the oldest; manual ones never do.
 */
export const CHECKPOINT_LIMITS = { manual: 10, auto: 7, restore: 3 };

type Kind = keyof typeof CHECKPOINT_LIMITS;

/**
 * Copies a board's stored drawing and doc into a new checkpoint, inside the
 * database. An empty board has nothing worth keeping and is skipped.
 */
function copyBoard(options: {
  projectId: string;
  kind: Kind;
  name?: string | null;
  day?: string;
  userId?: number;
  /** When this is the state of; the current time by default. */
  at?: SQL;
  /** Only copy if this holds too. */
  onlyIf?: SQL;
}) {
  const { projectId, kind, name = null, day = null, userId = null } = options;
  return sql`
    insert into board_checkpoints
      (project_id, kind, name, day, created_by, created_at, elements, app_state,
       files, thumbnail, doc_title, doc_content, doc_has_content)
    select b.project_id, ${kind}::text, ${name}::text, ${day}::date,
      ${userId}::integer, ${options.at ?? now()}, c.elements, c.app_state,
      c.files, c.thumbnail, d.title, d.content, coalesce(d.has_content, false)
    from boards b
    left join canvas_data c on c.project_id = b.project_id
    left join doc_data d on d.project_id = b.project_id
    where b.project_id = ${projectId}
      and (jsonb_array_length(c.elements) > 0 or d.has_content)
      and ${options.onlyIf ?? sql`true`}
    on conflict do nothing
    returning id`;
}

/** Removes the oldest of a kind once "kept" has added one more. */
function dropOldest(projectId: string, kind: Kind) {
  return sql`
    delete from board_checkpoints
    where exists (select 1 from kept) and id in (
      select id from board_checkpoints
      where project_id = ${projectId} and kind = ${kind}
      order by created_at desc, id desc
      offset ${CHECKPOINT_LIMITS[kind] - 1}
    )
    returning id`;
}

/** Same clock as the rest of the app, which stores UTC. */
const now = () => sql`${new Date().toISOString()}::timestamp`;

/**
 * For `db.with(...)` in front of a save: on the board's first save of a day
 * (UTC) it keeps the board as it was before. Being part of the same statement,
 * it sees the old content and costs no extra trip to the database.
 */
export function dailyCheckpoint(projectId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const lastChange = sql`greatest(c.updated_at, d.updated_at)`;
  return [
    db.$with("kept", {}).as(
      copyBoard({
        projectId,
        kind: "auto",
        day: today,
        at: lastChange,
        onlyIf: sql`${lastChange} < ${today}::date`,
      }),
    ),
    db.$with("dropped", {}).as(dropOldest(projectId, "auto")),
  ] as const;
}

/** Saves a checkpoint by hand. */
export async function createCheckpoint(
  projectId: string,
  userId: number,
  name: string | null,
): Promise<"saved" | "full" | "empty"> {
  const limit = CHECKPOINT_LIMITS.manual;
  const { rows } = await db.execute(
    copyBoard({
      projectId,
      kind: "manual",
      name,
      userId,
      onlyIf: sql`(
        select count(*) from board_checkpoints
        where project_id = ${projectId} and kind = 'manual'
      ) < ${limit}`,
    }),
  );
  if (rows.length > 0) return "saved";

  const [{ saved }] = await db
    .select({ saved: count() })
    .from(boardCheckpoints)
    .where(
      and(
        eq(boardCheckpoints.projectId, projectId),
        eq(boardCheckpoints.kind, "manual"),
      ),
    );
  return saved >= limit ? "full" : "empty";
}

/** A board's checkpoints, newest first, without their content. */
export async function listCheckpoints(
  projectId: string,
  viewer: { userId: number; isOwner: boolean },
) {
  const rows = await db
    .select({
      id: boardCheckpoints.id,
      kind: boardCheckpoints.kind,
      name: boardCheckpoints.name,
      createdAt: boardCheckpoints.createdAt,
      thumbnail: boardCheckpoints.thumbnail,
      createdBy: boardCheckpoints.createdBy,
      author: users.name,
    })
    .from(boardCheckpoints)
    .leftJoin(users, eq(users.id, boardCheckpoints.createdBy))
    .where(eq(boardCheckpoints.projectId, projectId))
    .orderBy(desc(boardCheckpoints.createdAt), desc(boardCheckpoints.id));

  return rows.map(({ createdBy, ...row }) => ({
    ...row,
    canDelete: viewer.isOwner || createdBy === viewer.userId,
  }));
}

/** Always by board as well: an id alone must not open another board's copy. */
const isCheckpoint = (projectId: string, id: number) =>
  and(eq(boardCheckpoints.projectId, projectId), eq(boardCheckpoints.id, id));

/** One checkpoint's drawing and doc, for the preview. */
export async function readCheckpoint(projectId: string, id: number) {
  const [found] = await db
    .select()
    .from(boardCheckpoints)
    .where(isCheckpoint(projectId, id));
  if (!found) return null;
  return {
    scene: visibleScene(found.elements, found.files),
    doc: { title: found.docTitle ?? "", content: found.docContent },
  };
}

export async function deleteCheckpoint(
  projectId: string,
  id: number,
  viewer: { userId: number; isOwner: boolean },
): Promise<"deleted" | "not-found" | "not-yours"> {
  const [found] = await db
    .select({ createdBy: boardCheckpoints.createdBy })
    .from(boardCheckpoints)
    .where(isCheckpoint(projectId, id));
  if (!found) return "not-found";
  if (!viewer.isOwner && found.createdBy !== viewer.userId) return "not-yours";
  await db.delete(boardCheckpoints).where(isCheckpoint(projectId, id));
  return "deleted";
}

/**
 * Brings back a checkpoint's drawing, doc or both, after keeping a copy of the
 * board as it is now. One statement, so it happens completely or not at all.
 * Versions go up, so editors still showing the old content get a conflict
 * instead of saving over it. Returns false if there is no such checkpoint.
 */
export async function restoreCheckpoint(
  projectId: string,
  id: number,
  userId: number,
  parts: { drawing: boolean; doc: boolean },
) {
  const { rows } = await db.execute(sql`
    with target as (
      select * from board_checkpoints
      where id = ${id} and project_id = ${projectId}
    ),
    kept as (${copyBoard({
      projectId,
      kind: "restore",
      userId,
      onlyIf: sql`exists (select 1 from target)`,
    })}),
    dropped as (${dropOldest(projectId, "restore")}),
    drawing as (
      insert into canvas_data
        (project_id, elements, app_state, files, thumbnail, updated_at)
      select project_id, coalesce(elements, '[]'), coalesce(app_state, '{}'),
        coalesce(files, '{}'), thumbnail, ${now()}
      from target where ${parts.drawing}::boolean
      on conflict (project_id) do update set
        elements = excluded.elements, app_state = excluded.app_state,
        files = excluded.files, thumbnail = excluded.thumbnail,
        updated_at = excluded.updated_at, saved_by = null,
        version = canvas_data.version + 1
    ),
    doc as (
      insert into doc_data
        (project_id, title, content, has_content, updated_at)
      select project_id, coalesce(doc_title, ''), doc_content,
        doc_has_content, ${now()}
      from target where ${parts.doc}::boolean
      on conflict (project_id) do update set
        title = excluded.title, content = excluded.content,
        has_content = excluded.has_content,
        updated_at = excluded.updated_at, saved_by = null,
        version = doc_data.version + 1
    )
    select id from target`);
  return rows.length > 0;
}
