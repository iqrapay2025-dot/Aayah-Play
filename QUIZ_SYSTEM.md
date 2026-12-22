# Aayah Play — Quiz System & Rendering Architecture

This document explains how the Aayah Play quiz system works end-to-end — from host configuration and question generation to live multiplayer state sync and exactly how every screen renders inside `/play/[code]`.

---

## 1. System Overview & Architecture

```mermaid
flowchart LR
    Host["Host (/create)"] -->|"POST /api/questions/generate"| Gen["Generator API\n(surahs.ts + ayah-bank.ts)"]
    Gen -->|"Verified non-repeating deck"| Host
    Host -->|"POST /api/game (create)"| GameAPI["Game API\n(/api/game)"]
    GameAPI -->|"Upstash Redis or\nin-memory fallback"| Store[("store.ts\nTTL: 7200s")]
    Host -->|"writeSession + route"| Room["Live Room (/play/[code])"]
    Player["Players (/join or\ninline /play/[code])"] -->|"POST /api/game (join / answer / react)"| GameAPI
    Room <-->|"GET /api/game every 1.2s"| GameAPI
    Audio["cdn.islamic.network\nAlafasy MP3"] -.->|"audioUrl"| Room
```

### File Map

| Layer | File | Responsibility |
| --- | --- | --- |
| **Host Configurator** | `src/components/CreateQuizClient.tsx` | 3-step database-backed quiz setup, instant `MODE_SAMPLES` preview, and room launcher. |
| **Host Route Metadata** | `src/app/create/page.tsx` | SEO metadata for `/create` (`Host a Quiz`). |
| **Standalone Join Form** | `src/components/JoinClient.tsx` | Room code entry, nickname, avatar picker, and optional team selection. |
| **Live Room UI** | `src/app/play/[code]/page.tsx` | All 5 game phases, presenter chrome, QR modal, reactions, inline join, and polling loop. |
| **Animated Leaderboard** | `src/components/MentimeterLeaderboard.tsx` | 4-beat Mentimeter-style leaderboard with dual-segment bars and `translateY` rank glides. |
| **Flat 2D Icon System** | `src/components/FlatIcons.tsx` | All clue icons (`FLAT_CLUE_PALETTE`), reactions (`FLAT_REACTIONS`), check, crown, QR, sound, and fullscreen SVGs. |
| **Podium Confetti** | `src/components/ConfettiBurst.tsx` | 12 CSS-animated multi-color ribbon specs rendered behind the final podium. |
| **Game State API** | `src/app/api/game/route.ts` | Room creation, settings updates, player join/balancing, answers, scoring, auto-reveal, reactions, and state polling. |
| **Question Generator API** | `src/app/api/questions/generate/route.ts` | `GET`/`POST` endpoint for generating 1–50 questions across 7 categories and 11 modes, with optional `alquran.cloud` sync. |
| **114-Surah Engine** | `src/lib/game/surahs.ts` | Complete 114-Surah index, `getGlobalAyahNumber`, deduplicated question builder (`generateQuestions`), and `lookupSurahContext`. |
| **Curated Verse & Story Bank** | `src/lib/game/ayah-bank.ts` | 30 multi-icon combos, 19 Ayah entries (13 with `nextTranslation` sequences), and 14 Prophet story clues. |
| **Storage Layer** | `src/lib/game/store.ts` | Upstash Redis REST client when env vars exist; automatic global in-memory `Map` fallback otherwise. |
| **Cross-Game History** | `src/lib/game/history.ts` | Stores up to 150 recently played question keys in `localStorage` (`aayahplay_recent_qkeys`) to avoid repeats across back-to-back games. |
| **Session & Teams** | `src/lib/game/session.ts` | `TEAMS` metadata (`cobalt`, `coral`, `emerald`, `marigold`), code formatting, and dual `sessionStorage` + `localStorage` persistence (2-hour TTL). |
| **Sound Engine** | `src/lib/game/sound.ts` | Web Audio API cues (`playTick`, `playLockIn`, `playReveal`, `playFanfare`) with `localStorage` mute toggle. |
| **Rate Limiter** | `src/lib/game/ratelimit.ts` | Store-backed request throttling for create, join, react, and generate endpoints. |

