# Docs for Inkline: plan

Status: design decisions made on 2026-12-15. Engineering review still needed. Nothing here is built yet.

## Goal

Give people a place in Inkline to write documents, not only draw on the whiteboard. They can write a doc themselves or have AI generate one, then edit the result with proper formatting and save it.

## Requirements (from the request)

1. Write and update a doc.
2. Save it, and find the saved content on return.
3. Generate a doc with AI.
4. Edit AI-generated content the same way as hand-written content.
5. Proper formatting while editing.

## What already exists

| Piece | Where | State today |
|---|---|---|
| Whiteboard/Doc switch | `components/custom/BoardHeader.tsx` | Works. Uses `?view=doc` on the board URL. |
| Doc view | `components/custom/BoardDocument.tsx` | Title input and plain textarea. Nothing is loaded or saved. |
| Save button | `BoardHeader.tsx`, `BoardCanvasProvider.tsx` | Runs whichever save function the open view registers. The doc view registers none, so Save is disabled there. |
| Autosave | `components/custom/Whiteboard.tsx` | Saves 5 seconds after the last change, and when leaving the view. |
| Save API with ownership check | `app/api/canvas/route.ts` | One saved row per board. A docs API can follow the same shape. |
| AI panel and button | `AiSidebar.tsx`, `AiButton.tsx` | Tied to the canvas. Presets create diagrams only. |
| AI route with model fallback | `app/api/ai/generate/route.ts` | Uses Gemini. Returns diagram JSON only. |
| UI components | `components/ui/` | Toolbar parts are available: toggle group, dropdown, popover, tooltip, skeleton, toast, alert dialog. |
| Theme | `app/globals.css` | Light and dark color variables, Inter for text, Nunito Sans loaded as the heading font. |

## Existing problems docs would inherit

- **"Saved" can be false.** `saveCanvas` in `Whiteboard.tsx` catches its own errors, so `handleSave` in `BoardHeader.tsx` shows "Saved" even when the save failed.
- **A failed load can erase a drawing.** In `Whiteboard.tsx`, a failed `GET /api/canvas` returns `null`, so the canvas opens empty with `lastSavedVersion` unset. The first change event then passes the "has it changed" check and autosaves the empty scene over the stored one. Found by reading the code, not reproduced.
- **AI failures are silent.** `AiSidebar.tsx` removes the placeholder and logs to the console. The person sees nothing explaining what happened.

## Approved design decisions

- **D4, where docs live:** each board has exactly one doc, opened with the existing Whiteboard/Doc switch (`?view=doc`). No separate docs list and no new dashboard navigation.

