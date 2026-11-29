# Audio assets

## What is procedural

Music, impacts, scanning sweeps, and room tones are synthesized in the browser by `src/engine/audio-engine.ts`. No recorded music is shipped, and none is required.

## What is pre-generated

Fixed dialogue is pre-generated once with the ElevenLabs text-to-speech API and committed as MP3 files under `public/audio/dialogue/<folder>/<line-id>.mp3`. Nothing is generated on page load.

- The single source of truth for the lines is `src/data/voice-lines.ts` (built from the dialogue, character, witness, argument and sentence data).
- The index of recordings is `src/data/voice-manifest.json`. Each entry stores the file path and a hash of the script. The player (`src/lib/audio/voice-manifest.ts`) only offers a file when the hash still matches the text on screen, so an edited line can never play a stale recording, and a file that is not in the manifest is never referenced.
- Lines without a recording fall back to the browser's `speechSynthesis`. Captions work for every line regardless of source.

Folders:

- `public/audio/dialogue/narrator/` — opening narration
- `public/audio/dialogue/aurelion/` — judge: opening, trial address, verdict readings
- `public/audio/dialogue/vexar/` — prosecution openings and cross-examinations
- `public/audio/dialogue/elian/` — defence openings and replies
- `public/audio/dialogue/chronos/`, `terra/`, `future-generation/` — signature lines
- `public/audio/dialogue/witnesses/` — the five Planetary Memory witnesses

## Regenerating

```bash
# needs ELEVENLABS_API_KEY in the environment or .env.local
npm run voices -- --dry-run          # list what would be generated and the character cost
npm run voices -- --priority 1       # core lines only (opening, signatures, testimony, verdicts)
npm run voices -- --priority 2       # + argument openings
npm run voices                       # everything, including cross-examinations and replies (priority 3)
npm run voices -- --only verdict-redemption --force
```

The script skips lines whose recording is current, writes the manifest after every success, and stops on authentication or quota errors. Voices are configured in `src/data/voices.ts`; free-tier keys can only use premade voices.

## Live speech

`/api/voice` is used only for Chronos's generated opinions, which cannot be pre-recorded. It is rate limited, server-side, and falls back to the browser voice with an on-screen note when the studio is unavailable.
