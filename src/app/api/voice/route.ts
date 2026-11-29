import { headers } from "next/headers";
import { z } from "zod";
import { STUDIO_MODEL, studioVoices } from "@/data/voices";
import { rateLimit } from "@/lib/security/rate-limit";
import { clientAddress, sanitizeText } from "@/lib/security/sanitize";

/**
 * Live text-to-speech is reserved for text that cannot be pre-recorded: Chronos's
 * generated opinions. All fixed dialogue ships as pre-generated files listed in
 * `src/data/voice-manifest.json`, so this route is never hit on page load.
 */
const bodySchema = z.object({
  text: z.string().min(2).max(700),
  speaker: z.literal("chronos").optional(),
});

export async function GET() {
  await headers();
  const studio = Boolean(process.env.ELEVENLABS_API_KEY);
  return Response.json({
    studio,
    fallback: "speechSynthesis",
    note: studio
      ? "Studio voice can be requested for a Chronos reply."
      : "ELEVENLABS_API_KEY is not configured. Dialogue uses this browser’s speech synthesis.",
  });
}

export async function POST(request: Request) {
  await headers();
  const limit = rateLimit(`voice:${clientAddress(request)}`, 4, 10 * 60 * 1000);
  if (!limit.ok) {
    return Response.json(
      { available: false, fallback: "speechSynthesis", note: "Voice requests are temporarily limited. Using this browser’s speech synthesis." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  }
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    return Response.json({
      available: false,
      fallback: "speechSynthesis",
      note: "Studio voice is not configured. Using this browser’s speech synthesis.",
    });
  }
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "The line could not be read." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "The line is too short or too long." }, { status: 400 });
  const profile = studioVoices.chronos;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || profile.voiceId;
  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: {
        "xi-api-key": key,
        Accept: "audio/mpeg",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: sanitizeText(parsed.data.text, 700),
        model_id: STUDIO_MODEL,
        voice_settings: profile.settings,
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!response.ok) {
      const reason = response.status === 401 ? "rejected the key" : response.status === 402 || response.status === 429 ? "has no quota left" : "did not respond";
      return Response.json({
        available: false,
        fallback: "speechSynthesis",
        note: `The studio voice ${reason}. Using this browser’s speech synthesis.`,
      });
    }
    const audio = await response.arrayBuffer();
    return new Response(audio, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json({
      available: false,
      fallback: "speechSynthesis",
      note: "The studio voice timed out. Using this browser’s speech synthesis.",
    });
  }
}