---

## 2. Host Configuration Flow (`/create`)

The manual slide builder has been replaced with a database-backed **Host a Live Surah Quiz** configurator (`src/components/CreateQuizClient.tsx`).

### Step 1 — Choose Quiz Mode
- Renders **11 square-arranged (`aspect-square`) cards** in a responsive grid (`grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6`):
  - **Mixed** (default) — cycles through all 10 quiz formats in a match.
  - All 10 individual formats (`Multi-Icon`, `Ayah & Meaning`, `Audio Guess`, `Fill Blank`, `Next Ayah`, `Makki / Madani`, `Prophet Story`, `Surah Order`, `Odd One Out`, `Count & Meaning`).
- Clicking any tile updates the **Sample Preview** card directly beneath the grid (`key={mode}` with `stage-enter` animation).
  - Preview data comes from `MODE_SAMPLES` using verified Arabic/English examples, flat `FlatClueIcon` vectors, a playable `<audio controls>` clip for **Audio Guess**, and a highlighted **Sample Answer** badge.
  - When **Mixed** is selected, an extra footer strip lists all 10 rotating formats.

### Step 2 — Pick Topic or Scope
7 selectable cards matching `GeneratorCategory`:
- `all` — All 114 Surahs
- `juz-amma` — Juz Amma (Juz 30)
- `animals` — Animals & Creatures
- `nature` — Nature & Cosmos
- `prophets` — Prophets
- `makki` — Makki Surahs
- `madani` — Madani Surahs

### Step 3 — Game Rules
| Setting | Values | Default |
| --- | --- | --- |
| **Number of Questions** | `5`, `10`, `15`, `20` | `10` |
| **Timer per Question** | `10s`, `15s`, `20s`, `30s` | `20s` |
| **Scoring** | `Speed (500–1,000)` / `Fixed 1,000` | `speedScoring: true` |
| **Leaderboard** | `Between Rounds` / `End Only` | `showLeaderboard: true` |
| **Mode** | `Solo` / `2 Teams` / `3 Teams` / `4 Teams` | `Solo` (`teamCount: 2` when switched on) |
| **Mid-Game Join** | `Allow Late Join` / `Lock Room` | `allowLateJoin: true` |

### Launch Pipeline
Clicking **Start Live Room →** runs `startGame()`:
1. `POST /api/questions/generate` with `{ count, category, mode }`.
2. `POST /api/game` with `{ action: 'create', title: "${modeLabel} · ${categoryLabel}", questions, settings }`.
3. Logs `host_game_launched` via PostHog client analytics.
4. Calls `writeSession(room.code, { host: room.host })` and routes to `/play/${room.code}`.

---

## 3. Question Bank & Generation Engine

Questions are built in `src/lib/game/surahs.ts` using the 114-Surah index (`SURAHS`) and the curated bank in `src/lib/game/ayah-bank.ts` (`MULTI_ICON_COMBOS`: **30**, `AYAH_BANK`: **19** with **13** `nextTranslation` sequences, `PROPHET_STORIES`: **14**).

### All 10 Quiz Formats

