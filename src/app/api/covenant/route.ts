import { headers } from "next/headers";
import { z } from "zod";
import { createCovenantPdf } from "@/lib/covenant/document";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientAddress, isUuid, sanitizeText } from "@/lib/security/sanitize";

const bodySchema = z.object({
  name: z.string().max(40).optional(),
  sentence: z.enum(["redemption", "probation", "warning"]),
  commitments: z.array(z.string().max(180)).min(1).max(5),
  sessionId: z.string().min(8).max(80),
  participatedAt: z.string().max(40).optional(),
  evidenceOpened: z.number().int().min(0).max(1000).optional(),
});

export async function POST(request: Request) {
  await headers();
  const limit = rateLimit(`covenant:${clientAddress(request)}`, 12, 10 * 60 * 1000);
  if (!limit.ok) return Response.json({ error: "Covenant requests are temporarily limited." }, { status: 429 });
  let payload: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8_000) return Response.json({ error: "The covenant is too large." }, { status: 413 });
    payload = JSON.parse(raw);
  } catch {
    return Response.json({ error: "The covenant could not be read." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success || !isUuid(parsed.data?.sessionId ?? "")) {
    return Response.json({ error: "The covenant was missing a valid session or sentence." }, { status: 400 });
  }
  const when = parsed.data.participatedAt && !Number.isNaN(Date.parse(parsed.data.participatedAt))
    ? new Date(parsed.data.participatedAt).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const pdf = await createCovenantPdf({
    name: sanitizeText(parsed.data.name ?? "", 40),
    sentence: parsed.data.sentence,
    commitments: parsed.data.commitments.map((item) => sanitizeText(item, 180)).filter(Boolean),
    sessionId: parsed.data.sessionId,
    participatedAt: when,
    evidenceOpened: parsed.data.evidenceOpened ?? 0,
  });
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=\"cosmic-tribunal-case-001-covenant.pdf\"",
      "Cache-Control": "no-store",
    },
  });
}
