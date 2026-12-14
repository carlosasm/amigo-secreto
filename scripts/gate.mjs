import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { existsSync, readFileSync } from "node:fs";

function bin(packageName, command, args) {
  const file = join(
    import.meta.dirname,
    "../node_modules",
    packageName,
    "package.json",
  );
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  const relative =
    typeof manifest.bin === "string" ? manifest.bin : manifest.bin[command];
  if (!relative) throw new Error(`No ${command} binary in ${packageName}`);
  run(process.execPath, [join(dirname(file), relative), ...args]);
}
function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: false });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
function build() {
  bin("typescript", "tsc", ["-p", "tsconfig.server.json"]);
  bin("vite", "vite", ["build"]);
}
const gate = process.argv[2];
const modulePaths = existsSync("modules/postgres/package.json")
  ? [
      "modules/postgres/src",
      "modules/postgres/tests",
      "modules/postgres/scripts",
      "modules/postgres/*.json",
      "modules/postgres/*.ts",
    ]
  : [];
switch (gate) {
  case "architecture":
    bin("dependency-cruiser", "depcruise", [
      "src",
      "--config",
      "dependency-cruiser.config.mjs",
    ]);
    break;
  case "unused":
    bin("knip", "knip", ["--include", "files,exports,types"]);
    break;
  case "duplicates":
    bin("jscpd", "jscpd", ["--config", ".jscpd.json", "src"]);
    break;
  case "format":
    bin("prettier", "prettier", [
      "--check",
      "src",
      "tests",
      "scripts",
      "*.json",
      "*.ts",
      "*.mjs",
      "index.html",
      ...modulePaths,
    ]);
    break;
  case "lint":
    bin("eslint", "eslint", [
      "src",
      "tests",
      "scripts",
      "*.ts",
      "*.mjs",
      ...modulePaths.filter((path) => !path.endsWith("*.json")),
      "--max-warnings",
      "0",
    ]);
    break;
  case "typecheck":
    bin("typescript", "tsc", ["--noEmit"]);
    break;
  case "unit":
    bin("vitest", "vitest", ["run", "tests/unit"]);
    break;
  case "integration":
    bin("vitest", "vitest", ["run", "tests/integration"]);
    break;
  case "build":
    build();
    break;
  case "e2e":
    build();
    bin("@playwright/test", "playwright", ["test", "journey.spec.ts"]);
    break;
  case "accessibility":
    build();
    bin("@playwright/test", "playwright", ["test", "accessibility.spec.ts"]);
    break;
  case "security": {
    // npm's JS entry point works on Windows without executing a .cmd shell wrapper.
    const npmCli = [
      process.env.npm_execpath,
      join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"),
      join(dirname(process.execPath), "../lib/node_modules/npm/bin/npm-cli.js"),
      "/usr/share/nodejs/npm/bin/npm-cli.js",
    ].find((candidate) => candidate && existsSync(candidate));
    if (!npmCli)
      throw new Error(
        "Cannot locate npm. Run npm run audit or install npm alongside Node.",
      );
    run(process.execPath, [npmCli, "audit", "--audit-level=high"]);
    if (modulePaths.length)
      run(process.execPath, [
        npmCli,
        "--prefix",
        "modules/postgres",
        "audit",
        "--audit-level=high",
      ]);
    break;
  }
  default:
    throw new Error(`Unknown gate: ${gate}`);
}
