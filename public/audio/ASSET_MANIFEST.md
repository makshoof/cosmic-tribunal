# Audio assets

## What is procedural

The music of every chamber, the impacts, the scanning sweeps and the room tones are synthesized live in the browser by `src/engine/audio-engine.ts`.

## The opening score

`public/audio/score/opening-theme.mp3` (114 seconds, about 2.4 MB) is the music of the prologue: an original instrumental piece written for this project. It is not a recording of instruments and it was not made by an AI music service. `scripts/compose-score.mjs` synthesizes every sound in it (strings, brass, piano, drums, impacts, the reverb) sample by sample, with no sample library and no external service, and the same source always renders the same audio. It contains no voices of any kind.

- The piece is written against the prologue's scene clock in `src/data/dialogue.ts`. Its hits and silences sit on the scene changes at 14, 40, 62, 88 and 104 seconds, and its loud statements sit in the gaps between the voice lines. The script refuses to render when those boundaries have moved, so the music cannot silently fall out of step with the picture.
- `opening-theme.json` records what was rendered: length, loudness (-16 LUFS integrated, true peak -1.3 dBFS) and the moments the music is built on.
- In the browser, the prologue fetches and decodes the file while the gate is on screen and plays it through the music bus, so voices duck it like any bed. While it plays, the scene clock follows it, so picture and music cannot drift apart. If the file is missing or cannot be decoded, the synthesized beds and effects carry the prologue instead.

```bash
# needs ffmpeg on the PATH; takes about a minute and a half on a laptop
npm run score                 # render the MP3 and its sidecar
npm run score -- --analyze    # also print loudness per second, the level of each instrument family, and the level under each voice line
npm run score -- --pictures   # also write a spectrogram and a waveform PNG to the OS temp folder
```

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
