import { DurableObject } from "cloudflare:workers";
import { command, type Command } from "../src/contracts/game";
import { create, act, view, Rule, type Game } from "../src/server/modules/game";
interface Env {
  GAMES: DurableObjectNamespace<GameRoom>;
  HOST_PASSWORD: string;
}
const ttl = 604800000;
function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
function error(message: string, status = 400) {
  return json({ message }, status);
}
/** @public Cloudflare instantiates this class by its migration name. */
export class GameRoom extends DurableObject<Env> {
  private seen = new Map<string, number>();
  async alarm() {
    const item = this.ctx.storage.kv.get<number>("expires");
    if (item && item > Date.now()) await this.ctx.storage.setAlarm(item);
    else await this.ctx.storage.deleteAll();
  }
  async apply(code: string, key: string, c: Command) {
    const store = this.ctx.storage;
    const existing = store.kv.get<Game>("game");
    let game: Game;
    if (c.action === "create") {
      if (existing) return error("Código ocupado.", 409);
      game = create(code, key);
    } else {
      if (!existing)
        return error("No encontramos esa partida. Revisá el código.", 404);
      game = existing;
      try {
        act(game, key, c);
      } catch (e) {
        if (e instanceof Rule) return error(e.message, 409);
        throw e;
      }
    }
    if (c.action !== "sync") {
      const expires = Date.now() + ttl;
      store.kv.put("game", game);
      store.kv.put("expires", expires);
      await store.setAlarm(expires);
    }
    if (game.players.some((p) => p.key === key)) this.seen.set(key, Date.now());
    return json(
      view(game, key, (k) => (this.seen.get(k) ?? 0) > Date.now() - 12000),
    );
  }
}
/** @public Cloudflare fetch entry point. */
export default {
  async fetch(request: Request, env: Env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/health") return json({ status: "ok" });
    if (path !== "/api/game" || request.method !== "POST")
      return error("Ruta no disponible.", 404);
    const auth = request.headers.get("authorization");
    if (
      !auth?.match(/^Bearer [a-f0-9]{64}$/) ||
      !request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length") ?? Infinity) > 4096
    )
      return error("Revisá los datos de la partida.");
    const parsed = command.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error("Revisá los datos de la partida.");
    const c = parsed.data;
    if (
      c.action === "create" &&
      (!env.HOST_PASSWORD || c.password !== env.HOST_PASSWORD)
    )
      return error("Revisá la clave de administración.", 403);
    delete c.password;
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(auth),
    );
    const key = Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    for (let tries = 0; tries < 5; tries++) {
      const code =
        c.action === "create"
          ? String(
              100000 +
                (crypto.getRandomValues(new Uint32Array(1))[0]! % 900000),
            )
          : c.code;
      if (!code) return error("Ingresá el código.");
      const result = await env.GAMES.getByName(code).apply(code, key, c);
      if (c.action !== "create" || result.status !== 409) return result;
    }
    return error("Volvé a intentarlo.", 503);
  },
} satisfies ExportedHandler<Env>;