| `QuizType` | Source Data | What Players See | Options | Post-Reveal `Learn` Note |
| --- | --- | --- | --- | --- |
| `multi-icon` | `MULTI_ICON_COMBOS` (30) | 2–4 flat icon tiles joined by `+` + hint pill | 4 Surahs | Surah metadata summary (`name`, `#`, `revelation`, `verses`, `english`, `juz`) |
| `ayah-clue` | `AYAH_BANK` (19) | Book icon + RTL Arabic Ayah (`Scheherazade New`) + English translation + hint | 4 Surahs | `Ayah S:A —` + Surah summary |
| `audio-guess` | `AYAH_BANK` (19) + `getGlobalAyahNumber()` | Headphones icon + HTML5 `<audio controls>` Alafasy MP3 + hint | 4 Surahs | Arabic + translation + `S:A` + revelation |
| `fill-blank` | `AYAH_BANK` (19) | Pen icon + English sentence containing `______` + hint (`Surah S:A`) | 4 words | Full English translation + Surah `S:A` |
| `next-ayah` | `AYAH_BANK` (`nextTranslation`, 13) | Arrow icon + RTL Arabic Ayah + translation + hint | 4 next-verse translations | Next verse `S:A+1` Arabic + translation |
| `makki-madani` | `SURAHS` (114) | Surah icon + prompt + `#number · verses · meaning` hint | **2 buttons** (`Makki`, `Madani`) | Surah metadata summary |
| `prophet-story` | `PROPHET_STORIES` (14) | Story icon + narrative prompt | 4 Surahs | Curated explanation |
| `order-number` | `SURAHS` (114) | Sequence badge (`#N → ?` or `#N`) + prompt + Juz/revelation hint | 4 Surahs | Next Surah / target Surah summary |
| `odd-one-out` | `SURAHS` (114) | `scale`, `compass`, or `search` icon + 3-vs-1 prompt (Makki/Madani, Juz 30, or Animals) | 4 Surahs | Explanation naming the outlier |
| `verse-count` | `SURAHS` (114) | Surah icon + alternates between verse count and English meaning | 4 counts or 4 English names | Surah metadata summary |

### Cross-Game & Within-Game Deduplication
- **Deterministic question keys**: Every generated question carries a `key` (e.g. `multi-icon:105`, `ayah-clue:2:255`, `makki-madani:18`, `order-number:after:104`, `odd-one-out:0:2`, `verse-count:count:67`).
- **Within-game uniqueness**: `createGeneratorState(pool, allSurahs, excludeSet)` shuffles each candidate list **once** before the loop and `takeFromPool()` skips entries already in `usedSurahs` and `usedAyahs` (`${surahNumber}:${ayahNumber}`). In `mixed` mode, cross-mode Surah repeats are also avoided.
- **Cross-game uniqueness**: `src/lib/game/history.ts` stores up to `150` recently played `questionKeys` in `localStorage` (`aayahplay_recent_qkeys`). All 3 launchers (`CreateQuizClient`, `HomeClient` presets, and `handleHostNew` on `/play/[code]`) send `excludeKeys` to `/api/questions/generate`. `prioritizeUnseen()` orders shuffled unseen items ahead of previously seen items, so back-to-back games avoid repeats until a pool is exhausted.
- Entries only wrap around if `count` exceeds the size of the filtered pool.

### Audio & External Sync
- **Recitation Audio**: `getGlobalAyahNumber(surahNumber, ayahNumber)` sums verse counts of preceding Surahs (`1–6236`) to build:
  `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNum}.mp3`
- **Optional External Metadata Sync**: When `source=alquran` is passed to `/api/questions/generate`, `loadExternalSurahsIfRequested()` fetches `https://api.alquran.cloud/v1/surah` (4s timeout) to overlay `englishNameTranslation`, `numberOfAyahs`, and `revelationType`, falling back silently to local `SURAHS` on any error.

---

## 4. Live Room State Machine & Data Sync

```mermaid
stateDiagram-v2
    [*] --> lobby: POST /api/game (create)
    lobby --> question: Host clicks "Start Countdown" (next)
    question --> reveal: Timer expires OR all players answer OR Host clicks "End Timer" / next
    reveal --> leaderboard: showLeaderboard = true AND more questions remain (next)
    reveal --> question: showLeaderboard = false AND more questions remain (next)
    reveal --> finished: Last question revealed (next)
    leaderboard --> question: Host clicks "Next Question" (next)
    finished --> [*]
```

### Storage Key Schema (`TTL = 7200s` / 2 hours)

| Key | Type | Contents |
| --- | --- | --- |
| `game:{code}` | JSON value | `host` UUID, `title`, `questions[]`, `q` index (`-1` in lobby), `phase`, `at` (question start ms), `revealAt`, `settings`, `reactions[]`. |
| `game:{code}:names` | Hash | `playerId -> nickname` |
| `game:{code}:avatars` | Hash | `playerId -> avatarId` |
| `game:{code}:teams` | Hash | `playerId -> teamId` (`cobalt`, `coral`, `emerald`, `marigold`) |
| `game:{code}:scores` | Hash | `playerId -> cumulative score` |
| `game:{code}:prevScores` | Hash | `playerId -> score snapshot at start of current round` (used for leaderboard animation baseline & delta) |
| `game:{code}:a{q}` | Hash | `playerId -> selected option index` (`hsetnx` prevents double-answering) |
| `game:{code}:pts{q}` | Hash | `playerId -> points earned on round q` |
| `game:{code}:times{q}` | Hash | `playerId -> response time in ms` (correct answers only, used to compute `fastestId`) |

