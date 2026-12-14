import { spawn, spawnSync } from "node:child_process";

const build = spawnSync(process.execPath, ["scripts/gate.mjs", "build"], {
  stdio: "inherit",
});
if (build.status !== 0) process.exit(build.status ?? 1);
const children = [
  spawn(process.execPath, ["--watch", "dist/server/server/main.js"], {
    stdio: "inherit",
  }),
  spawn(
    process.execPath,
    [
      "node_modules/typescript/bin/tsc",
      "-p",
      "tsconfig.server.json",
      "--watch",
    ],
    { stdio: "inherit" },
  ),
  spawn(process.execPath, ["node_modules/vite/bin/vite.js"], {
    stdio: "inherit",
  }),
];
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, stop);
for (const child of children) {
  child.on("error", (error) => {
    console.error(error);
    process.exitCode = 1;
    stop();
  });
  child.on("exit", (code) => {
    if (!stopping) {
      process.exitCode = code ?? 1;
      stop();
    }
  });
}
