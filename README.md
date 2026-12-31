# skillswap ⇄

**Trade skills, not money.** Teach what you know, learn what you don't.
SkillSwap matches people who teach what you want to learn — and want to learn
what you teach. Guitar ⇄ video editing. Coding ⇄ cooking. Everyone is a teacher.

![stack](https://img.shields.io/badge/stack-Node%20%2B%20vanilla%20JS-17532F)
![deps](https://img.shields.io/badge/dependencies-zero-C7F071)

## Run it

```bash
npm start          # → http://localhost:4173
PORT=8080 npm start
npm run dev        # auto-restart on changes (node --watch)
```

No install step, no build step, no dependencies. Requires Node ≥ 18.
On first boot the server seeds `data/db.json` with 15 demo profiles
(including Dibias as the editable "you" profile), sample requests and a chat.
**Delete `data/db.json` and restart to reset to fresh seed data.**

## What you can do

- **Home** — editorial hero, how-it-works steps, live community stats, your top 3 matches
- **Explore** — search + filter by city/category, sort by two-way match %, rating or swaps
- **Profile view** — full card with teach/learn skills, languages, mode, rating
- **Swap requests** — propose "I'll teach X ⇄ you teach me Y" with a message;
  inbox/sent tabs, accept/decline, duplicate-request protection
- **Messages** — chats unlock automatically when a swap is accepted
- **My profile** — edit name, city, headline, bio, teach/learn skills, mode, languages;
  match scores recompute instantly

## Design

- **Palette (Cubee green tonal system):** pale mint `#F2F6F2` ground, deep forest
  `#17532F` core, near-black green `#0B2515` ink/dark panels, sage `#BACBA6`,
  moss `#75914B`, muted sage `#7F9880`, slate-green `#526358`, lime `#C7F071`
  used sparingly as the spark. Category chips are tints/shades of the same ladder.
- **Layout:** LinkedIn-clean sticky nav + profile cards, RMG-style editorial hero
  (big bold headline, section labels, numbered 01–04 steps, cube board).
- Rounded geometric sans (Plus Jakarta Sans, system fallback), lowercase wordmark,
  generous whitespace, mobile-first responsive, keyboard friendly, aria labels,
  toasts, skeleton loading and empty states.

## API

| Method | Route | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check |
| GET | `/api/stats` | Counts, categories, city/skill lists |
| GET | `/api/profiles?search=&city=&category=&skill=&sort=match\|rating\|swaps` | List/search/filter profiles (with match %) |
| GET | `/api/profiles/:id` | Profile detail |
| POST | `/api/profiles` | Create profile |
| PUT | `/api/profiles/:id` | Update profile |
| GET / PUT | `/api/me` | The demo "you" profile |
| GET | `/api/requests?box=inbox\|sent\|all` | Swap requests |
| POST | `/api/requests` | Create request `{toProfileId, offerSkill, wantSkill, message}` |
| PATCH | `/api/requests/:id` | Respond `{status: "accepted" \| "declined"}` |
| GET | `/api/messages` / `?requestId=` | Accepted-swap threads (+ messages) |
| POST | `/api/messages` | Send message `{requestId, text}` |

Validation with proper status codes (400/403/404/409), 1 MB body limit,
path-traversal-safe static serving, SPA fallback.

**Match score:** 20 base + up to 45 for "they teach what I want" +
up to 35 for "I teach what they want", capped at 98.

## Structure

```
skillswap/
├── package.json          # start/dev scripts, zero dependencies
├── server/
│   ├── index.js          # HTTP server, routing, static files
│   ├── api.js            # REST handlers, validation, match scoring
│   ├── db.js             # JSON-file database (seed on first boot)
│   └── seed.js           # 15 demo profiles, requests, messages
├── public/
│   ├── index.html        # app shell, sticky nav, footer
│   ├── css/styles.css    # Cubee design tokens + all components
│   └── js/
│       ├── app.js        # hash router + views (home/explore/requests/messages/profile)
│       ├── api.js        # fetch wrapper
│       └── components.js # cards, chips, modal, toasts, helpers
└── data/db.json          # created on first run (gitignored)
```

## Notes / next steps

- Single demo user ("you" = Dibias) — real auth would slot in at `/api/me`.
- JSON file DB is perfect for a demo/small community; swap `server/db.js`
  for SQLite/Postgres when it grows.
- Deploy anywhere Node runs (Render, Railway, Fly, a VPS): `npm start`,
  set `PORT`. Note: JSON DB needs a persistent disk to keep data.
