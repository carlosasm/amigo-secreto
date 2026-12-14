import type { Command, View } from "../../contracts/game.js";
import questions from "./questions.json" with { type: "json" };
export interface Game {
  code: string;
  host: string;
  players: { name: string; key: string }[];
  phase: View["phase"];
  revision: number;
  round: number;
  question: number;
  prompts: string[][];
  votes: number[][][];
  reveals: number[];
}
export function create(code: string, host: string): Game {
  return {
    code,
    host,
    players: [],
    phase: "LOBBY",
    revision: 0,
    round: 0,
    question: 0,
    prompts: [],
    votes: [],
    reveals: [],
  };
}
export class Rule extends Error {}
function requireRule(
  ok: unknown,
  message = "Esa acción ya no está disponible.",
): asserts ok {
  if (!ok) throw new Rule(message);
}
function person(g: Game, key: string) {
  return key === g.host ? -2 : g.players.findIndex((p) => p.key === key);
}
function current(g: Game) {
  return g.votes[g.round]?.[g.question] ?? [];
}
export function act(g: Game, key: string, c: Command) {
  const me = person(g, key),
    n = g.players.length,
    t = c.target;
  if (c.action === "sync") return;
  if (c.action === "join") {
    if (me >= 0) return;
    requireRule(
      g.phase === "LOBBY" && n < 6 && me === -1,
      "La sala está llena o ya empezó.",
    );
    requireRule(c.name, "Escribí tu nombre.");
    const name = c.name.normalize().replace(/\s+/g, " ");
    requireRule(
      !g.players.some((p) => p.name.toLowerCase() === name.toLowerCase()),
      "Ese nombre ya está en uso.",
    );
    g.players.push({ name, key });
    g.revision++;
    return;
  }
  requireRule(
    c.revision === g.revision,
    "La partida cambió. Revisá la pantalla.",
  );
  const valid = t !== undefined && t >= 0 && t < n && t !== g.round;
  if (c.action === "vote") {
    const votes = current(g);
    requireRule(
      g.phase === "VOTING_OPEN" &&
        me >= 0 &&
        me !== g.round &&
        valid &&
        votes[me] === -1,
      "No podés emitir ese voto.",
    );
    votes[me] = t;
    if (votes.filter((v) => v >= 0).length === n - 1) {
      g.phase = "VOTING_CLOSED";
      g.revision++;
    }
    return;
  }
  requireRule(me === -2, "Solo la persona administradora puede hacer eso.");
  if (c.action === "reveal") {
    requireRule(
      g.phase === "REVEAL_INTRO" && valid && !g.reveals.includes(t),
      "Elegí otro destinatario.",
    );
    requireRule(
      g.round !== n - 2 || t === n - 1 || g.reveals.includes(n - 1),
      "Esa entrega dejaría a la última persona con su propio regalo.",
    );
    g.reveals.push(t);
    g.phase = "REVEAL_RESULT";
  } else {
    requireRule(c.action === "next");
    switch (g.phase) {
      case "LOBBY":
        requireRule(n >= 5, "Se necesitan al menos 5 personas.");
        while (g.prompts.length < n) {
          const pool = [...new Set(questions)];
          g.prompts.push(
            Array.from(
              { length: 5 },
              () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!,
            ),
          );
          g.votes.push(
            Array.from({ length: 5 }, () => Array<number>(n).fill(-1)),
          );
        }
        g.phase = "ROUND_INTRO";
        break;
      case "ROUND_INTRO":
        g.phase = "QUESTION_DISPLAY";
        break;
      case "QUESTION_DISPLAY":
        g.phase = "VOTING_OPEN";
        break;
      case "VOTING_CLOSED":
        if (g.question === 4) g.phase = "ROUND_RESULTS";
        else {
          g.question++;
          g.phase = "QUESTION_DISPLAY";
        }
        break;
      case "ROUND_RESULTS":
        g.question = 0;
        g.round = (g.round + 1) % n;
        g.phase = g.round ? "ROUND_INTRO" : "REVEAL_INTRO";
        break;
      case "REVEAL_RESULT":
        if (g.round === n - 1) g.phase = "FINAL_RANKING";
        else {
          g.round++;
          g.phase = "REVEAL_INTRO";
        }
        break;
      default:
        throw new Rule("Todavía no podés avanzar.");
    }
  }
  g.revision++;
}
export function view(
  g: Game,
  key: string,
  online: (key: string) => boolean,
): View {
  const { code, phase, revision, round, question, reveals } = g,
    me = person(g, key),
    votes = current(g);
  return {
    code,
    phase,
    revision,
    round,
    question,
    me,
    reveals,
    prompt: g.prompts[round]?.[question] ?? "",
    count: votes.filter((v) => v >= 0).length,
    mine: votes[me] ?? -1,
    players: g.players.map(({ name, key }, id) => {
      let total = 0,
        hits = 0;
      reveals.forEach((target, r) =>
        g.votes[r]!.forEach((row) => {
          if (row[id]! >= 0) total++;
          if (row[id] === target) hits++;
        }),
      );
      return {
        id,
        name,
        online: online(key),
        hits,
        total,
        suspicions:
          phase === "ROUND_RESULTS"
            ? g.votes[round]!.flat().filter((v) => v === id).length
            : 0,
      };
    }),
  };
}
