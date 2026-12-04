# Learning Claude

A simple training app that gathers Anthropic's own free courses, videos and guides into five tracks, for people starting out with Claude. Built 4 December 2026 for Partha (board members who asked for Claude training, and a friend who works in finance planning).

## What it is

- **Five tracks:** 1 Starters, 2 Advanced users, 3 Prompt specialization, 4 Agentic AI, 5 Finance planning. 47 unique items (courses, videos, guides, a webinar, a plugin), about 38 hours of listed time.
- **Four screens:** Home (progress, next item, track cards), Tracks (one track at a time, tick items done), Prompts (a five part request builder with examples and copy), Library (everything in one list, filter and search).
- **Generic on purpose:** no internal names, no examples from our own build. Every link opens an Anthropic site: academy.claude.com, claude.com, support.claude.com, platform.claude.com, anthropic.com, github.com/anthropics.
- **No accounts, no server:** progress, theme choice and the prompt draft live in each viewer's browser (localStorage). Nothing is sent anywhere.

## Files

| File | What |
|---|---|
| `index.html` | shell: side rail, top bar, bottom dock on phones, icon set |
| `daylight.css` | Daylight Studio v3 reference stylesheet, copied unchanged from `~/Projects/Jaspar/design-system/daylight-studio/daylight.css` (SHA-256 starts `838f47288a407b03`) |
| `app.css` | brand slot plus app parts, tokens only |
| `app.js` | all content (the `TRACKS` array) and the four screens |

## Design

Daylight Studio v3, per its section 11: the app changes only the six brand slot tokens. Brand is **Jamun violet** (`#5A3FC0` light, `#A994FF` dark). Contrast checked: light text on soft 6.2:1, ink on brand 7.2:1; dark 5.4:1 and 7.3:1 (AA needs 4.5).

Checks run 4 Dec 2026 with `~/Krishna/tools/shot.mjs`: Home, Tracks, Prompts and Library at 1440px and 390px, Home in light and dark. No horizontal overflow, no undefined variables. No hex outside the brand slot, no raw font sizes, no inline layout styles, no emoji, no long dashes. Not yet tested: keyboard tab order on every screen, a real iPhone.

## Updating the content

Edit the `TRACKS` array at the top of `app.js`. Each item is `[type, title, url, minutes or null, one line why, optional label]`. Types: course, video, guide, practice, webinar, plugin. Anthropic adds courses and videos often; the full lists are https://academy.claude.com/courses and https://claude.com/resources/videos. Re-check links before each update.

## Hosting

Address approved by Partha 4 Dec 2026: **https://learn.jasparstudio.com**. Same pattern as the `jaspar-studio` Coolify app: Dockerfile build pack, `nginx:1.27-alpine` serving the four files. `nginx.conf` adds `X-Robots-Tag: noindex, nofollow`, `nosniff`, a referrer policy and `no-cache`; `robots.txt` disallows all. Local git repo on `main` (commit 3576237), no remote yet.

To go live (Partha's hands, the deploy token is read+deploy only):
1. Private GitHub repo `jasparstudio/learning-claude`, push `main`.
2. Coolify: new application from that repo, Dockerfile build pack, port 80, domain `https://learn.jasparstudio.com`.
3. Cloudflare zone jasparstudio.com: A record `learn` to `91.98.230.58`, DNS only (grey cloud).
4. Deploy (`POST /api/v1/deploy?uuid=<app uuid>`), then check the live response: HTTP 200, page title, `X-Robots-Tag` header.
