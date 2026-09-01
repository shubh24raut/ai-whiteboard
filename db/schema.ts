import {
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Board = typeof boards.$inferSelect;
export type CanvasData = typeof canvasData.$inferSelect;
