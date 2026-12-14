import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout, clearTimeout } from "node:timers";

const id = randomUUID().slice(0, 8);
const name = `foundation-check-${id}`;
const image = `foundation-reference:check-${id}`;
function docker(args) {
  return execFileSync("docker", args, { encoding: "utf8" }).trim();
}
async function requestJson(url, options = {}) {
  const controller = new globalThis.AbortController();
  // Keep a referenced deadline through body consumption, including during Docker startup.
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return { ok: response.ok, data: await response.json() };
  } finally {
    clearTimeout(timeout);
  }
}
try {
  docker(["build", "-t", image, "."]);
  if (
    docker(["image", "inspect", "--format", "{{.Config.User}}", image]) !==
    "node"
  )
    throw new Error("Runtime must use node user");
  docker([
    "run",
    "-d",
    "--name",
    name,
    "--read-only",
    "-e",
    "DB_PATH=/tmp/test.sqlite",
    "-e",
    "HOST_PASSWORD=fixture",
    "--tmpfs",
    "/tmp",
    "--cap-drop=ALL",
    "--security-opt",
    "no-new-privileges",
    "-p",
    "127.0.0.1::3000",
    image,
  ]);
  const port = docker(["port", name, "3000/tcp"]).split(":").at(-1);
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const result = await requestJson(`http://127.0.0.1:${port}/api/health`);
      if (result.ok) {
        ready = true;
        break;
      }
    } catch {
      /* Startup may still be in progress. */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) throw new Error("Container did not become ready");
  const response = await requestJson(`http://127.0.0.1:${port}/api/game`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + "a".repeat(64),
    },
    body: JSON.stringify({
      action: "create",
      password: "fixture",
    }),
  });
  const data = response.data;
  if (!response.ok || data.phase !== "LOBBY" || data.me !== -2)
    throw new Error("Container journey failed");
  docker(["stop", "--time", "10", name]);
  if (docker(["inspect", "--format", "{{.State.ExitCode}}", name]) !== "0")
    throw new Error("Unclean shutdown");
  console.log(
    "PASS container build, non-root runtime, read-only filesystem, API and shutdown",
  );
} finally {
  try {
    docker(["rm", "-f", name]);
  } catch {
    /* No container exists if build failed. */
  }
  try {
    docker(["image", "rm", image]);
  } catch {
    /* Retain diagnostics if cleanup cannot complete. */
  }
}
