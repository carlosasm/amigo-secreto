import { expect, test } from "vitest";
import { act, create, view } from "../../src/server/modules/game.js";
test("membership and phase guards", () => {
  const g = create("123456", "host");
  expect(() => act(g, "host", { action: "next", revision: 0 })).toThrow();
  act(g, "a", { action: "join", name: "Ana" });
  expect(() => act(g, "b", { action: "join", name: "ana" })).toThrow();
  expect(() => act(g, "a", { action: "next", revision: 1 })).toThrow();
  expect(() =>
    act(g, "a", { action: "vote", revision: 1, target: 0 }),
  ).toThrow();
  expect(view(g, "a", () => true).me).toBe(0);
});
import { position } from "../../src/contracts/game.js";
test("tied players share the same competition rank", () => {
  const players = [4, 3, 4, 1, 1].map((hits) => ({ hits }));
  expect(players.map((p) => position(players, p.hits))).toEqual([
    1, 3, 1, 4, 4,
  ]);
});