### Polling, Caching & Rate Limits
- **Adaptive polling**: Clients call `GET /api/game?code={code}&playerId={id}` at **1.5s** during `question`, **2.2s** during `lobby` / `reveal` / `leaderboard`, and **stop polling completely** on `finished` or while `document.hidden` is true (immediately refetching on `visibilitychange`).
- **Room metadata endpoint (`?meta=1`)**: `/join` calls `GET /api/game?code={code}&meta=1` as soon as 6 digits are entered (reusing the in-memory cache when warm, otherwise 1 Redis `GET`). The team selector only renders when `teamMode === true` and displays strictly `TEAMS.slice(0, teamCount)`.
- **1s in-process snapshot cache** (`ROOM_CACHE_TTL_MS = 1000`, capped at 200 rooms): `GET /api/game` shares one fetched room snapshot across concurrent pollers within 1 second while computing `now`, `effectivePhase`, `left`, `reactions`, and per-player `myRound` dynamically. Every `POST` mutation (`create`, `settings`, `react`, `join`, `end_timer`, `next`, `answer`) calls `invalidateRoomCache(code)` immediately, and cache is bypassed if the timer crosses into `reveal`.
- **Trimmed parallel Redis reads**: Cache misses fetch hashes in parallel (`Promise.all`) while skipping `:teams` when `!teamMode`, skipping `:prevScores` in `lobby`/`question`, skipping `:times{q}` before `reveal`, and deriving `answered` from `Object.keys(answersMap).length` (removing the duplicate `hlen`).

#### Redis Command Budget — Full 50-Player Room (+1 Host = 51 Clients)

| Metric | Before | After (single-instance steady state) |
| --- | --- | --- |
| Poll interval | Fixed `1.2s` (even on `finished` / hidden tabs) | `1.5s` (`question`) · `2.2s` (`lobby`/`reveal`/`leaderboard`) · `0` (`finished`/hidden) |
| HTTP `GET` rate | `~42.5 req/sec` (`2,550/min`) | `~23–34 req/sec` (0 when finished/hidden) |
| Redis cmds per uncached `GET` | `9` (`question`) · `10` (`reveal`) | `6–7` (`question`) · `8–9` (`reveal`) · `4–5` (`lobby`) |
| Steady-state Redis load (`question`) | **`~383 cmd/sec` (`~22,950 cmd/min`)** | **`~6–7 cmd/sec` (`~400 cmd/min`)** |
| 10-minute full-room match | **`~230,000` cmds** (plus endless post-game polling) | **`~5,000–15,000` cmds** (including mutation invalidations; 0 post-game) |

> On multi-instance serverless deployments (e.g., multiple Vercel Lambda instances), the 1s snapshot cache is per-instance, so peak savings scale with instance sharing — while skipped hashes, removed `hlen`, slower adaptive polling, hidden-tab pause, and `finished` shutdown still apply everywhere.

- **Server-side answer hiding**: `question.answer`, `question.counts`, `question.context`, and `fastestId` are `null` until `effectivePhase` is `reveal` or `leaderboard`.
- **Stage transitions**: When `${phase}-${q}` changes, `/play/[code]` waits `190ms` with `exiting = true` before swapping `rendered` state to keep transitions smooth.
- **Auto-reveal**:
  - Passive: If `now >= room.at + settings.seconds * 1000`, `GET /api/game` treats `effectivePhase` as `reveal`.
  - Active: On `answer`, when `answeredCount >= totalPlayers`, the server immediately transitions `phase` to `reveal`.
