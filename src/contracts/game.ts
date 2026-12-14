import { z } from "zod";
const phase = z.enum([
  "LOBBY",
  "ROUND_INTRO",
  "QUESTION_DISPLAY",
  "VOTING_OPEN",
  "VOTING_CLOSED",
  "ROUND_RESULTS",
  "REVEAL_INTRO",
  "REVEAL_RESULT",
  "FINAL_RANKING",
]);
export const command = z.strictObject({
  action: z.enum(["create", "join", "sync", "next", "vote", "reveal"]),
  code: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  name: z.string().trim().min(1).max(24).optional(),
  password: z.string().max(128).optional(),
  revision: z.number().int().optional(),
  target: z.number().int().optional(),
});
export type Command = z.infer<typeof command>;
export const snapshot = z.object({
  code: z.string(),
  phase,
  revision: z.number(),
  me: z.number(),
  round: z.number(),
  question: z.number(),
  prompt: z.string(),
  count: z.number(),
  mine: z.number(),
  reveals: z.array(z.number()),
  players: z.array(
    z.object({
      name: z.string(),
      online: z.boolean(),
      id: z.number(),
      total: z.number(),
      hits: z.number(),
      suspicions: z.number(),
    }),
  ),
});
export type View = z.infer<typeof snapshot>;

export function position(players: { hits: number }[], hits: number) {
  return 1 + players.filter((p) => p.hits > hits).length;
}