- **D5, formatting tools:** one fixed 44px toolbar directly under the board header, always visible. No floating selection toolbar and no `/` menu.
- **D6, formats at launch:** headings 1 to 3, bold, italic, underline, strikethrough, links, bullet and numbered lists, checklists, quotes, code blocks, tables, divider lines, undo and redo. AI output and pasted content use the same set. Images are not included.
- **D7, AI placement:** the same floating AI button and panel as the whiteboard (`AiButton.tsx`, `AiSidebar.tsx` look and open behavior), with document types in place of diagram types. The panel overlays the right side of the doc while open. Accepted tradeoff: it covers part of the text on laptops.
- **D8, AI and existing text:** generated text is inserted at the cursor with a highlight and Keep and Discard buttons. It never changes or removes existing text. In an empty doc it fills the page the same way.
- **D9, while AI writes:** text appears live in the doc as it is generated, with a Stop button. Stop keeps what has arrived and then offers Keep or Discard. This needs a streaming AI route.
- **D10, saving:** the doc autosaves shortly after typing pauses and when leaving the view. The header shows "Saving" then "Saved", with no pop-up. The Save button and Ctrl+S (Cmd+S on Mac) save immediately.
- **D11, failed saves:** the header shows "Not saved, retrying" and retries automatically. Leaving the page with unsaved text triggers the browser's leave warning. The header never says "Saved" after a failed save, on the doc or the whiteboard. No offline copy is kept, so a crash while offline can still lose the latest text.
- **D12, failed loads:** the doc shows "Couldn't load this doc" with a Try again button and no editable page. Nothing can be saved until loading has succeeded. The whiteboard gets the same protection in this work.
- **D13, AI failures:** a message inside the AI panel says what went wrong (busy, offline or unfinished), keeps the request text and offers Try again. Text that already arrived stays in the doc with Keep and Discard.
- **D14, empty doc:** the cursor is ready in the "Untitled document" title. Below it, "Start writing, or draft with AI:" and four plain links: Product brief, Meeting notes, Technical spec, Project plan. A link opens the AI panel with that type chosen. The links disappear once the person types. These four are also the document types in the AI panel.
- **D15, leaving before Keep or Discard:** the AI draft is saved and still marked. On return it is highlighted with Keep and Discard. The mark is stored with the doc.
- **D16, page style:** the doc sits directly on `--background` in one column. The current card, border, shadow and `bg-muted/20` backdrop in `BoardDocument.tsx` are removed.
- **D17, text style:** body Inter 16px, line height 1.7. Headings Nunito Sans (`--font-heading`): title 32px, then 24, 20 and 18px for heading levels 1 to 3. Column about 70 characters wide. More space above a heading than below it. Colors come from the existing variables in `globals.css`, light and dark.
- **D18, phone toolbar:** text style, bold, italic, lists, undo and a More button, each at least 44px. More opens the remaining formats in a bottom panel.
- **D19, phone AI panel:** the same floating panel as on laptops. Accepted tradeoff: it covers the doc, so people close it to see the draft. To make that work, closing the panel never cancels a draft in progress, and Stop sits with the arriving text where Keep and Discard appear.
- **D20, phone header (both views):** back, board name, the Whiteboard/Doc switch, one combined save button and status, and the account avatar holding a small menu with the theme setting. The logo is hidden. A failed save is always visible.
- **D21, accessibility:** one Tab reaches the toolbar and arrow keys move within it. Every button has a name, a visible focus ring and a pressed state where it applies. Standard shortcuts work (Ctrl+B and so on). Screen readers hear when AI starts, finishes or fails and when a save fails, not each word as it arrives. Text contrast is at least 4.5:1. Checked with a real screen reader before launch.
- **D22, dashboard cards:** a board with a written doc shows a small "Doc" label on its card. The label opens the board at the doc.
- **D23, AI and the drawing:** when the board has a drawing, the AI panel shows a "Use what's on the whiteboard" checkbox, off by default. When on, the drawing's labels and connections are sent to Gemini with the request.

## Screen structure

```
/dashboard
  -> /board/[projectId]            Whiteboard (default)
  -> /board/[projectId]?view=doc   Doc

+------------------------------------------------------+
| <  Board name     [Whiteboard | Doc]     save status |  board header, 56px
+------------------------------------------------------+
| formatting toolbar                                   |  44px
+------------------------------------------------------+
|            Doc title                                 |
|            Body text, one column                     |
+------------------------------------------------------+
```

What people notice, in order: the doc itself, then the toolbar, then the save status.

## What people see in each state

| Feature | Loading | Empty | Error | Success | Partial |
|---|---|---|---|---|---|
| Doc page | Grey placeholder lines in the text column, tools disabled | Title cursor and AI starter links (D14) | "Couldn't load this doc" and Try again, not editable (D12) | Doc opens, ready to edit | Not applicable, the doc loads whole |
| Saving | "Saving" in the header | No status until the first change | "Not saved, retrying" (D11) | "Saved" (D10) | Not applicable |
| AI writing | Text appears live, with Stop (D9) | Generate is disabled until the request has text | Message in the panel with Try again (D13) | Highlighted text with Keep and Discard (D8) | Text so far stays, with Keep and Discard (D9, D13) |

## User journey

| Step | The person does | They feel | What supports it |
|---|---|---|---|
| 1 | Opens the Doc tab on a board for the first time | Curious, unsure what it is for | Title cursor and AI starter links (D14) |
| 2 | Picks "Product brief" and describes it | Hopeful | Panel opens with the type chosen (D7, D14) |
| 3 | Watches the draft arrive | In control | Live text and Stop (D9) |
| 4 | Checks the draft | Careful | Highlight, Keep and Discard (D8) |
| 5 | Edits it | Focused | Fixed toolbar, same formats for AI and typed text (D5, D6) |
| 6 | Loses connection for a moment | Worried, then reassured | "Not saved, retrying" (D11) |
| 7 | Returns the next day | Trusting | The doc is as they left it (D10, D12) |

## Engineering decisions

Made while building (2026-12-15), without a separate engineering review.

