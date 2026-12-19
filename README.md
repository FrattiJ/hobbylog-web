# Hobbylog

One backlog for everything you play, watch, and read — video games, movies, TV shows, books, manga, plus manual hobbies like model kits and art, and a full workout tracker for fitness. Search to add with cover art and details filled in automatically, rank what to tackle next, log your progress, and see how you stack up against your friends.

**▶ Live app: [hobbylog-web.vercel.app](https://hobbylog-web.vercel.app)**

Just sign up with an email and password — there's nothing to install and no API keys to configure. Everything runs in the browser and syncs to the cloud, so your library is the same on your phone and your computer.

> This is the hosted successor to the original desktop app. The desktop build and its phone companion have been retired — the web app is where everything happens now.

---

## What you can do

- **Track seven hobby types** — games, movies, TV, books (with manga / audiobook / comic / light-novel sub-types), manual-entry projects and art, and fitness.
- **Fitness is its own thing** — build workout routines from a bundled catalog of 873 exercises (or type your own), log sets and reps, weigh in whenever you actually step on the scale, and track personal records, progress charts, streaks and goals (including a target bodyweight). Exercises measure what suits them: weight × reps, plain reps, a timed hold, or time + distance for runs.
- **Search to add** — type a title and pick from live results. Cover art, runtime / episode counts / time-to-beat, and other details fill in automatically (RAWG for games, TMDB for movies & TV, OpenLibrary for books, MyAnimeList for manga).
- **Rank your backlog** — drag entries into priority order; new items join at the bottom.
- **"What Next"** — suggestions built only from your own library. **Next Up** picks from your backlog, leading with your own ranking but correcting it for what you actually finish; **Finish or Drop** gives a verdict on anything you started and abandoned; **Discover** offers new titles, rationed against how many months deep your backlog already is. Every pick shows its reasoning — genre affinity, your finish rate at that length, your pace in hours per week. No model calls, no cost.
- **Log progress & sessions** — track hours, pages, or episodes, and keep a session history per entry.
- **Notes, ratings and reviews**: keep running notes on anything (they save as you type and stay private), score it out of 10, and write a review when you finish it, started from your notes or written fresh. Friends see the review.
- **Stats** — hours backlogged vs. finished, completion rates, top-rated, and a **"You vs. the Field"** benchmark against the average of everyone on the app.
- **Friends** — browse who else is on the app or search by username, send a request (and take it back if you change your mind), and once you're both in, browse each other's libraries. When you've both finished the same title, see your rating head-to-head. On any entry you'll also see **the crowd's** average score.
- **Steam** — connect with one click ("Sign in through Steam"), then sync playtime onto your games or import your whole library.
- **Import your existing lists** — MyAnimeList (`.xml`), Letterboxd (`.csv`), and Goodreads (`.csv`).
- **Export everything** — pick any set of hobbies and download one Excel workbook with a sheet per hobby (plus session logs, workouts, sets, records, bodyweight and goals), or the same tables as CSV.
- **Themes**: dark and light, with the same mech and blueprint look throughout. On a phone the main places sit along the bottom of the screen.

## Getting started

1. Open **[hobbylog-web.vercel.app](https://hobbylog-web.vercel.app)** and create an account.
2. On first launch, pick which hobbies you want to track (you can change this anytime in Settings).
3. Set a **username** in Settings so friends can find you.
4. Start adding: press **Add**, search a title, and go. (Connecting Steam or importing a list from the **Import** page is a fast way to fill your library.)

---

## For developers

A real server-rendered Next.js app (not a static export) deployed on Vercel, backed by Supabase.

**Stack:** Next.js 16 · React 19 · Tailwind CSS v4 · Supabase (Postgres + Auth + Row-Level Security) · Vercel.

### Architecture notes

- `src/lib/taste.ts` builds a taste profile — genre affinity, finish rate by length, pace, stalled items — as a pure function over entries plus the session log, so it is cheap to recompute and testable line by line. `src/lib/recommend.ts` scores backlog items and new candidates against it with the same yardstick; `/api/recommend` only fetches candidates, because that is where the catalog keys live.
- `src/lib/db.ts` is a data adapter that mirrors the original desktop app's `db.ts` API surface, but backed by Supabase — which is what let the desktop UI components port over almost unchanged.
- Per-user data lives in `web_entries`, `web_sessions`, `web_photos`, `web_notes`, and `web_profile`, each protected by RLS (`auth.uid() = user_id`). Friends can read each other's entries via an `are_friends()`-gated policy; aggregate stats and username lookups go through `SECURITY DEFINER` RPCs restricted to authenticated users.
- `currentUserId()` (`src/lib/currentUser.ts`) reads the stored session rather than calling `supabase.auth.getUser()`, which round-trips to the auth server on *every* call. Nearly every data helper needs the caller's id, so that one detail was worth dozens of requests per screen on mobile. The id only filters queries — RLS re-derives `auth.uid()` from the JWT server-side, so a stale one returns nothing rather than someone else's rows.
- The `.xlsx` / `.zip` export writers (`src/lib/xlsx.ts`, `src/lib/zip.ts`) are hand-rolled and dependency-free — an xlsx is a zip of XML, and only the simplest case is needed. Both load on demand.
- External catalog searches run **server-side** in Next.js route handlers (`/api/search`, `/api/details`) so the API keys stay secret and friends need zero setup. Steam uses OpenID 2.0 (`/api/steam/*`) with one shared server-side key.

### Environment

The Supabase URL and public anon key are in `src/lib/supabaseClient.ts` (the anon key is public by design — RLS is what protects the data). Server-only secrets are set as Vercel environment variables:

| Variable | Used for |
|---|---|
| `RAWG_API_KEY` | Game search (RAWG) |
| `TMDB_API_KEY` | Movie & TV search + details (TMDB) |
| `STEAM_API_KEY` | Steam library / playtime (shared across all users) |

### Running locally

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

Set `RAWG_API_KEY`, `TMDB_API_KEY`, and `STEAM_API_KEY` in a `.env.local` file to exercise search and Steam locally.

### Deploying

Push to `main` — Vercel builds and deploys automatically. Commits must be authored with the email tied to the connected GitHub account or Vercel blocks the deploy.
