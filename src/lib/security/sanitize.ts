export function sanitizeText(input: unknown, max: number) {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function redactSecrets(value: string) {
  return value
    .replace(/AIza[\w-]+/g, "[redacted]")
    .replace(/AQ\.[\w.-]+/g, "[redacted]")
    .replace(/xi-api-key\s*[:=]\s*\S+/gi, "xi-api-key:[redacted]")
    .slice(0, 400);
}

export function clientAddress(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const real = request.headers.get("x-real-ip") ?? "";
  const raw = forwarded || real || "local";
  return raw.replace(/[^a-zA-Z0-9:.]/g, "").slice(0, 64) || "local";
}
