"use client";

import * as React from "react";
import { Toolbar } from "@base-ui/react/toolbar";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  ChevronDown,
  Code,
  Download,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

type Action = {
  id: string;
  label: string;
  keys?: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  /** Node or mark that makes the button look pressed. */
  active?: string;
};

const BOLD: Action = {
  id: "bold",
  label: "Bold",
  keys: "Ctrl+B",
  icon: Bold,
  active: "bold",
  run: (e) => e.commands.toggleBold(),
};
const ITALIC: Action = {
  id: "italic",
  label: "Italic",
  keys: "Ctrl+I",
  icon: Italic,
  active: "italic",
  run: (e) => e.commands.toggleItalic(),
};
const UNDERLINE: Action = {
  id: "underline",
  label: "Underline",
  keys: "Ctrl+U",
  icon: Underline,
  active: "underline",
  run: (e) => e.commands.toggleUnderline(),
};
const STRIKE: Action = {
  id: "strike",
  label: "Strikethrough",
  keys: "Ctrl+Shift+S",
  icon: Strikethrough,
  active: "strike",
  run: (e) => e.commands.toggleStrike(),
};
const BULLETS: Action = {
  id: "bullets",
  label: "Bullet list",
  keys: "Ctrl+Shift+8",
  icon: List,
  active: "bulletList",
  run: (e) => e.commands.toggleBulletList(),
};
const NUMBERS: Action = {
  id: "numbers",
  label: "Numbered list",
  keys: "Ctrl+Shift+7",
  icon: ListOrdered,
  active: "orderedList",
  run: (e) => e.commands.toggleOrderedList(),
};
const CHECKLIST: Action = {
  id: "checklist",
  label: "Checklist",
  keys: "Ctrl+Shift+9",
  icon: ListChecks,
  active: "taskList",
  run: (e) => e.commands.toggleTaskList(),
};
const QUOTE: Action = {
  id: "quote",
  label: "Quote",
  keys: "Ctrl+Shift+B",
  icon: Quote,
  active: "blockquote",
  run: (e) => e.commands.toggleBlockquote(),
};
const CODE: Action = {
  id: "code",
  label: "Code block",
  keys: "Ctrl+Alt+C",
  icon: Code,
  active: "codeBlock",
  run: (e) => e.commands.toggleCodeBlock(),
};
const DIVIDER: Action = {
  id: "divider",
  label: "Divider",
  icon: Minus,
  run: (e) => e.commands.setHorizontalRule(),
};
const UNDO: Action = {
  id: "undo",
  label: "Undo",
  keys: "Ctrl+Z",
  icon: Undo2,
  run: (e) => e.commands.undo(),
};
const REDO: Action = {
  id: "redo",
  label: "Redo",
  keys: "Ctrl+Y",
  icon: Redo2,
  run: (e) => e.commands.redo(),
};

const TRACKED = [
  BOLD,
  ITALIC,
  UNDERLINE,
  STRIKE,
  BULLETS,
  NUMBERS,
  CHECKLIST,
  QUOTE,
  CODE,
].map((action) => action.active!);

const STYLES = [
  { level: 0, label: "Text", className: "text-sm" },
  { level: 1, label: "Heading 1", className: "font-heading text-xl font-bold" },
  { level: 2, label: "Heading 2", className: "font-heading text-lg font-bold" },
  {
    level: 3,
    label: "Heading 3",
    className: "font-heading text-base font-bold",
  },
] as const;

function setStyle(editor: Editor, level: 0 | 1 | 2 | 3) {
  if (level === 0) editor.commands.setParagraph();
  else editor.commands.setHeading({ level });
}

const TABLE_ACTIONS: { label: string; run: (e: Editor) => void }[] = [
  { label: "Add row below", run: (e) => e.commands.addRowAfter() },
  { label: "Add row above", run: (e) => e.commands.addRowBefore() },
  { label: "Add column right", run: (e) => e.commands.addColumnAfter() },
  { label: "Add column left", run: (e) => e.commands.addColumnBefore() },
  { label: "Delete row", run: (e) => e.commands.deleteRow() },
  { label: "Delete column", run: (e) => e.commands.deleteColumn() },
  { label: "Delete table", run: (e) => e.commands.deleteTable() },
];

const insertTable = (editor: Editor) =>
  editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true });

