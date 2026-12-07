# DESIGN.md: Card Battler (working title TBD)

Living design doc. Every thread reads this first and updates it when a decision is made. Keep it short: decisions and reasons, not essays.

## Vision

A browser-playable, 1v1 tactical card battler. Matches are short, readable and decided by in-match decisions, not by collection or deck tuning. Two ideas carry it:

1. **Best-of-3 tension** (inspired by round-based battlers): you choose when to fight for a round and when to cut your losses, and card advantage carries between rounds.
2. **Objectives you must hold** (inspired by location-based battlers): winning means taking ground *and keeping it*.

Original rules, names, art and factions. Placeholder art until the core loop is fun.

## Constraints (decided)

- Runs entirely in the browser.
- **Static faction decks.** No deckbuilding, no collection. Each faction is a fixed list that everyone gets.
- Built iteratively: paper rules, then a playable prototype vs. a simple AI or hotseat, then iterate.

## Pitfalls seen in comparable games (what to steer clear of)

| Pitfall | Where it showed up | Our answer |
|---|---|---|
| **Monetization gating power**: new cards locked behind pricey bundles or a slow grind, so wins feel bought | Marvel Snap's card acquisition and premium bundles drew repeated revolts; Artifact's pay-for-everything launch sank it | Static decks. Nothing that affects play is ever sold or unlocked |
| **Power creep and stale metas**: each release outclasses the last, a few decks dominate | Common complaint across Snap, Hearthstone and Gwent | Fixed card pools, balanced as a whole; changes are tuning passes, not new power |
| **"Solitaire" play**: both players do their own thing, little interaction | Snap (simultaneous reveal), late Gwent | Every faction needs answers that touch the opponent's board; objectives force contact |
| **Uncontrolled randomness** decides games | Snap's random locations, Artifact's random arrows, RNG-heavy card effects | Randomness only in the draw. Objectives are revealed up front or on a known schedule |
| **Going-first / tempo advantage** | Gwent's coin-flip disadvantage was a long-running complaint | Explicit compensation for the second player (an extra card or the last say), tested early |
| **Dead rounds**: one player passes and the rest is a formality | Classic round-based "dry pass" problem | Keep a reason to play after a pass (objectives still score, so passing is not free) |
| **Overhauls that alienate the base**: a redesign changes the game people liked | Gwent's Homecoming rework | Lock the core loop early; change the core only via an explicit decision in this doc |
| **Complexity and onboarding wall** | Artifact | Few keywords, every number visible, matches under ~10 minutes |
| **Feast-then-famine dev cadence**: launch hype, then content droughts | Gwent's slow content, Snap layoffs, LoR stopping PvP | Not our problem until there is an audience, but keep content cheap to make (data-driven cards) |

