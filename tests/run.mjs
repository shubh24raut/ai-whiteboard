// VS Code opens Windows terminals at "c:\…" and Vitest then loads itself twice,
// as c: and C:. Starting it from one spelling avoids that.
import { spawnSync } from "node:child_process";
import path from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitest = path.join(cwd, "node_modules/vitest/vitest.mjs");
const args = process.argv.slice(2);
const { status } = spawnSync(
  process.execPath,
  [vitest, ...(args.length ? args : ["run"])],
  { cwd, stdio: "inherit" },
);
process.exit(status ?? 1);