- **Rate limits**: `game_create` (20 / 600s), `game_join` (60 / 600s), `game_react` (60 / 60s), `questions_gen` (60 / 600s).
- **Session persistence**: `writeSession()` writes host token or player identity (`id`, `name`, `avatar`, `team`, `savedAt`) to both `sessionStorage` and `localStorage` with a 2-hour expiry.

---

## 5. How Each Phase Renders in `/play/[code]`

### Persistent Presenter Chrome
- **Top room controls**: QR modal toggle (`qrcode` data URL generated on the host client), Fullscreen toggle (`document.documentElement.requestFullscreen()`), and Web Audio sound toggle (`readSoundPref` / `writeSoundPref`).
- **Floating reactions**: Up to 8 recent reactions (`reactions.slice(-8)`, 6s TTL on server) rendered as flat `FlatReactionIcon` icons (`thumbs-up`, `heart`, `clap`, `flame`, `wow`).
- **Audio cues** (when sound is enabled):
  - `playTick()` on each second when `left <= 5` during `question`.
  - `playReveal(correct)` on entering `reveal`.
  - `playFanfare()` on entering `finished`.
- **Inline join form**: Visitors opening `/play/[code]` without a saved player or host session see an inline join form with avatar picker and, when `teamMode` is enabled, team buttons sliced to `TEAMS.slice(0, s.settings.teamCount ?? 2)`.

### Phase 1 — Lobby (`lobby`)
- **Host settings bar** (host only): Live toggles for **Timer** (`10s / 15s / 20s / 30s`), **Scoring** (`Speed / Fixed`), **Leaderboards** (`Show / End`), **Team Mode** (`Solo / 2 Teams / 3 Teams / 4 Teams`), and **Late Join** (`On / Off`).
- **Players in the room**:
  - `1–16 players`: Positioned dancing avatar stage (`getDanceSpot`) inside `.warm-dots`, assigning `DANCE_CLASSES` (`dance-hop`, `dance-sway`, `dance-orbit`, `dance-bounce`) with staggered CSS `--dance-dur` and `--dance-delay`.
  - `17–50 players`: Centered flex-wrap dancing avatar grid.
  - Current player's avatar receives a cobalt ring and filled pill badge.
- **Reactions strip** + host **Start Countdown →** button (disabled while `playerCount === 0`).

### Phase 2 — Active Question (`question`)
- **Top status row**: `Question X / Total`, mode label pill (`QUIZ_TYPE_LABELS`), `answered / playerCount answered`, host **End Timer** button, and countdown badge (amber normally, coral `#FF5A5F` when `left <= 5`).
- **Linear timer bar**: Smooth width transition (`duration-700 ease-linear`) reflecting `(left / roundSeconds) * 100`.
- **Question card**:
  - Uppercase prompt in `#196CFF`.
  - **Clue display**:
    - If `clues.length > 1`: Row of square tiles separated by `+` signs (`FlatClueIcon`).
    - Else if no `arabic`, `translation`, or `audioUrl`: Large single clue tile (`h-20 w-20 sm:h-24 sm:w-24`).
    - Else: Compact icon badge (`h-12 w-12`) above the media.
  - **Arabic Ayah**: `dir="rtl"` block using `.font-arabic` (`Scheherazade New`).
  - **Translation / Blank / Story Clue**: Centered high-contrast paragraph.
  - **Audio player**: Styled `<audio controls preload="auto">` container when `audioUrl` is present.
  - **Hint pill**: Warm marigold badge (`Hint: ...`).
- **Options grid**: `grid-cols-1 sm:grid-cols-2` with staggered entry (`--stagger-index`), `A`/`B`/`C`/`D` colored badges, disabled for host or after answering, and dark ink `Locked` state on the chosen option.

### Phase 3 — Answer Reveal (`reveal`)
- **Header & Correct Answer card**: Displays clue icon, winning option text, and (for players) a personal result pill (`Correct` / `Not This Time` / `Time Up` + `+{points} pts`).
- **`Learn` context banner**: Emerald strip showing `question.context` (explicit explanation or `lookupSurahContext()` fallback).
- **Mentimeter Vertical Column Bar Chart**:
  - 2 columns for `Makki / Madani`, 4 columns for all other modes.
  - `barsReady` flips `true` after `requestAnimationFrame` + `80ms` so `.bar-vertical-animate` grows from `4%` up to `14–84%` relative to `maxCount`.
  - Correct column turns emerald (`#0F9D7A`) with a circular `FlatCheckIcon`; player's wrong pick gets a coral `You` pill.
  - Footer labels show option name and rounded percentage of `totalVotes`.
