# Anil's Birthday Pub Golf ⛳

Sunday Dec 27, 2026 · Lower Lonsdale · `pubgolf.anilbronson.dev`

Next.js app on Vercel + Upstash Redis. Captains score their teams; everyone sees a live leaderboard.

- `/` Score (captains) · `/board` Leaderboard · `/teams` Captain draw & draft · `/course` Route + rules · `/host` Host (PIN)
- Local dev: `npm install && npm run dev` (in-memory store, host PIN `6767`). Tests: `npm test`.

## Deploy (same pattern as the cookbook)
1. Create a **private** GitHub repo `pub-golf`, then: `git remote add origin git@github.com:Anil-Bronson/pub-golf.git && git push -u origin main`
2. Vercel → Add New → Project → import `pub-golf` (new, separate project; don't touch `anilbronson.dev`).
3. Project → Storage → Create Database → **Upstash for Redis** (free) → connect to the project. This adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
4. Host PIN is `6767` by default. (Optional: set a `HOST_PIN` env var to override it.)
5. Redeploy so the database env vars apply.
6. Settings → Domains → add `pubgolf.anilbronson.dev`. In Porkbun, add the CNAME Vercel shows for host `pubgolf`. Don't touch existing records.
7. Open `/host`, enter your PIN, set the entry question + answers and the meet-up spot (hole 1 → Edit).

## Day-of
- Opener: Host → 🎲 Captain draw → Draw captains (everyone's phone shows the reveal) → snake draft or randomize.
- Late arrival: Host → Players → add name, pick their team.
- Fix a score: Score → Switch → pick their team.
- Free tier: ~500k Redis commands/month; the state endpoint caches 2s per instance to stay well inside it.

## Host extras
- **We're at…**: tap a stop to show a "NOW" banner + Maps link on every phone.
- **Announcement**: one-liner (or quick chips) shown in gold on every phone; tap ✕ to dismiss.
- **Join QR**: `/qr` full-screen code for the opener.
- **Hazards**: "Fixed per hole" (written on each hole) or "Draw from deck" (captains draw a random card per hole, no repeats per team).
- **Awards**: Leaderboard → 🏅 Awards & podium — tap to reveal podium, then each award.
