// Loaded into the server by playwright.config.ts, before Next starts.
//
// Answers the Neon driver's HTTP calls from an in-memory Postgres built from the
// real migrations. The built app runs unchanged, with no database account.
import { PGlite, types } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

const TOKEN = "e2e-demo";
const HIDDEN = "Nobody has reviewed this AI text";

// Neon sends every value as text and the driver converts it.
const asText = Object.fromEntries(
  Object.values(types).map((id) => [id, (value) => value]),
);

const paragraph = (text) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});

async function start() {
  const client = new PGlite();
  await migrate(drizzle({ client }), { migrationsFolder: "drizzle" });
  await client.query(`insert into users (email) values ('e2e@example.com')`);
  await client.query(
    `insert into boards (project_id, user_id, name, share_token)
     values ('demo', 1, 'Demo board', $1)`,
    [TOKEN],
  );
  await client.query(
    `insert into doc_data (project_id, title, content, has_content)
     values ('demo', 'Demo doc', $1, true)`,
    [
      {
        type: "doc",
        content: [
          paragraph("Written by a person."),
          {
            type: "aiDraft",
            attrs: { id: "d" },
            content: [paragraph(HIDDEN)],
          },
        ],
      },
    ],
  );
  return client;
}

let db;
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (!url.endsWith(".invalid/sql")) return realFetch(input, init);

  const client = await (db ??= start());
  const { query, params } = JSON.parse(init.body);
  const result = await client.query(query, params, {
    rowMode: "array",
    parsers: asText,
  });
  return Response.json({
    command: "",
    rowCount: result.rows.length,
    fields: result.fields,
    rows: result.rows,
  });
};