- **Editor library.** Tiptap 3 (MIT license). AI writes Markdown, which is converted into normal editor blocks.
- **Storage.** Table `doc_data`, one row per board, holding the title and Tiptap JSON. Unreviewed AI text is an `aiDraft` block inside the doc. Any other database needs the table too (`npm run db:push`).
- **Streaming format.** `/api/ai/doc` sends one JSON event per line. Unfinished table rows are held back until they can be shown as a table.
- **Edits in two tabs.** Each save carries the version it started from. An outdated save is refused, and the person picks which copy to keep.
- **AI prompt source.** The docs route accepts only the four known document types plus the person's request, up to 4,000 characters.
- **Unreadable docs.** A stored doc the editor can't read counts as a failed load, so it is never replaced by a blank page.
- **AI usage limits (still open).** `users.credits` exists in the schema but nothing reads it, so AI requests have no limit today.

## NOT in scope

| Left out | Why |
|---|---|
| Docs separate from boards, or several per board | Each board has one doc (D4). |
| Floating selection toolbar and `/` menu | One fixed toolbar covers formatting (D5). |
| Images in docs | Needs file storage, which the app doesn't have (D6). |
| Replacing a whole doc with AI in one step | AI only inserts, so existing text is never at risk (D8). |
| Offline copy and crash recovery | Retry and the leave warning cover most failures (D11). |
| Separate phone layout for the AI panel | The floating panel is used on every screen size (D19). |
| Doc text previews on dashboard cards | A Doc label is enough to find a doc (D22). |
| DESIGN.md | Not part of this feature. `/design-consultation` can create one from the current theme. |

No follow-up items were proposed for TODOS.md. Everything above was settled by a decision in this review.

## Implementation Tasks

Each task comes from a decision above. P1 is needed to launch; P2 belongs in the same branch. Time estimates are rough. The project has no automated tests, so checks are manual unless the engineering review adds a test setup.

- [x] **T1 (P1, human: ~1 day / CC: ~20min)**: Doc storage and API. Store one doc per board with an ownership check.
  - Surfaced by: D4, D15
  - Files: `db/schema.ts`, `app/api/doc/route.ts`
  - Verify: a saved doc returns after a reload; another account's board ID returns 404.
- [x] **T2 (P1, human: ~3 days / CC: ~45min)**: Doc editor. Replace the textarea with a formatted editor and fixed toolbar.
  - Surfaced by: D5, D6, D16, D17
  - Files: `components/custom/BoardDocument.tsx`, `components/custom/DocToolbar.tsx`, `app/globals.css`
  - Verify: every format in D6 works, survives a reload, and reads well in light and dark mode.
- [x] **T3 (P1, human: ~1.5 days / CC: ~30min)**: Saving. Autosave docs and report save status truthfully in both views.
  - Surfaced by: D10, D11
  - Files: `BoardCanvasProvider.tsx`, `BoardHeader.tsx`, `BoardDocument.tsx`, `Whiteboard.tsx` in `components/custom/`
  - Verify: go offline and edit. The header shows "Not saved, retrying", closing the tab warns, and reconnecting saves.
- [x] **T4 (P1, human: ~1 day / CC: ~20min)**: Loading. Block editing and saving until a doc or whiteboard has loaded.
  - Surfaced by: D12
  - Files: `components/custom/BoardDocument.tsx`, `components/custom/Whiteboard.tsx`
  - Verify: make the load request fail and wait 10 seconds. No save is sent, Try again works, and the stored drawing is unchanged.
- [x] **T5 (P1, human: ~1.5 days / CC: ~30min)**: AI route. Add a streaming route that generates docs.
  - Surfaced by: D9, D13
  - Files: `app/api/ai/doc/route.ts`, `lib/aiPrompts.ts`
  - Verify: text arrives in pieces, stopping ends the request, and a busy model returns a clear error.
- [x] **T6 (P1, human: ~3 days / CC: ~50min)**: AI in the doc. Add the AI panel, live text, Stop, Keep and Discard.
  - Surfaced by: D7, D8, D9, D13, D15, D19
  - Files: `components/custom/DocAiPanel.tsx`, `components/custom/AiButton.tsx`, `components/custom/BoardDocument.tsx`
  - Verify: generate into a doc with text, then Discard. The original is unchanged. Leave mid-draft and return to find it still marked.
