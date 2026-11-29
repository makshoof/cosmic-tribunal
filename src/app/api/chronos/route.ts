import { headers } from "next/headers";
import { z } from "zod";
import { askChronos } from "@/lib/ai/chronos";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientAddress, sanitizeText } from "@/lib/security/sanitize";

const bodySchema = z.object({
  question: z.string().min(2).max(800),
  evidenceIds: z.array(z.string().max(80)).max(24).optional(),
  notes: z.array(z.string().max(400)).max(3).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1500),
      }),
    )
    .max(8)
    .optional(),
});

/** Reports only whether a model key exists on the server. The key itself never leaves the server. */
export async function GET() {
  await headers();
  const configured = Boolean(process.env.GEMINI_API_KEY);
  return Response.json({
    configured,
    mode: configured ? "live" : "demonstration",
    note: configured
      ? "A model key is configured on the server. Answers are generated live from the case file and fall back to a labelled demonstration if the model fails."
      : "GEMINI_API_KEY is not configured. Chronos answers in a clearly labelled demonstration mode.",
  });
}

export async function POST(request: Request) {
  await headers();
  const limit = rateLimit(`chronos:${clientAddress(request)}`, 8, 10 * 60 * 1000);
  if (!limit.ok) {
    return Response.json(
      { error: "Chronos is taking a recess. Wait before asking again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }
  let payload: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 20_000) return Response.json({ error: "That submission is too large." }, { status: 413 });
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: "The question could not be read." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "Ask a plain question of at least a few words." }, { status: 400 });
  const opinion = await askChronos({
    apiKey: process.env.GEMINI_API_KEY,
    question: sanitizeText(parsed.data.question, 800),
    notes: (parsed.data.notes ?? []).map((note) => sanitizeText(note, 400)).filter(Boolean),
    history: (parsed.data.history ?? []).map((turn) => ({
      role: turn.role,
      text: sanitizeText(turn.text, 1500),
    })),
    evidenceIds: parsed.data.evidenceIds ?? [],
  });
  return Response.json(opinion);
}
