import Fastify from "fastify";
import helmet from "@fastify/helmet";
import staticFiles from "@fastify/static";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomInt } from "node:crypto";
import { command } from "../contracts/game.js";
import { act, create, Rule, view, type Game } from "./modules/game.js";
export async function buildApp(
  options: {
    staticRoot?: string;
    logger?: boolean;
    file?: string;
    password?: string;
  } = {},
) {
  const app = Fastify({
    logger: options.logger
      ? { redact: ["req.headers.authorization", "req.headers.cookie"] }
      : false,
    bodyLimit: 4096,
    requestTimeout: 10000,
  });
  await app.register(helmet);
  const db = new DatabaseSync(options.file ?? ":memory:");
  db.exec(
    "CREATE TABLE IF NOT EXISTS games(code TEXT PRIMARY KEY,data TEXT,updated INTEGER)",
  );
  const read = db.prepare("SELECT data FROM games WHERE code=?");
  const save = db.prepare("INSERT OR REPLACE INTO games VALUES(?,?,?)");
  const seen = new Map<string, number>();
  const clean = () => {
    db.prepare("DELETE FROM games WHERE updated < ?").run(
      Date.now() - 86400000 * 7,
    );
    for (const [k, time] of seen) if (time < Date.now() - 15000) seen.delete(k);
  };
  clean();
  const timer = setInterval(clean, 3600000);
  app.addHook("onClose", (_instance, done) => {
    clearInterval(timer);
    db.close();
    done();
  });
  app.get("/api/health", () => ({ status: "ok" }));
  app.post("/api/game", (request, reply) => {
    reply.header("Cache-Control", "no-store");
    const parsed = command.safeParse(request.body),
      auth = request.headers.authorization;
    if (!parsed.success || !auth?.match(/^Bearer [a-f0-9]{64}$/))
      return reply
        .code(400)
        .send({ message: "Revisá los datos de la partida." });
    const c = parsed.data,
      key = createHash("sha256").update(auth).digest("hex");
    let g: Game;
    if (c.action === "create") {
      if (!options.password || options.password !== c.password)
        return reply
          .code(403)
          .send({ message: "Revisá la clave de administración." });
      let code: string;
      do {
        code = String(randomInt(100000, 1000000));
      } while (read.get(code));
      g = create(code, key);
    } else {
      const row = read.get(c.code ?? "");
      if (!row)
        return reply
          .code(404)
          .send({ message: "No encontramos esa partida. Revisá el código." });
      g = JSON.parse(String(row.data)) as Game;
      try {
        act(g, key, c);
      } catch (e) {
        if (e instanceof Rule)
          return reply.code(409).send({ message: e.message });
        throw e;
      }
    }
    if (c.action !== "sync") save.run(g.code, JSON.stringify(g), Date.now());
    if (g.players.some((p) => p.key === key))
      seen.set(g.code + key, Date.now());
    return view(
      g,
      key,
      (k) => (seen.get(g.code + k) ?? 0) > Date.now() - 12000,
    );
  });
  if (options.staticRoot)
    await app.register(staticFiles, {
      root: options.staticRoot,
      index: ["index.html"],
    });
  return app;
}
