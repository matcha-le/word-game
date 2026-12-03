[![u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/matcha-le/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/matcha-le/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# Ink & Oath — a word duel against The Editor

A small, complete word game with a twist no Wordle clone has: you duel an AI
rival, **The Editor**, chapter by chapter. Every round sets both writers the
same **commission**, one letter is **cursed** each chapter, and either writer
can **steal ink** by extending the other's last word into a longer one
(ART → START robs the Editor blind).

## How to play

- You and The Editor each hold 9 letter tiles. Play a word from your rack to
  earn ink; first to 60 ink wins the chapter. Win 2 chapters to win the match.
- Every round sets a commission both writers share (e.g. "a word that
  contains AR") — meet it for +8 ink.
- One letter is cursed each chapter: a word holding it scores nothing and two
  of your tiles crumble.
- **Steal:** extend your rival's last word into a longer word and you steal
  half its ink.
- Use all 9 tiles for a **Full Quill**: +15 ink. Or swap up to 3 tiles
  instead of playing.
- Controls: type a word or click tiles, then **Play word** (or Enter). The
  live preview shows exactly what your word would earn. **Hint** shows your
  best word.

## Run it

Static files, no build step, no network:

```
node serve.ts
```

then open http://localhost:8080 — or serve `game/` with any static server and
open `game/index.html`.

## Layout

- `game/src/duel.js` — the duel engine: rules, commissions, the curse, steals, the Editor's AI
- `game/src/words.js` — the hand-written word list, letter values, dictionary builder
- `game/src/render.js` — the manuscript view (DOM)
- `game/src/main.js` — turn loop and wiring
- `game/src/shots.js` — screenshot scenes (`?shot=start|play|steal|end`)
- `game/src/sound.js` — synthesized WebAudio sounds
- `game/src/random.js` — seeded random source
- `main.ts` — hands the game in and writes the dossier
