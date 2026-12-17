import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  // Null only for accounts from before this column existed, until they sign in.
  clerkId: text("clerk_id").unique(),
  name: text("name"),
  email: text("email").notNull().unique(),
  credits: integer("credits").default(3),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boards = pgTable("boards", {
  id: serial("id").primaryKey(),
  projectId: varchar("project_id").notNull().unique(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  // Set while archived: view-only, and visible to the owner alone.
  archivedAt: timestamp("archived_at"),
  // Secret part of the public view-only link (/s/…); null while it's off.
  shareToken: text("share_token").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/** People a board is shared with, by email: they may not have an account yet. */
export const boardMembers = pgTable(
  "board_members",
  {
    projectId: varchar("project_id")
      .notNull()
      .references(() => boards.projectId, { onDelete: "cascade" }),
    /** Lower case. Matched against the email Clerk has verified. */
    email: text("email").notNull(),
    role: text("role", { enum: ["viewer", "editor"] }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.email] }),
    index("board_members_email_idx").on(table.email),
  ],
);

export const canvasData = pgTable("canvas_data", {
  id: serial("id").primaryKey(),
  // One canvas row per board → unique, so we can upsert on it.
  projectId: varchar("project_id")
    .notNull()
    .unique()
    .references(() => boards.projectId, { onDelete: "cascade" }),
  elements: jsonb("elements").$type<unknown[]>().default([]),
  appState: jsonb("app_state").$type<Record<string, unknown>>().default({}),
  files: jsonb("files").$type<Record<string, unknown>>().default({}),
  // base64 PNG/JPEG data-URI preview of the canvas; null when the board is empty
  thumbnail: text("thumbnail"),
  // Same meaning as in doc_data: protects against overwriting a newer drawing.
  version: integer("version").notNull().default(1),
  savedBy: varchar("saved_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const docData = pgTable("doc_data", {
  id: serial("id").primaryKey(),
  // One doc per board → unique, like canvas_data.
  projectId: varchar("project_id")
    .notNull()
    .unique()
    .references(() => boards.projectId, { onDelete: "cascade" }),
  title: text("title").notNull().default(""),
  // Tiptap document JSON. Unreviewed AI text is an "aiDraft" node inside it.
  content: jsonb("content").$type<Record<string, unknown>>(),
  // True when there is a title or any text; drives the dashboard "Doc" label.
  hasContent: boolean("has_content").notNull().default(false),
  // Goes up by one per save, so a tab holding an old copy can't overwrite a newer one.
  version: integer("version").notNull().default(1),
  // Which editor session wrote this version (see lib/docStore.ts).
  savedBy: varchar("saved_by"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * Earlier states of a board that people can go back to: its drawing and doc
 * together. Written and read through lib/checkpoints.ts.
 */
export const boardCheckpoints = pgTable(
  "board_checkpoints",
  {
    id: serial("id").primaryKey(),
    projectId: varchar("project_id")
      .notNull()
      .references(() => boards.projectId, { onDelete: "cascade" }),
    // "restore" is the safety copy made just before going back.
    kind: text("kind", { enum: ["manual", "auto", "restore"] }).notNull(),
    name: text("name"),
    // Set on automatic ones only, so there can be just one per day.
    day: date("day", { mode: "string" }),
    // Null for automatic ones, and once that person deletes their account.
    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    // Null in these means the board had no drawing, or no doc, at that time.
    elements: jsonb("elements").$type<unknown[]>(),
    appState: jsonb("app_state").$type<Record<string, unknown>>(),
    files: jsonb("files").$type<Record<string, unknown>>(),
    thumbnail: text("thumbnail"),
    docTitle: text("doc_title"),
    docContent: jsonb("doc_content").$type<Record<string, unknown>>(),
    docHasContent: boolean("doc_has_content").notNull().default(false),
    /** The moment this is the state of. */
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("board_checkpoints_one_per_day").on(table.projectId, table.day),
  ],
);

/** AI requests counted per day, for each person ("user:1") and for the app ("app"). */
export const aiUsage = pgTable(
  "ai_usage",
  {
    key: text("key").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.key, table.day] })],
);

/** What each person asked AI for. Only ever shown to them. */
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Name of the tool or doc type, such as "Flowchart". */
    kind: text("kind").notNull(),
    prompt: text("prompt").notNull(),
    // Null until a board exists for it, and again once that board is deleted.
    projectId: varchar("project_id").references(() => boards.projectId, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("ai_requests_user_idx").on(table.userId, table.createdAt)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Board = typeof boards.$inferSelect;
export type BoardMember = typeof boardMembers.$inferSelect;
export type CanvasData = typeof canvasData.$inferSelect;
export type DocData = typeof docData.$inferSelect;
