import type { JuryTotals, SentenceId } from "@/types/jury";

const emptyTotals = (): JuryTotals => ({ redemption: 0, probation: 0, warning: 0 });

function configured() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export async function readJuryTotals(): Promise<{ available: boolean; totals: JuryTotals; note: string }> {
  const config = configured();
  if (!config) {
    return {
      available: false,
      totals: emptyTotals(),
      note: "No database is configured. A vote on this browser is not a worldwide result.",
    };
  }
  const response = await fetch(`${config.url}/rest/v1/jury_votes?select=sentence`, {
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    return {
      available: false,
      totals: emptyTotals(),
      note: "The database is configured but did not return an aggregate. Local votes are still not worldwide results.",
    };
  }
  const rows = (await response.json()) as Array<{ sentence?: string }>;
  const totals = emptyTotals();
  for (const row of rows) {
    if (row.sentence === "redemption" || row.sentence === "probation" || row.sentence === "warning") {
      totals[row.sentence] += 1;
    }
  }
  return {
    available: true,
    totals,
    note: "Verified aggregate from the configured database. Individual ballots are not shown. This is not a live poll of the world.",
  };
}

export async function storeJuryVote(sessionId: string, sentence: SentenceId) {
  const config = configured();
  if (!config) {
    return { persisted: false, duplicate: false, sentence, note: "Stored only on this device. Database credentials are not configured." };
  }
  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    "Content-Type": "application/json",
  };
  const existing = await fetch(
    `${config.url}/rest/v1/jury_votes?session_id=eq.${encodeURIComponent(sessionId)}&select=sentence`,
    { headers, cache: "no-store" },
  );
  if (existing.ok) {
    const rows = (await existing.json()) as Array<{ sentence?: SentenceId }>;
    if (rows[0]?.sentence) {
      return {
        persisted: true,
        duplicate: true,
        sentence: rows[0].sentence,
        note: "This session already has a verified ballot. It was not changed.",
      };
    }
  }
  const inserted = await fetch(`${config.url}/rest/v1/jury_votes`, {
    method: "POST",
    headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({ session_id: sessionId, sentence }),
  });
  if (!inserted.ok) {
    return {
      persisted: false,
      duplicate: false,
      sentence,
      note: "The vote remains on this device. The database did not accept the ballot.",
    };
  }
  return { persisted: true, duplicate: false, sentence, note: "The ballot was stored in the configured database." };
}
