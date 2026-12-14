// Verify that policy tools reject representative regressions. Each fixture is isolated.
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const sourceRoot = resolve("src/client");
function removeFixture(directory) {
  if (
    !directory.startsWith(sourceRoot + "/") &&
    !directory.startsWith(sourceRoot + "\\")
  )
    throw new Error("Fixture escaped source root");
  rmSync(directory, { recursive: true });
}
const cloneBody = Array.from(
  { length: 25 },
  (_, i) => `  value += input * ${i + 1};`,
).join("\n");
const controls = [
  {
    name: "bare Node built-ins in client code",
    gate: "architecture",
    pattern: /client-no-node-core/,
    files: { "builtin.ts": 'import "fs";\n' },
  },
  {
    name: "conditional hooks",
    gate: "lint",
    pattern: /react-hooks\/rules-of-hooks/,
    files: {
      "Broken.tsx":
        'import { useState } from "react";\nexport function Broken({active}: {active: boolean}) { if (active) { useState(0); } return null; }\n',
    },
  },
  {
    name: "unhandled promises",
    gate: "lint",
    pattern: /no-floating-promises/,
    files: { "broken.ts": 'Promise.resolve("unhandled");\n' },
  },
  {
    name: "circular dependencies",
    gate: "architecture",
    pattern: /no-cycles/,
    files: { "a.ts": 'import "./b.js";\n', "b.ts": 'import "./a.js";\n' },
  },
  {
    name: "client/server boundary",
    gate: "architecture",
    pattern: /client-boundary/,
    files: { "boundary.ts": 'import "../../server/app.js";\n' },
  },
  {
    name: "unused files",
    gate: "unused",
    pattern: /Unused files/,
    files: { "orphan.ts": "export const abandonedFeature = 42;\n" },
  },
  {
    name: "duplicate implementations",
    gate: "duplicates",
    pattern: /threshold|duplicates/i,
    files: {
      "first.ts": `export function first(input: number) {\n  let value = 0;\n${cloneBody}\n  return value;\n}\n`,
      "second.ts": `export function second(input: number) {\n  let value = 0;\n${cloneBody}\n  return value;\n}\n`,
    },
  },
];
for (const control of controls) {
  const directory = mkdtempSync(join(sourceRoot, "quality-fixture-"));
  try {
    for (const [name, content] of Object.entries(control.files))
      writeFileSync(join(directory, name), content, { flag: "wx" });
    const result = spawnSync(
      process.execPath,
      ["scripts/gate.mjs", control.gate],
      { encoding: "utf8", shell: false, timeout: 120000 },
    );
    const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    if (result.error || result.status === 0 || !control.pattern.test(output))
      throw new Error(
        `Control did not detect ${control.name}: ${result.error ?? output}`,
      );
    console.log(`PASS control: ${control.name}`);
  } finally {
    // Only remove the unique directory this process created under the known source root.
    removeFixture(directory);
  }
}
