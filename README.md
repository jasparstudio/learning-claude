# Jaspar Learn (Learning Platform by Jaspar Studio)

Shown on screen as **Jaspar Learn** since 4 Dec 2026, with the open book and spark logo (option A, chosen by Partha). `public/logo.svg` is the source; the PNG app icons in `public/icons/` are rendered from it. Certificates still read Jaspar Studio, Learning Platform.

A learning platform that gathers Anthropic's own free courses, videos and guides into five tracks, with a timed exam per track, medals, badges, levels and a Jaspar Studio certificate that anyone can verify. Version 1 (a static page) went live 4 December 2026; version 2 (this one, with sign in, exams and certificates) was built the same day after Partha approved the wireframe and decisions A to I.

## What it is

- **Five tracks:** 1 Starters, 2 Advanced users, 3 Prompt specialization, 4 Agentic AI, 5 Finance planning. 47 items (courses, videos, guides, a webinar, a plugin), about 38 hours. Every link opens an Anthropic site; links last checked 4 Dec 2026 (all 47 answer 200, no redirects).
- **Sign in:** name plus a 6 digit PIN, with an invite code to register (group codes, see Admin). PINs are stored scrambled (scrypt). Five wrong tries lock the account for 15 minutes; a forgotten PIN needs a one-use reset code from the admin (valid 48 hours).
- **Exams:** the exam opens when every item in the track is ticked and the track's question bank is approved. 20 questions drawn evenly across the bank's four sections, 25 minutes, pass 70%. Bronze 70, silver 85, gold 95. Retake after 24 hours; the best result counts. The answer key never leaves the server; the result shows topics and items to revisit, not the key.
- **Rewards:** XP and six levels, 14 badges, stars per track, a weekly goal, a streak, an opt-in Hall of fame (certificates only). Pass all five exams for the Claude Practitioner certificate.
- **Certificates:** numbered `JS-LP-YYYY-NNNN`, printable to PDF, verifiable at `/verify/<number>`. Signed "For Jaspar Studio" with the line that it is not an Anthropic certification. The admin can revoke and restore.
- **Admin page** (inside the platform): learners, PIN resets, roles; question banks (upload, preview, approve, withdraw); invite codes and news links; certificates.
- **Invite codes (v2.1):** one reusable code per group (for example Board, Finance friends). The admin creates them on the Invite and news tab, sees how many joined with each, copies the code or a ready WhatsApp message, and can switch a code off (stops new sign ups; people already in keep access). The learners list shows which group each person joined with. On upgrade, the old single code became the group "General".
- **Phone app:** the site installs to a phone's home screen and opens full screen (a web app: manifest, icons, service worker). Android Chrome shows an Install button; iPhone shows the Safari steps (Share, then Add to Home Screen). A card on Home (phones only, can be hidden) and on Me explains it. The service worker is network first and never caches `/api/`, so learners online always get the newest version.

## Files

| Path | What |
|---|---|
| `server/server.mjs` | HTTP server: API, static files, security headers, rate limit |
| `server/logic.mjs` | content index, exam rules, XP, levels, badges, paper drawing, bank checks |
| `server/db.mjs` | SQLite (`node:sqlite`), tables and helpers |
| `public/index.html` | shell: icon rail, banner, bottom dock on phones, icon set |
| `public/app.js` | every screen, router and API calls |
| `public/app.css` | brand slot, medal tokens and app parts |
| `public/daylight.css` | Daylight Studio v3, unchanged (SHA-256 starts `838f47288a407b03`) |
| `public/content.json` | the tracks and items; edit this to change the content |
| `public/theme.js` | light by default; a learner's dark choice is kept in their browser |
| `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` | phone app: install data, offline shell, icons (violet tile, white L) |
| `archive/v1-static/` | version 1, kept for reference |

No npm packages: Node 24 only (`node:http`, `node:sqlite`, `node:crypto`).

**Question banks are not in this repo.** The repo is public, and the banks hold the answer key. They live in `~/Projects/Jaspar/apps/learning-claude-docs/banks/track-1..5.json`, are approved in the Jaspar Admin inbox, then uploaded and approved on the platform's admin page.

## Design

Daylight Studio v3. The app changes the six brand slot tokens (Jamun violet, `#5A3FC0` light, `#A994FF` dark) plus two approved deviations for this app only: medal tokens (gold, silver, bronze) and full width. Strict content security policy: no inline styles or scripts.

Checks run 4 Dec 2026 with `~/Krishna/tools/shot.mjs` at 1440px and 390px: sign in, register, home, courses, track, exam rules, exam, result (pass and fail), certificates, trophies, prompts, me, admin (learners and exams), verify. No horizontal overflow, no undefined variables. API smoke test: 53 of 53 checks pass. Not yet tested: a real iPhone, a screen reader.

Phone check 4 Dec 2026 (version 2.1): 18 screens at 360, 390, 768 and 1440 wide plus dark at 390, 90 views in all. No horizontal overflow, nothing off screen, no clipped text, tap targets at least 32px on touch screens, nothing hidden under the bottom bar, exam bar sits below the banner. Chrome reports the app installable (manifest clean, service worker active); offline it opens and says so. Fixed in this pass: the phone bottom bar had 5 buttons in 4 columns ("Me" wrapped), "Done" tags clipped on narrow track rows, small buttons on touch screens, the keyboard hint shown on phones, the sign in form below the fold on small phones.

## Run locally

```bash
DATA_DIR=./data PORT=3100 node --disable-warning=ExperimentalWarning server/server.mjs
```

On first start with no admin, the server prints a one-use **admin claim code** to its log. Register with that code as the invite code and that account becomes the admin. The server also creates the first group invite code, "General" (`JS-` plus 6 characters), shown on the admin page.

## Hosting

https://learn.jasparstudio.com

- Coolify app `learning-claude`, uuid `6pnp3y20hhpv18lbqimdskfd`, project Jaspar Studio / production. Source: public repo https://github.com/jasparstudio/learning-claude, branch `main`, Dockerfile build pack.
- **Port 3000**, set in two places: General > Networking > Ports exposes, and each entry on the Domains page (a domain keeps its own internal port; on 4 Dec the learn domain still said 80 and the site gave 502 until it was changed). Persistent storage must be mounted at **`/data`** (the SQLite file `learning.db` lives there). Without the volume every deploy wipes learners and certificates.
- Health check: `GET /healthz`. Headers: CSP, `X-Robots-Tag: noindex`, `X-Frame-Options: DENY`, `nosniff`. Session cookie is HttpOnly, SameSite Lax, Secure behind HTTPS.
- DNS: Cloudflare zone jasparstudio.com, A record `learn` to `91.98.230.58`, DNS only.
- Version 2 live 4 Dec 2026 (commit `1204b6c`); volume `6pnp3y20hhpv18lbqimdskfd-learning-claude-data` at `/data`.
- First admin: read the claim code from the Coolify runtime log (Partha does this) and register with it. A new code is made at every start until an admin exists, so use the latest one.
- Backup: copy `/data/learning.db` (with its `-wal` file) from the volume. The weekly report to the Jaspar Admin comes later.

To update: edit, commit, push `main` (GitHub account Jaspar-keystone), then deploy with `POST https://s1coolhz.seapps.io/api/v1/deploy?uuid=6pnp3y20hhpv18lbqimdskfd` (no auto deploy on push). Check the live response, not the deploy status.
