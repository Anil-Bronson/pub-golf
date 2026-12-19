# Anil's Birthday Pub Golf — Design

**Event:** Sunday, December 27, 2026 · Lower Lonsdale, North Vancouver
**URL:** pubgolf.anilbronson.dev

## Intent
A phone-first scorecard for ~30 friends playing pub golf in teams. Team captains
enter everyone's sips at each bar; everyone can watch a live leaderboard. It must
be dead simple to use while drunk: big tap targets, autosave, undo, no logins.

## Goals
- Captains score their team per hole: sips (strokes), penalties, bonuses, mulligan.
- Live leaderboard: teams (average strokes per player, vs par) and individuals.
- Route page: stops in order, address, map link, drink + par, NA option, rules.
- The opener: everyone brings a tall boy; it is hole 1 (par 6).
- Captain draw: the site randomly draws captains (Anil is always a captain),
  then teams are formed by a captains' snake draft OR randomized.
- Host screen (PIN): check-in, add late arrivals, run the draw/draft, edit holes
  and pars, add holes, fix any score, set the meetup spot.

## Non-goals
- No accounts or passwords for players. No desktop polish. No payments, no photos.

## Anti-goals
- Anything that needs typing mid-crawl. Lost scores. A captain locked out.

## Roster (30, host can add more)
Anil Bronson, Arianna, Joseph Masaro, Nik B, Anneliese Wong, Ethan McTavish,
Arsheya Seraji, Yasmine, Colin Zargarpour, Trent Walsh, Jehan, Anju, Aidan,
Annabella Montagano, Asia Batista-Wong, Jayden Jordan, Gaby, Serina,
Gurcharn Hoonjan, Nora, James Ting, Jadyn, Savannah Bacchus, Maxim S, Trevor H,
Kate, Lucy, Lauren, Sally, Linda.

## Course (Claude's call; host can edit)
Ordered so the breweries that close ~8pm on Sundays come first.
| # | Stop | Address | Drink / par | NA |
|---|------|---------|-------------|----|
| 1 | The Opener (meetup, set by host) | TBD | Tall boy, par 6 | Tall NA beer/soda |
| 2 | Streetcar Brewing | 123A 1st St E | Pint, par 4 | Soda |
| 3 | La Cervecería Astilleros | 226 Esplanade E | Mexican lager, par 4 | Jarritos |
| 4 | Beere Brewing | 312 Esplanade E | Half pint, par 3 | Kombucha/soda |
| 5 | North Point Brewing | 266 1st St E | Pint, par 4 | Soda |
| 6 | Copperpenny Distilling | 103-288 Esplanade E | Cocktail, par 3 | Mocktail |
| 7 | Shaketown Brewing | 105-288 Esplanade E | Pint, par 4 | Soda |
| 8 | Tap & Barrel Shipyards (19th hole) | 8 Lonsdale Ave | Birthday shot, par 1 | NA shot |
Total par 29. Hazards: hole 5 "Water hazard: no bathroom breaks"; hole 7
"Bunker: drink with your non-dominant hand (+1 if caught)".

## Rules
- 1 sip = 1 stroke. Lowest score wins.
- Penalties: Spill +1, Bathroom break +2, Fall over +2, Didn't finish +3, Puke +5.
- Bonuses: Golf outfit −1 (once), Bought the birthday boy a drink −2, Ace bonus −1
  (finish anything bigger than a shot in one sip).
- Birthday mulligan: one per player (Anil gets two) — resets that hole to par.
- NA players: same pars, NA drink shown; flagged per player.

## Scoring
- Player hole score = sips + penalties − bonuses (mulligan → par).
- Team score = average of members' totals over holes they've played, shown vs par.
- Unscored holes don't count; a player who leaves keeps what they played.

## Approaches considered
1. **Next.js on Vercel + Upstash Redis (chosen).** Same stack/host as the cookbook,
   public URL, free managed database, live via 4s polling.
2. Homelab (Caddy/Docker). Rejected: tailnet-only, friends can't reach it.
3. Static site + Vercel Blob JSON. Rejected: concurrent captain writes would clobber.

## Decided how
- Next.js App Router + TypeScript, `@upstash/redis`. Local dev uses an in-memory store.
- Data: one `config` JSON doc (players, teams, holes, settings, draft state) written
  only by host; one Redis hash of score cells keyed `player:hole` so captains never
  overwrite each other.
- Host endpoints require `HOST_PIN` (env). Score writes are open (honour system).
- Captain picks their team once; remembered in localStorage.
- Deploy like the cookbook: private GitHub repo → Vercel project → Storage: Upstash
  Redis → env `HOST_PIN` → domain `pubgolf.anilbronson.dev` → Porkbun CNAME.

## Left to the builder
Visual design (dark, high-contrast, golf-green accents), team name list, animations.
