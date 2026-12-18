# Nexora · The Cosmic Tribunal

**Case 001 — The Last Audit of Humanity.** An original cinematic hearing. Earth is the living witness. The visitor sits through a two-minute prologue, investigates a sourced record, hears five planetary witnesses, weighs prosecution against defence, explores two illustrated futures, questions Chronos (a judicial intelligence), casts one jury ballot, hears the sentence delivered over a transformed Earth, and signs a personal covenant.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, Framer Motion, GSAP, Three.js / React Three Fiber / Drei, Lucide, zod and pdf-lib.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add keys for the live model and studio voice
npm run dev
```

Open http://localhost:3000. Choose **Begin the hearing**, or skip the prologue. Sound starts on that click because browsers block autoplay. The application runs completely without any key: Chronos answers in a clearly labelled demonstration mode and dialogue without a studio recording uses the browser voice.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `npm run build` / `npm run start` | Next.js development, production build, production server |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript + jsx-a11y) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run check:logic` | Pure-logic checks: illustrative index, rate limiting, sanitising, UUIDs |
| `npm run check:smoke` | HTTP checks against a running server (`SMOKE_BASE`, default `http://localhost:3456`): every route, 404, security headers, all API routes incl. validation, PDF output, key-leak scan |
| `npm run voices` | Pre-generate fixed dialogue with ElevenLabs (see Audio) |
| `npm run score` | Compose and render the prologue's score to `public/audio/score/` (needs ffmpeg; see Audio) |

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Live Chronos answers via the Gemini API, server-side only. Without it, Chronos uses a labelled demonstration. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.5-flash-lite`, then falls back to `gemini-3.8-flash` and `gemini-3.6-flash`. Retired 2.5 ids are ignored. |
| `ELEVENLABS_API_KEY` | No | Studio voice. Used by `npm run voices` (offline pre-generation) and by `/api/voice` for Chronos's generated opinions. |
| `ELEVENLABS_VOICE_ID` | No | Overrides the live Chronos voice only. Defaults to the voice in `src/data/voices.ts`. |
| `NEXT_PUBLIC_SUPABASE_URL` | No | Jury storage, together with the service role. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No | Reserved. The browser never queries the database. |
| `SUPABASE_SERVICE_ROLE_KEY` | No | Server-only key used to store and count ballots. |

`.env.local` is gitignored. **Never commit real credentials.** No key is ever sent to the browser; all provider calls happen in route handlers under `src/app/api/`.

## Routes

| Route | Chamber |
| --- | --- |
| `/` | Prologue — six-scene opening cinematic (~104 s) with skip, replay, sound and caption controls |
| `/trial` | The court — live 3D courtroom, Aurelion's address, the summons of the six characters, the docket |
| `/evidence` | Planetary Memory Chamber — realistic → holographic Earth, regional markers, five witnesses, 13 verified exhibits with severity classification |
| `/defence` | Prosecution and defence — six accusations, seven achievements, witness testimony, cross-examination, replies, evidence-cited challenges |
| `/time-chamber` | Time-Reversal Chamber — 1990–2050 scrubber, Scenario A/B, four sliders, labelled as illustration |
| `/ai-judge` | Chronos — structured six-part opinions from the case file (live or demonstration) |
| `/jury` | Jury chamber — readiness, three protocols, confirm step, one ballot per browser |
| `/verdict` | Final judgment — silence, Aurelion's reading, Earth treatment per sentence, downloadable covenant |
| `/about` | Sources, fiction boundaries, privacy, credits |

API: `POST /api/chronos` (and `GET` status), `POST /api/voice` (and `GET` status), `GET`/`POST /api/jury`, `POST /api/covenant`. All are rate limited and validated with zod.

## Audio

- **Music and effects** of the chambers are synthesized in the browser (Web Audio API). Each chamber has its own bed; dialogue ducks the music.
- **The prologue's score** (`public/audio/score/opening-theme.mp3`, 114 s) is an original instrumental piece, synthesized offline by `npm run score` (`scripts/compose-score.mjs`): no sample library, no recordings, no AI music service. It is written against the prologue's scene clock, and while it plays the picture follows it. Without the file, the prologue falls back to the synthesized beds and effects.
- **Fixed dialogue** is pre-generated once and committed under `public/audio/dialogue/`. The index is `src/data/voice-manifest.json`; the player only uses a recording when the hash of the on-screen text matches, so nothing stale or missing is ever referenced. Lines without a recording fall back to `speechSynthesis`. Captions work for every line.
- **Live speech** (`/api/voice`) is used only for Chronos's generated opinions and falls back to the browser voice with an on-screen note.

Regenerate recordings (needs `ELEVENLABS_API_KEY`):

```bash
npm run voices -- --dry-run      # list and cost
npm run voices -- --priority 2   # core lines + argument openings (what ships today)
npm run voices                   # everything (priority 3 adds cross-examinations and replies)
```

See `public/audio/ASSET_MANIFEST.md` and `public/textures/ATTRIBUTION.md`.

## Jury database (optional)

1. Create a Supabase project.
2. Run `supabase/migrations/001_jury_votes.sql` in the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the hosting environment.
4. Redeploy.

Until both values are set, ballots stay in `localStorage` and the jury page states that no verified aggregate exists. Local votes are never presented as worldwide results.

## Deploy on Vercel

1. Push the repository to GitHub (confirm `.env.local` is not in the commit).
2. Import the project in Vercel. Framework preset: Next.js. No build settings need changing.
3. Add the environment variables you intend to use. Leave the others empty.
4. Deploy. Vercel prints the real URL after the first successful deploy; do not publish a guessed one.

Pre-deployment check:

```bash
npm run lint && npm run typecheck && npm run build
npm run start -- -p 3456 &
npm run check:smoke
```

## Science and fiction

Verified exhibits link to IPCC, FAO, IPBES, IRENA, UNEP, WHO, CBD, UNDRR and a peer-reviewed estimate. Witness speeches, the courtroom, the characters, the three sentences and the time-chamber index are fiction, labelled as such on screen. The severity badge on each exhibit is the court's narrative weighting, not a scientific scale. Chronos is not a legal authority; answers that do not come from the live model are marked as demonstrations and links outside the case file are removed from its output.

## Accessibility

Settings panel (⚙ or the top bar): master sound and per-channel volumes, subtitles, reduced motion, high contrast. `prefers-reduced-motion` is honoured on first load. Keyboard: **M** mute, **C** captions, **K** skip, **R** replay, **Esc** close. Every 3D stage has a still-image fallback when WebGL is unavailable.