/** Adds https:// when missing. Returns null for anything that isn't a safe link. */
function cleanUrl(input: string) {
  const value = input.trim();
  if (!value || /\s/.test(value)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) return null; // javascript: etc.
  return /^[^\s@/]+@[^\s@/]+$/.test(value)
    ? `mailto:${value}`
    : `https://${value}`;
}

function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const current = (editor.getAttributes("link").href as string) ?? "";
  const [url, setUrl] = React.useState(current);
  const [invalid, setInvalid] = React.useState(false);

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const href = cleanUrl(url);
        if (!href) {
          setInvalid(true);
          return;
        }
        if (editor.state.selection.empty && !current) {
          // Nothing selected: the address itself becomes the link text.
          editor.commands.insertContent({
            type: "text",
            text: url.trim(),
            marks: [{ type: "link", attrs: { href } }],
          });
        } else {
          editor.chain().extendMarkRange("link").setLink({ href }).run();
        }
        onDone();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor="doc-link">Link address</Label>
        <Input
          id="doc-link"
          inputMode="url"
          value={url}
          aria-invalid={invalid}
          aria-describedby={invalid ? "doc-link-error" : undefined}
          onChange={(e) => {
            setUrl(e.target.value);
            setInvalid(false);
          }}
        />
        {invalid && (
          <p
            id="doc-link-error"
            role="alert"
            className="text-xs text-destructive"
          >
            Enter a web address, such as example.com.
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        {current && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="max-md:h-11"
            onClick={() => {
              editor.chain().extendMarkRange("link").unsetLink().run();
              onDone();
            }}
          >
            Remove link
          </Button>
        )}
        <Button type="submit" size="sm" className="max-md:h-11">
          Apply link
        </Button>
      </div>
    </form>
  );
}

const itemClass =
  "inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-md px-1.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-disabled:pointer-events-none aria-disabled:opacity-40 aria-expanded:bg-muted aria-pressed:bg-foreground/10 max-md:h-11 max-md:min-w-11 [&_svg]:size-4 [&_svg]:shrink-0";

// Pressing a tool must not take the cursor (or a phone's keyboard) away.
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

const Divider = () => (
  <Toolbar.Separator className="mx-1 h-5 w-px shrink-0 bg-border" />
);

