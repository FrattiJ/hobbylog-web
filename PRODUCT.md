# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Jacob first, then a small circle of friends who have their own accounts. Sign-up stays open to anyone.

He uses it in two situations:

- **On the phone, in the moment.** Logging sets at the gym, an episode after watching it, pages before bed, a quick note about a game or film while it is fresh.
- **On the laptop, planning.** Ranking the backlog, reading What Next, importing lists, looking at stats and the shelf.

## Product Purpose

One backlog for everything he plays, watches, reads, builds and cooks: video games, movies, TV, books (with audiobook, manga, comic, webtoon and light-novel sub-types), manual projects, art, recipes, and a full workout tracker for fitness. It decides what is next from his own history, logs progress and sessions, and lets him look back at what he finished. Success is opening it, doing the one thing he came for (log, jot, pick, check), and closing it.

## Positioning

Every hobby in one place, with suggestions built only from his own library (genre affinity, finish rate by length, pace) and no AI calls. A full workout tracker lives inside the same app. Personal OS reads it every night.

## Operating Context

- Personal OS (a separate project) calls `/api/os/hobby`, `/api/os/library` and `/api/os/workouts` nightly and writes the result into the Obsidian vault. Those endpoints keep their shape; new fields are additive only.
- Imports come from Steam, MyAnimeList, Letterboxd and Goodreads; exports go to Excel or CSV.
- Friends can browse each other's libraries and compare ratings on titles both have finished.

## Capabilities and Constraints

- Next.js 16 (App Router, Turbopack), React 19, Supabase (Postgres, Auth, Row Level Security), deployed on Vercel. Every branch push gets a Vercel preview that runs against the live database.
- Database migrations are applied by hand, separately from deploys, so code must not assume a migration has run.
- Each entry has **notes** (a running notepad, private to the owner) and an optional **review** (written when finished, visible to friends). A finished entry with no separate review shows its notes to friends as the review, so reviews written in notes before 0.13.0 keep working.
- Terminology: an *entry* is one thing in the library; a *session* is one sitting logged against it; *backlog* is owned and not started; *wishlist* is not owned yet; *shelf* is the finished things by year; *What Next* is the suggestion page.
- **Open decision:** after the 0.13.0 design pass, a full overhaul of every page, and then of how some of them work (Fitness, What Next and others), to streamline usability. 0.13.0 restyles those flows without changing them.

## Brand Commitments

- Name: Hobbylog, always one word.
- The mech and blueprint look, refined rather than replaced: Orbitron for page titles and the wordmark only, Barlow for everything read or pressed, Share Tech Mono for large figures only, the chamfered corner as the one signature shape, one accent colour per hobby, dark and light themes.
- Copy is plain, sentence case, in the app's own voice. No emoji.

## Evidence on Hand

- A real library of about 175 entries (snapshot in the vault at `99 Meta/data/hobbylog.json`), mostly finished audiobooks, films and TV, with a handful of games and projects in progress.
- No testimonials, press or usage numbers exist. Do not invent any.

## Product Principles

1. The thing he came to do is one tap or one click from where he lands.
2. Nothing he typed is lost: changes save as they happen, and anything that needs an explicit save says so and guards against leaving.
3. His own data leads. Suggestions explain themselves and use only his history.
4. One vocabulary across every screen: the same button, tab, card and field look the same everywhere.
5. Familiar product patterns first; the mech identity shows in type, colour and the chamfer, never in invented controls.

## Accessibility & Inclusion

Keep what exists: body text steps checked against their surfaces (4.5:1 minimum for copy), visible keyboard focus outlines, a skip link, reduced-motion support, a display size setting (compact to extra large), and 16px inputs on touch screens so iOS does not zoom.
