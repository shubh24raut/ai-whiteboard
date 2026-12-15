import { vi } from "vitest";

// Each test file gets its own in-memory Postgres, built from the same
// migrations as production. Only the login and Next's cache are faked.
vi.mock("@/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const schema = await import("@/db/schema");
  const db = drizzle({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { ...schema, db };
});

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

vi.mock("@clerk/nextjs/server", async () => {
  const { session } = await import("./helpers");
  return {
    auth: async () => ({ userId: session.person?.id ?? null }),
    currentUser: async () => session.person,
    clerkClient: async () => ({ users: { deleteUser: session.deleteUser } }),
  };
});
