![make.fun reward](https://make.fun/badge/best-card-game-20261218-0000/reward.svg)
![make.fun rank](https://make.fun/badge/best-card-game-20261218-0000/dengjunqian2/starforge-duels/rank.svg)
![make.fun reward](https://make.fun/badge/best-card-game-20261218-0000/dengjunqian2/starforge-duels/reward.svg)

# Starforge Duels — 星铸对决

A complete collectible-card dueling game that runs offline in a desktop
browser: forge a 30-card deck, summon minions, trade into Taunts, and
burn the enemy hero down before fatigue burns you.

Built for the make.fun bounty
[Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

![Battle](screenshots/01-battle.jpg)

## Play

Open `game/index.html` in a desktop browser (or serve the `game/`
folder with any static file server). No network, no dependencies, no
external assets — every card face is drawn procedurally and every
sound is synthesised with WebAudio.

## What's inside

- **134-card pool** across five classes plus neutral: minions, spells
  and weapons in four rarities, each with bilingual name, rules text
  and flavour. Ten keywords: Taunt, Charge, Divine Shield,
  Deathrattle, Battlecry, Windfury, Poisonous, Lifesteal, Stealth,
  Freeze.
- **Five heroes**, each with a distinct hero power (spark, squire,
  growth, dagger, mend) and a class card pool.
- **Full duel rules**: mana crystals to 10, summoning sickness,
  weapons and durability, armor, fatigue, the Coin for the second
  player, battle log, hover card preview with keyword explanations.
- **Campaign ladder**: 30 AI duelists across six ranks (Bronze to
  Legend), unlocked one by one, with style, stars and shard rewards.
- **Four AI difficulties**: Easy (mistake-prone), Normal (sensible
  trades), Hard (lethal detection, board valuation), Legend
  (one-ply lookahead, holds removal and board clears).
- **20 lethal puzzles**: fixed one-turn positions with hints, retries
  and 3-star ratings.
- **Daily duel**: date-seeded opponent and rule twist (double mana,
  wild keywords, big hands, fragile heroes, armored, cheap spells) —
  the same seed for everyone that day, with a monthly calendar.
- **Deck builder**: class tabs, mana curve, auto-fill, random deck,
  copy limits (2 per card, 1 legendary), multiple saved decks.
- **Collection**: search, class/rarity/cost filters, sorting,
  owned counts and completion progress; wins unlock new cards.
- **34 achievements**, statistics (win rate, streaks, per-class
  records, favourite card), XP levels and star shards.
- **Save system**: progress, decks, collection, achievements and
  settings persist in localStorage, with export/import text and
  full reset.
- **Bilingual** English/中文 throughout, settings for volume, music,
  sound, animation speed and card preview.

Defeat works exactly like victory, minus the confetti: the result
screen shows turns, damage dealt, biggest turn and time, with
Play Again and Main Menu — and the forge always lets you queue again.

## Screenshots

| Battle | Menu |
| --- | --- |
| ![Battle](screenshots/01-battle.jpg) | ![Menu](screenshots/02-menu.jpg) |
| Collection | Victory |
| ![Collection](screenshots/03-collection.jpg) | ![Victory](screenshots/04-victory.jpg) |

Screenshot scenes are reproducible in-game via `?shot=battle`,
`?shot=menu`, `?shot=collection` and `?shot=victory`.

## Layout

- `game/index.html` — entry page
- `game/style.css` — arena theme
- `game/js/cards.js` — 134-card pool, heroes, deck recipes
- `game/js/engine.js` — deterministic duel rules (pure, no DOM)
- `game/js/ai.js` — four-tier AI
- `game/js/content.js` — campaign, puzzles, daily twists, achievements
- `game/js/save.js` — persistence, export/import, progression
- `game/js/ui.js` — every screen and battle interaction
- `game/js/audio.js` — WebAudio-synthesised sound and ambient pad
- `game/js/i18n.js` — English/中文 text table
- `main.ts` — dossier entrypoint (Node 22)
- `vendor/makefun-game.ts` — make.fun game library, copied verbatim

## License

MIT — see [LICENSE](LICENSE).
