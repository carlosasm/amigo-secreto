import { snapshot, type Command } from "../contracts/game.js";
import { z } from "zod";
export class Rejected extends Error {}
export async function send(c: Command, signal?: AbortSignal) {
  const slot =
    "amigo:" +
    (location.search.includes("pantalla") ? "screen:" : "") +
    (c.code ?? "host");
  let token = localStorage.getItem(slot);
  if (!token || c.action === "create") {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(slot, token);
  }
  const result = await fetch("/api/game", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(c),
    signal: signal ?? AbortSignal.timeout(8000),
  });
  const data: unknown = await result.json();
  if (!result.ok)
    throw new Rejected(z.object({ message: z.string() }).parse(data).message);
  const v = snapshot.parse(data);
  if (c.action === "create") localStorage.setItem("amigo:" + v.code, token);
  return v;
}