- **Bottom bar**: Live flat reactions strip + host action button (`Show Leaderboard →`, `Next Question →`, or `See Final Results →`).

### Phase 4 — Animated Leaderboard (`leaderboard`)
Rendered by `src/components/MentimeterLeaderboard.tsx` (top 10 players, plus a personal callout below if the current player ranks `#11+`):
1. **T+0.00s (`baseline`)**: Rows positioned vertically using `prevScore` rank (`translateY(displayRank * SLOT)` where `ROW_HEIGHT = 78px`, `ROW_GAP = 10px`).
2. **T+0.48s (`grow`)**: Dual-segment horizontal bars expand (solid base + lighter gain segment) while scores count up over `820ms` using a cubic ease-out (`1 - (1 - p)^3`).
3. **T+1.35s (`reorder`)**: Rows glide smoothly via `.rank-glide` (`transform: translateY(...)`) into their new rank order.
4. **T+1.75s (`highlight`)**: `#1` receives a warm cream border + tilted `FlatCrownIcon`, rank changes show `▲N` / `▼N` carets, and `fastestId` displays the dark `Fastest` lightning badge.
- When `teamMode` is enabled, a **Team Standings** card grid renders above the player bars.

### Phase 5 — Final Results (`finished`)
- **Dark podium banner (`#101828`)**: Backed by `ConfettiBurst` (12 animated ribbons), showing total questions, player's personal rank pill, and a 3-column podium (**2nd** Cobalt `#196CFF`, **Winner** Marigold `#F5A623`, **3rd** Coral `#FF5A5F`).
- **Actions**: `Host New Game` and `Back to Home`.
- **Team Standings** (only when `teamMode` is true): Sorted by total team points with member counts.
- **Full Rankings**: Ordered list of up to 50 players highlighting `You`.

---

## 6. Scoring & Team Balancing Rules

### Scoring Formula (`POST /api/game`, `action: 'answer'`)
- **Wrong or timed out**: `0` points.
- **Fixed scoring (`speedScoring: false`)**: `1,000` points for any correct answer.
- **Speed scoring (`speedScoring: true`)**:
  ```ts
  points = Math.round(1000 * (1 - took / settings.seconds / 2))
  ```
  Produces roughly **500 to 1,000 points** depending on how fast the player answered within the timer window (`10s`, `15s`, `20s`, or `30s`).
- **Fastest badge**: Only correct answers are recorded in `game:{code}:times{q}`; `fastestId` is the player with the lowest millisecond duration.

### Team Balancing
- Active teams are always the first `teamCount` entries of `TEAMS` in `src/lib/game/session.ts`:
  - `2 Teams`: **Cobalt**, **Coral**
  - `3 Teams`: **Cobalt**, **Coral**, **Emerald**
  - `4 Teams`: **Cobalt**, **Coral**, **Emerald**, **Marigold**
- On `join`, if `teamMode` is true and no team is chosen (or the requested team is outside the active set), the server counts members in each active team and assigns the player to the team with the fewest players.

---

## 7. Known Limitations & Recommended Next Steps

1. **Ayah bank size**: `SURAHS` covers all 114 Surahs, but `AYAH_BANK` currently holds 19 curated verses (13 with `nextTranslation` pairs), `MULTI_ICON_COMBOS` holds 30, and `PROPHET_STORIES` holds 14. Expanding to a verified Qur'an verse dataset/API (Uthmani Arabic + Sahih International translation) will unlock thousands of Ayah-level questions.
2. **Polling vs. real-time push**: Rooms now use adaptive HTTP polling (1.5s–2.2s, paused when hidden, stopped on `finished`) with a 1s server snapshot cache. This keeps Upstash Redis usage low on serverless hosting, though moving to SSE/WebSockets or Redis Pub/Sub later would reduce reveal latency even further and scale identically across many serverless instances.