Sources: [TechRadar on Snap changes](https://www.techradar.com/gaming/mobile-gaming/i-used-to-play-marvel-snap-every-day-but-im-so-frustrated-by-its-recent-changes-im-leaving-for-my-new-favorite-card-game), [Spilled.gg on Snap pricing revolt](https://spilled.gg/marvel-snap-players-revolt-new-card-system-pricing), [snap.fan on Snap monetization](https://snap.fan/news/is-marvel-snap-too-aggressive-with-monetization), [Kotaku on Gwent update backlash](https://kotaku.com/gwent-players-arent-happy-with-the-games-big-new-update-1821515193), [Gfinity on Gwent's rise and end](https://www.gfinityesports.com/article/how-cd-projekts-gwent-rose-to-glory-and-why-losing-it-still-cuts-deep), [PC Gamer on Artifact](https://pcgamer.com/why-did-artifact-fail-and-what-can-valve-do-to-save-it), [mein-mmo on LoR's revenue](https://mein-mmo.de/en/legends-of-runeterra-the-lol-card-game-was-too-generous-never-made-money,1086801), [Pocket Tactics on falling out of mobile card games](https://www.pockettactics.com/fell-out-of-love-mobile-card-games).

## Promising mechanics

- **One hand for the whole match.** Small draws between rounds, so spending cards to win a round has a real cost later.
- **Pass to cut losses.** Passing locks you out of the round but keeps your cards. The opponent must decide how much to spend to take it.
- **Recall.** Pull your own unit back to hand (save it for a later round) or bounce an enemy to break a hold. Core to the "bleed them out" strategy.
- **Objectives with a rule each.** For example: "+2 power to the unit played here first", or "holder draws a card at round end". Revealed before the round so they are planned around, not gambled on.
- **Persistent control.** A captured objective stays yours until the opponent takes it back, so holding matters across rounds.
- **Fortify / decay.** Units left on an objective either dig in (gain power) or tire (lose power). This tunes how sticky a hold is.
- **Faction asymmetry through playstyle, not power.** One faction swarms, one fortifies, one recalls and redeploys, one manipulates objectives.
- **Small pre-match choice instead of deckbuilding.** For example, pick 1 of 3 faction "commanders" or tactics cards. It adds variety without a meta race. (Optional, later.)

## Mechanics to avoid

- Random card generation ("add a random card to your hand") as a core engine.
- Random objectives revealed mid-match that can flip a game you played well.
- Doubling stakes or betting mechanics that reward bluffing over board play (a "snap" cube). Revisit only if matches feel low-stakes.
- Combo engines that let one player take a long turn the other can't touch.
- Hard counters that make faction matchups decided before the first card.
- Hidden simultaneous turns (at least for v1). Alternating plays are easier to read, to test and to write an AI for.

## Core loop concepts (pick one to prototype)

### A. Three Fronts (objectives first)
Three objectives on the board for the whole match. A match is up to 3 rounds. Each round players alternate playing one card or passing; when both pass, each objective goes to whoever has more power there and stays captured. **Win by holding 2 of 3 objectives at the end of any round after round 1, or at the end of round 3.** Units stay on the board between rounds, but lose some power (decay), so a hold must be topped up. Recall saves units or breaks enemy holds.
*Why it's good:* the Snap "maintain what you won" feel with Gwent pacing and hand economy. *Risk:* snowballing once someone holds 2; needs a comeback valve.

### B. Banners (rounds first)
Classic best-of-3 rounds. Each round is fought over a single objective revealed in advance, with its own rule. The round winner plants a banner there, and the banner gives an ongoing bonus. In later rounds the opponent can raze a banner by meeting its condition, which takes the round win away. First to 2 standing banners wins.
*Why it's good:* closest to the pass-and-bleed strategy, with a twist that makes won rounds something to defend. *Risk:* simplest board, so it may feel thin; the raze rule must be clear.

### C. Majority Rule (hybrid)
Three objectives; each round is won by whoever controls 2 of 3 at round end. Best of 3 rounds. The board carries over between rounds, but each round the round winner's units decay more than the loser's (a built-in catch-up). Passing early concedes the round but keeps cards and leaves your units fresh for the next.
*Why it's good:* every round is a 3-lane puzzle and passing has a clear upside. *Risk:* most rules to explain; the decay numbers need tuning.

**Chosen: A (Three Fronts).** Prototype it first. It is the most distinctive and tests the "hold what you won" idea directly. B's banners can be folded in as an objective rule if A feels too static.

## Open questions

- Card count per faction (start: 20) and hand size (start: 8, draw 2 between rounds)?
- How does the second player get compensated?
- Number of starting factions (start: 2 for the prototype)?
- Single player vs. AI first, or hotseat first? (Suggest a hotseat first for quick rule tests, then a simple AI.)

## Prototype v0 (prototype/)

Hot-seat, plain HTML/JS, no build step. Open `prototype/index.html` in a browser. Logic is in `prototype/game.js` (data-driven cards); `node prototype/sim.test.js` runs 2000 random games as a smoke test.

Starting numbers, all in `RULES` / `CARDS` / `FACTIONS` in game.js:
- 2 factions, 20 cards each. **Iron Legion** fortifies (Entrenched units skip decay, Rally buffs, Fall Back recalls own units). **Ash Raiders** recall and redeploy (Ambush, Hit and run returns to hand at round end, Smoke Bomb bounces any unit, Saboteur weakens).
- Hand 8, draw 2 between rounds, hand limit 10. Decay -1 per round; units at 0 are removed.
- Objectives (fixed, visible): **Watchtower** first unit played each round +2; **Supply Depot** holder draws +1; **Old Fort** holder's units there don't decay.
- Capture at round end by higher power; ties keep the current holder. Win: hold 2+ at the end of round 2 or 3; after round 3 more holds wins, else draw.
- Second player compensation: draws 1 extra card at the start.
- Comeback valve: whoever holds fewer fronts draws 1 extra between rounds, and the player holding more fronts goes first next round (the trailing player gets the last say).

**AI opponent and coach (v0.1).** `prototype/ai.js` plays one move ahead with a hand-tuned score: what each front is worth this round, minus the value of the cards spent, with leads under 8 power treated as unsafe while the opponent can still act, and passing scored as if the opponent then takes every unsafe front. It reads only the board, its own hand and the hand sizes. The same scoring powers the coach panel: a suggested move with a one-line reason, a preview of who holds what if the round ended now, and how many cards you would draw. `node prototype/ai.test.js` checks it beats random play (over 90% as either side).

First observation: under random play ~96% of matches end in round 2, so the "hold 2 after round 2" rule decides most games early. Watch this in real play; if it feels abrupt, try "must hold 2 at two consecutive round ends" or "round 3 only".

## Decision log

- 2026-12-07: Static faction decks, browser-only, best-of-3 plus objectives as the direction.
- 2026-12-07: Core loop A (Three Fronts) chosen for the first prototype.
- 2026-12-07: Prototype v0 is a hot-seat plain HTML/JS page (no build step) so it runs from a file or as a single published page. Numbers above are starting guesses to tune.
- 2026-12-07: Second player draws +1 card; trailing player draws +1 between rounds and gets the last say (leader goes first). Answers the "second player" open question for v0.
- 2026-12-07: Added a vs-AI mode (default) and an in-game coach, because the round flow wasn't clear from the rules alone. Hot-seat stays as an option.
