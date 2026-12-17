# Inkline

A whiteboard with a doc on the other side. Describe an idea, and AI draws the diagram and writes the doc. Both stay normal, editable content.

![A flowchart on an Inkline whiteboard](public/screenshots/whiteboard-light.webp)

![The same board's doc, with a checklist and a table](public/screenshots/doc-light.webp)

## What it does

- **AI Helper:** one idea becomes a new board with a diagram and a matching doc.
- **Whiteboard:** Excalidraw, with AI that adds diagrams to the canvas as normal shapes.
- **Lists on the whiteboard:** type `- ` for a bullet or `[] ` for a checkbox, press Enter for the next item, and click a box to tick it.
- **The right AI model for the job:** one leads on drawings and code, another on docs. If it's busy or out of requests, the next one takes over. You see what it's doing, and which model did the work.
- **Code beside a diagram:** ask for code with any diagram and it arrives as cards linked to the shapes they belong to. The Code Snippets type draws only the code.
- **Docs:** headings, checklists, tables and code. AI text streams in as a draft that you keep or discard. Docs download as Markdown.
- **Sharing:** a view-only public link, or invitations by email to view or edit.
- **Boards:** rename, archive, restore and delete.
- **Each side can build on the other:** AI can draw a diagram from the board's doc, or write a doc from its whiteboard.
- **Checkpoints:** save a version of a board, preview it, and restore the drawing, the doc or both. One is also kept each day a board changes, and one before every restore.
- **Account:** deleting it removes every board, doc, invitation and AI request.

Two people can edit the same board, but not live: there are no shared cursors. If both change the same thing, the second person chooses which copy to keep.

## Built with

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Excalidraw, Tiptap, Clerk, Neon Postgres with Drizzle, and AI models from OpenRouter, Groq and Google.

## How it fits together

```mermaid
flowchart LR
  Editors["Whiteboard and doc editors"] --> Stores["Autosave stores"]
  Stores --> API["API routes"]
  API --> Guard["guardBoard: who may do what"]
  Guard --> DB[("Neon Postgres")]
  API --> Limit["Daily AI limits"] --> Models["GLM, GPT-OSS, Gemini"]
  Public["/s/… public link"] --> Read["View-only content"] --> DB
```

| Where                                       | What                                                         |
| ------------------------------------------- | ------------------------------------------------------------ |
| `app/api`                                   | Routes. Each one starts with `guardBoard` or `getLocalUser`. |
| `lib/getBoardAccess.ts`                     | The only place that decides who can open or edit a board.    |
| `lib/autoSaver.ts`, `lib/versionedSaver.ts` | Autosave, retries and conflicts, for both editors.           |
| `lib/ai/models.ts`                          | Every AI model, and which one leads for each job.            |
| `lib/ai/ask.ts`                             | Asks a model, and moves on to the next when it can't answer. |
| `lib/aiLimit.ts`                            | AI limits per person and for the whole app.                  |
| `lib/checkpoints.ts`                        | Saving, restoring and limiting checkpoints.                  |
| `db/schema.ts`, `drizzle/`                  | Tables and migrations.                                       |

## Decisions worth explaining

**Saving never overwrites someone else's work.** Every save names the version it started from, and the database only accepts it if that is still the newest. Otherwise the person chooses a copy. A lost reply isn't mistaken for a conflict, because each save also carries the id of the editing session.

**Restoring can't lose work.** One SQL statement keeps a copy of the current board and brings the old one back, so it happens completely or not at all. It also raises the version, so a tab still showing the old content can't save over it. The daily checkpoint is part of the save's own statement: it sees the content from before the save and adds no extra trip to the database.

**AI limits hold under parallel requests.** Checking and counting happen in one SQL statement. Reading the count first and adding to it afterwards would let requests sent together all pass. A request that fails before producing anything is given back.

**No single AI service is relied on.** Free models run out, stall or stop halfway. A model that refuses, stays silent or sends an unusable diagram is replaced by the next one, and one that is out of requests is left alone for a while. Diagrams also get a check in plain code: unlabelled boxes, overlaps, or arrows through other shapes earn a second try, and the better drawing is kept. The models were ordered by drawing the same requests with each and comparing the results.

**AI text is separate until a person accepts it.** A draft is its own node inside the doc. Viewers and public links never receive drafts: they are removed on the server, not hidden in the browser.

**No access looks like no board.** Both answer 404, so board ids can't be probed. Invitations match only an email address that Clerk has verified.

**Accounts are recognised by Clerk's id, not by email,** so changing an email address keeps the boards.

## Run it

You need Node 20.9 or newer, and free accounts with [Neon](https://neon.tech), [Clerk](https://clerk.com) and at least one AI service: [OpenRouter](https://openrouter.ai), [Groq](https://groq.com) or [Google AI Studio](https://aistudio.google.com).

```bash
npm install
cp .env.example .env   # then fill it in
npm run db:migrate
npm run dev
```

## Checks

| Command                             | What it does                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run typecheck`                 | TypeScript                                                                                |
| `npm run lint`                      | ESLint                                                                                    |
| `npm test`                          | Routes and logic, against an in-memory Postgres built from the real migrations            |
| `npm run build && npm run test:e2e` | What a visitor sees, in a real browser. Run `npx playwright install chromium` once first. |

None of them needs an account or a key, so GitHub Actions runs them all on every pull request.

The route tests call each board route as owner, editor, viewer, stranger and signed out.

## Deploy to Vercel

1. Add the variables from `.env.example` to the project.
2. Run `npm run db:migrate` with the production `DATABASE_URL` before deploying code that needs a new migration.
3. In Clerk, turn off "Allow users to delete their accounts". Settings has its own button, which also deletes the boards.
4. For the demo button, make a board, turn on its public link, and set `DEMO_SHARE_TOKEN` to the part after `/s/`.
