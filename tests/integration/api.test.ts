import { expect, test } from "vitest";
import { buildApp } from "../../src/server/app.js";
import { snapshot, type Command } from "../../src/contracts/game.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test.each([5, 6])("full game for %i", async (n) => {
  const dir = mkdtempSync(join(tmpdir(), "game-")),
    opts = { file: join(dir, "test.sqlite"), password: "fixture" };
  let app = await buildApp(opts),
    code = "000000",
    revision = 0;
  async function call(
    id: number,
    action: Command["action"],
    target?: number,
    fail = false,
  ) {
    const res = await app.inject({
      method: "POST",
      url: "/api/game",
      headers: { authorization: "Bearer " + String(id).repeat(64) },
      payload: {
        action,
        code,
        revision,
        target,
        name: "J" + id,
        password: id === 9 ? "fixture" : "wrong",
      },
    });
    expect(res.statusCode).toBe(fail ? (action === "create" ? 403 : 409) : 200);
    if (fail) return;
    const v = snapshot.parse(res.json());
    revision = v.revision;
    code = v.code;
    expect(res.body).not.toMatch(/"votes"|"key"|"host"/);
    return v;
  }
  try {
    await call(0, "create", 0, true);
    await call(9, "create");
    for (let i = 0; i < n; i++) await call(i, "join");
    await call(1, "next", 0, true);
    const next = () => call(9, "next");
    await next();
    for (let r = 0; r < n; r++) {
      const prompts = new Set<string>();
      let v = await next();
      for (let q = 0; q < 5; q++) {
        prompts.add(v!.prompt);
        await next();
        await call(r, "vote", 0, true);
        const a = (r + 1) % n;
        await call(a, "vote", r, true);
        await call(a, "vote", a);
        await call(a, "vote", a, true);
        expect((await call(8, "sync"))!.mine).toBe(-1);
        if (!q) {
          await app.close();
          app = await buildApp(opts);
          expect((await call(a, "sync"))!.mine).toBe(a);
        }
        for (let i = 0; i < n; i++)
          if (i !== r && i !== a) v = await call(i, "vote", a);
        expect(v!.phase).toBe("VOTING_CLOSED");
        v = await next();
      }
      expect(prompts.size).toBe(5);
      expect(v!.players[(r + 1) % n]!.suspicions).toBe(5 * (n - 1));
      await next();
    }
    for (let i = 0; i < n; i++) {
      await call(9, "reveal", i, true);
      if (i > 1) await call(9, "reveal", 1, true);
      await call(9, "reveal", (i + 1) % n);
      const v = await next();
      if (i === n - 1) {
        expect(v!.phase).toBe("FINAL_RANKING");
        expect(
          v!.players.every((p) => p.hits === 5 * (n - 1) && p.total === p.hits),
        ).toBe(true);
      }
    }
  } finally {
    await app.close();
    rmSync(dir, { recursive: true });
  }
});