export function DocToolbar({
  editor,
  onDownload,
}: {
  editor: Editor;
  onDownload: () => void;
}) {
  const isMobile = useIsMobile();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [linkOpen, setLinkOpen] = React.useState(false);
  // After choosing something in a menu, go back to the text; after Escape,
  // stay on the toolbar.
  const chose = React.useRef(false);
  const finalFocus = () => {
    if (!chose.current) return true;
    chose.current = false;
    // Not just the element: this also puts the cursor where the action left it.
    editor.view.focus();
    return false;
  };

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level:
        ([1, 2, 3] as const).find((level) =>
          e.isActive("heading", { level }),
        ) ?? (0 as const),
      active: TRACKED.filter((name) => e.isActive(name)),
      link: e.isActive("link"),
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  const isActive = (action: Action) =>
    !!action.active && state.active.includes(action.active);
  const isDisabled = (action: Action) =>
    (action === UNDO && !state.canUndo) || (action === REDO && !state.canRedo);

  const tool = (action: Action) => (
    <Toolbar.Button
      key={action.id}
      className={itemClass}
      aria-label={action.label}
      aria-pressed={action.active ? isActive(action) : undefined}
      title={action.keys ? `${action.label} (${action.keys})` : action.label}
      disabled={isDisabled(action)}
      onMouseDown={keepFocus}
      onClick={() => {
        editor.view.focus();
        action.run(editor);
      }}
    >
      <action.icon />
    </Toolbar.Button>
  );

  const styleLabel = STYLES[state.level].label;

  const styleMenu = (
    <DropdownMenu>
      <Toolbar.Button
        render={<DropdownMenuTrigger />}
        aria-label={`Text style: ${styleLabel}`}
        className={cn(itemClass, "w-28 justify-between px-2 max-md:w-auto")}
      >
        <span className="max-md:hidden">{styleLabel}</span>
        <span className="md:hidden">
          {state.level ? `H${state.level}` : "Aa"}
        </span>
        <ChevronDown className="opacity-60" />
      </Toolbar.Button>
      <DropdownMenuContent finalFocus={finalFocus}>
        {STYLES.map((style) => (
          <DropdownMenuItem
            key={style.level}
            className={cn("max-md:min-h-11", style.className)}
            onClick={() => {
              chose.current = true;
              setStyle(editor, style.level);
            }}
          >
            {style.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (isMobile) {
    const fromSheet = (run: (e: Editor) => void) => () => {
      chose.current = true;
      run(editor);
      setMoreOpen(false);
    };

    return (
      <>
        <Toolbar.Root
          aria-label="Formatting"
          className="flex h-12 w-full shrink-0 items-center justify-between border-b bg-background px-1"
        >
          {styleMenu}
          {[BOLD, ITALIC, BULLETS, NUMBERS, UNDO].map(tool)}
          <Toolbar.Button
            className={itemClass}
            aria-label="More formatting"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
          >
            <MoreHorizontal />
          </Toolbar.Button>
        </Toolbar.Root>

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetContent
            side="bottom"
            finalFocus={finalFocus}
            className="max-h-[80svh] overflow-y-auto rounded-t-2xl pb-4"
          >
            <SheetHeader className="p-4">
              <SheetTitle>More formatting</SheetTitle>
            </SheetHeader>
            <div className="grid grid-cols-2 gap-1 px-2">
              {[UNDERLINE, STRIKE, CHECKLIST, QUOTE, CODE, DIVIDER, REDO].map(
                (action) => (
                  <Button
                    key={action.id}
                    variant="ghost"
                    aria-pressed={action.active ? isActive(action) : undefined}
                    disabled={isDisabled(action)}
                    className="h-11 justify-start gap-3 rounded-lg aria-pressed:bg-foreground/10"
                    onClick={fromSheet(action.run)}
                  >
                    <action.icon />
                    {action.label}
                  </Button>
                ),
              )}
              {(state.inTable
                ? TABLE_ACTIONS
                : [{ label: "Table", run: insertTable }]
              ).map((action) => (
                <Button
                  key={action.label}
                  variant="ghost"
                  className="h-11 justify-start gap-3 rounded-lg"
                  onClick={fromSheet(action.run)}
                >
                  <TableIcon />
                  {action.label}
                </Button>
              ))}
            </div>
            <div className="mt-3 border-t px-2 pt-3">
              <Button
                variant="ghost"
                className="h-11 w-full justify-start gap-3 rounded-lg"
                onClick={() => {
                  onDownload();
                  setMoreOpen(false);
                }}
              >
                <Download />
                Download as Markdown
              </Button>
            </div>
            <div className="mt-3 border-t px-4 pt-4">
              <LinkForm editor={editor} onDone={fromSheet(() => {})} />
            </div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <div className="shrink-0 overflow-x-auto border-b bg-background">
      <Toolbar.Root
        aria-label="Formatting"
        className="mx-auto flex h-11 w-max items-center gap-0.5 px-2"
      >
        {styleMenu}
        <Divider />
        {[BOLD, ITALIC, UNDERLINE, STRIKE].map(tool)}

        <Popover open={linkOpen} onOpenChange={setLinkOpen}>
          <Toolbar.Button
            render={<PopoverTrigger />}
            aria-label="Link"
            title="Link"
            className={cn(itemClass, state.link && "bg-foreground/10")}
          >
            <LinkIcon />
          </Toolbar.Button>
          <PopoverContent finalFocus={finalFocus}>
            <LinkForm
              editor={editor}
              onDone={() => {
                chose.current = true;
                setLinkOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>

        <Divider />
        {[BULLETS, NUMBERS, CHECKLIST].map(tool)}
        <Divider />
        {[QUOTE, CODE].map(tool)}

        <DropdownMenu>
          <Toolbar.Button
            render={<DropdownMenuTrigger />}
            aria-label="Table"
            title="Table"
            className={cn(itemClass, state.inTable && "bg-foreground/10")}
          >
            <TableIcon />
          </Toolbar.Button>
          <DropdownMenuContent finalFocus={finalFocus}>
            <DropdownMenuItem
              disabled={state.inTable}
              onClick={() => {
                chose.current = true;
                insertTable(editor);
              }}
            >
              Insert table
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {TABLE_ACTIONS.map((action) => (
              <DropdownMenuItem
                key={action.label}
                disabled={!state.inTable}
                onClick={() => {
                  chose.current = true;
                  action.run(editor);
                }}
              >
                {action.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {tool(DIVIDER)}
        <Divider />
        {[UNDO, REDO].map(tool)}
        <Divider />
        <Toolbar.Button
          className={itemClass}
          aria-label="Download as Markdown"
          title="Download as Markdown"
          onClick={onDownload}
        >
          <Download />
        </Toolbar.Button>
      </Toolbar.Root>
    </div>
  );
}