- [x] **T7 (P2, human: ~1 day / CC: ~25min)**: AI from the drawing. Let AI use the whiteboard's labels and connections.
  - Surfaced by: D23
  - Files: `app/api/ai/doc/route.ts`, `components/custom/DocAiPanel.tsx`
  - Verify: a saved flowchart produces a draft that names its steps. The checkbox is hidden when the board has no drawing.
- [x] **T8 (P2, human: ~0.5 day / CC: ~15min)**: Empty doc. Show a title cursor and four AI starter links.
  - Surfaced by: D14
  - Files: `components/custom/BoardDocument.tsx`
  - Verify: each link opens the panel with its type chosen, and typing hides the links.
- [x] **T9 (P2, human: ~1.5 days / CC: ~35min)**: Phone layout. Adapt the toolbar and board header for phones.
  - Surfaced by: D18, D20
  - Files: `components/custom/DocToolbar.tsx`, `components/custom/BoardHeader.tsx`
  - Verify: at 375px nothing overflows, buttons are at least 44px, and save failures are visible in both views.
- [ ] **T10 (P1, human: ~1.5 days / CC: ~25min)**: Accessibility. Support keyboard and screen reader use throughout.
  - Surfaced by: D21
  - Files: `components/custom/DocToolbar.tsx`, `components/custom/DocAiPanel.tsx`, `components/custom/BoardHeader.tsx`
  - Verify: write, format, generate and keep a draft without a mouse, then repeat with a screen reader.
  - Status: keyboard use and contrast are done. The screen reader pass is still to do.
- [x] **T11 (P2, human: ~2h / CC: ~10min)**: Dashboard cards. Show a Doc label on boards with a written doc.
  - Surfaced by: D22
  - Files: `components/custom/BoardCard.tsx`, `lib/getUserBoards.ts`
  - Verify: the label appears only when the doc has content, and opens the board at the doc.

## Design Review Completion Summary

```
+====================================================================+
|         DESIGN PLAN REVIEW: COMPLETION SUMMARY                     |
+====================================================================+
| System Audit         | No DESIGN.md; doc view, AI panel, header,   |
|                      | dashboard cards                             |
| Step 0               | 2/10, all 7 areas reviewed                  |
| Pass 1  (Info Arch)  | 2/10 -> 9/10                                |
| Pass 2  (States)     | 1/10 -> 9/10                                |
| Pass 3  (Journey)    | 5/10 -> 9/10                                |
| Pass 4  (AI Slop)    | 5/10 -> 8/10                                |
| Pass 5  (Design Sys) | 4/10 -> 8/10                                |
| Pass 6  (Responsive) | 1/10 -> 7/10                                |
| Pass 7  (Decisions)  | 2 resolved, 0 deferred                      |
+--------------------------------------------------------------------+
| NOT in scope         | written (8 items)                           |
| What already exists  | written                                     |
| TODOS.md updates     | 0 items proposed                            |
| Approved Mockups     | 0 generated (no image API key), 0 approved  |
| Decisions made       | 20 added to plan                            |
| Decisions deferred   | 0                                           |
| Overall design score | 1/10 -> 7/10                                |
+====================================================================+
```

The overall score is the lowest pass. Pass 6 stays at 7 because the AI panel covers the doc on phones (D19). Pass 4 loses points for the gradient on the shared AI button (D7). Pass 1 loses one for the panel covering part of the doc on laptops (D7), and Pass 2 loses one for having no crash recovery (D11). All four were accepted during the review.

### Unresolved Decisions

None for design. The technical choices are listed under Engineering decisions.

## GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 0 | not run | none |
| Outside Review | Codex, from `/plan-design-review` | Independent 2nd opinion | 0 | disabled | none |
| Eng Review | `/plan-eng-review` | Architecture & tests (required) | 0 | not run | none |
| Design Review | `/plan-design-review` | UI/UX gaps | 1 | issues_open | score: 1/10 → 7/10, 20 decisions |
| DX Review | `/plan-devex-review` | Developer experience gaps | 0 | not run | none |

- **OUTSIDE COVERAGE:** Codex, design phase: disabled in settings and not installed, so it did not run. The in-house second reader was offered and skipped.
- **VERDICT:** No review is CLEAR. Design has no open decisions but scores 7/10, below the 8/10 needed to clear, because of the accepted phone AI panel tradeoff. Eng review required.

NO UNRESOLVED DECISIONS
