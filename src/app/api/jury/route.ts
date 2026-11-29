import { headers } from "next/headers";
import { z } from "zod";
import { readJuryTotals, storeJuryVote } from "@/lib/database/jury-store";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientAddress, isUuid } from "@/lib/security/sanitize";

const bodySchema = z.object({
  sessionId: z.string().min(8).max(80),
  sentence: z.enum(["redemption", "probation", "warning"]),
});

export async function GET() {
  await headers();
  const totals = await readJuryTotals();
  return Response.json({ verified: totals.available, ...totals });
}

export async function POST(request: Request) {
  await headers();
  const limit = rateLimit(`jury:${clientAddress(request)}`, 8, 60 * 60 * 1000);
  if (!limit.ok) return Response.json({ error: "Ballots are temporarily limited on this connection." }, { status: 429 });
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "The ballot could not be read." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success || !isUuid(parsed.data?.sessionId ?? "")) {
    return Response.json({ error: "The ballot was not valid." }, { status: 400 });
  }
  const stored = await storeJuryVote(parsed.data.sessionId, parsed.data.sentence);
  const totals = await readJuryTotals();
  return Response.json({ ...stored, totals: totals.available ? totals.totals : null, verified: totals.available });
}
