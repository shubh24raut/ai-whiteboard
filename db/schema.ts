import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Board = typeof boards.$inferSelect;
export type CanvasData = typeof canvasData.$inferSelect;
export type DocData = typeof docData.$inferSelect;
