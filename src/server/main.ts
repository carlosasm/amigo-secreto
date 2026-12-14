import { fileURLToPath } from "node:url";
import { buildApp } from "./app.js";

if ((await import("node:fs")).existsSync(".env")) process.loadEnvFile();
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be 1..65535");
const app = await buildApp({
  staticRoot: fileURLToPath(new URL("../../client/", import.meta.url)),
  logger: true,
  file: process.env.DB_PATH ?? "game.sqlite",
  password: process.env.HOST_PASSWORD ?? "",
});
await app.listen({ port, host: process.env.HOST ?? "127.0.0.1" });
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    app.close().catch((error: unknown) => {
      app.log.error(error);
      process.exitCode = 1;
    });
  });
}
