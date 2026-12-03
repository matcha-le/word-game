// The duel engine for Ink & Oath: pure rules, no DOM. A match is best of
// three chapters against The Editor, an AI rival. Each chapter curses one
// letter (words holding it score nothing and cost tiles), each round sets
// both writers the same commission, and either writer can steal ink by
// extending the other's last word into a longer one.

import { buildDictionary, fitsRack, letterCounts, wordScore, LETTER_BAG } from './words.js';
import { makeRandom } from './random.js';

export const RACK_SIZE = 9;
export const CHAPTER_TARGET = 60;
export const MAX_TURNS = 10;
export const COMMISSION_BONUS = 8;
export const FULL_QUILL_BONUS = 15;
export const CHAPTERS_TO_WIN = 2;

const DICTIONARY = buildDictionary();
const WORD_LIST = [...DICTIONARY].sort();
const WORD_COUNTS = new Map(WORD_LIST.map((word) => [word, letterCounts(word)]));

/** True when `word` holds every letter of `inner`, counting repeats. */
function usesAllLetters(word, inner) {
  const have = letterCounts(word);
  const need = WORD_COUNTS.get(inner) || letterCounts(inner);
  for (const ch of Object.keys(need)) {
    if ((have[ch] || 0) < need[ch]) return false;
  }
  return true;
}

/** True when precomputed counts fit inside a rack's counts. */
function countsFit(need, have) {
  for (const ch of Object.keys(need)) {
    if ((have[ch] || 0) < need[ch]) return false;
  }
  return true;
}

const COMMISSIONS = [
  { kind: 'contains', label: (c) => `contains “${c.value.toUpperCase()}”` },
  { kind: 'starts', label: (c) => `starts with “${c.value.toUpperCase()}”` },
  { kind: 'ends', label: (c) => `ends with “${c.value.toUpperCase()}”` },
  { kind: 'length', label: (c) => `at least ${c.value} letters` },
];

function buildBag() {
  const bag = [];
  for (const [letter, count] of Object.entries(LETTER_BAG)) {
    for (let i = 0; i < count; i += 1) bag.push(letter);
  }
  return bag;
}

/** A fresh match. `seed` makes every draw reproducible for screenshots. */
export function newMatch(seed) {
  const random = makeRandom(seed);
  const state = {
    seed,
    random,
    chapter: 1,
    chaptersWon: { player: 0, editor: 0 },
    phase: 'title', // title | play | chapter-end | match-end
    turn: 0,
    ink: { player: 0, editor: 0 },
    racks: { player: [], editor: [] },
    bag: buildBag(),
    cursed: '',
    commission: null,
    lastWord: { player: null, editor: null },
    history: [],
    stats: { playerWords: 0, editorWords: 0, steals: 0, bestWord: '', bestScore: 0, cursedHits: 0 },
    message: '',
    winner: null,
    chapterWinner: null,
    echo: { player: [], editor: [] }, // letters the rival's last word left on this rack
  };
  return state;
}

function drawTiles(state, who, count) {
  const rack = state.racks[who];
  for (let i = 0; i < count && rack.length < RACK_SIZE; i += 1) {
    if (state.bag.length === 0) state.bag = buildBag();
    const index = state.random.int(state.bag.length);
    rack.push(state.bag.splice(index, 1)[0]);
  }
}

function pickCommission(state) {
  const kind = COMMISSIONS[state.random.int(COMMISSIONS.length)];
  let value;
  if (kind.kind === 'contains') {
    const pairs = ['ar', 'er', 'in', 'on', 'st', 'en', 'at', 'or', 'an', 'le', 'ed', 'es', 'ti', 'al', 'ou', 'ea'];
    value = pairs[state.random.int(pairs.length)];
  } else if (kind.kind === 'starts' || kind.kind === 'ends') {
    const letters = 'abcdefghilmnoprstuw';
    value = letters[state.random.int(letters.length)];
  } else {
    value = 5 + state.random.int(3);
  }
  return { kind: kind.kind, value, label: kind.label({ value }) };
}

/** Does a word satisfy this round's commission? */
export function meetsCommission(word, commission) {
  if (!commission) return false;
  const w = word.toLowerCase();
  if (commission.kind === 'contains') return w.includes(commission.value);
  if (commission.kind === 'starts') return w.startsWith(commission.value);
  if (commission.kind === 'ends') return w.endsWith(commission.value);
  if (commission.kind === 'length') return w.length >= commission.value;
  return false;
}

/** Score breakdown for a word in the current duel situation. */
export function scoreWord(state, who, word) {
  const w = word.toLowerCase();
  const rival = who === 'player' ? 'editor' : 'player';
  const letters = wordScore(w);
  const lengthBonus = Math.max(0, w.length - 3) * 2;
  const commission = meetsCommission(w, state.commission) ? COMMISSION_BONUS : 0;
  const fullQuill = w.length >= RACK_SIZE ? FULL_QUILL_BONUS : 0;
  const cursed = state.cursed && w.includes(state.cursed);
  const rivalWord = state.lastWord[rival];
  // A steal: rebuild every letter of the rival's last word inside a longer
  // word of your own (ART -> START, TEA -> STEAL). Letter-for-letter, so a
  // steal is a rewrite, not just a longer string.
  const steal = !cursed && rivalWord && w.length > rivalWord.word.length && usesAllLetters(w, rivalWord.word)
    ? Math.ceil(rivalWord.points / 2)
    : 0;
  const total = cursed ? 0 : letters + lengthBonus + commission + fullQuill;
  return { letters, lengthBonus, commission, fullQuill, cursed, steal, total };
}

/** Why a word cannot be played, or '' when it can. */
export function wordProblem(state, who, word) {
  const w = (word || '').toLowerCase().trim();
  if (w.length < 3) return 'Words need at least 3 letters.';
  if (!/^[a-z]+$/.test(w)) return 'Letters only, please.';
  if (!DICTIONARY.has(w)) return `“${w.toUpperCase()}” is not in the lexicon.`;
  if (!fitsRack(w, state.racks[who])) return 'Your rack does not hold those letters.';
  if (state.lastWord[who] && state.lastWord[who].word === w) return 'You just played that word.';
  return '';
}

/** Begin a chapter: fresh racks, a new cursed letter, first commission. */
export function startChapter(state) {
  state.ink = { player: 0, editor: 0 };
  state.turn = 0;
  state.racks = { player: [], editor: [] };
  state.bag = buildBag();
  state.lastWord = { player: null, editor: null };
  state.echo = { player: [], editor: [] };
  state.history = [];
  const cursedPool = 'bcdfghjklmpqvwxyz';
  state.cursed = cursedPool[state.random.int(cursedPool.length)];
  drawTiles(state, 'player', RACK_SIZE);
  drawTiles(state, 'editor', RACK_SIZE);
  state.commission = pickCommission(state);
  state.phase = 'play';
  state.chapterWinner = null;
  state.message = `Chapter ${state.chapter}: the letter ${state.cursed.toUpperCase()} is cursed. First to ${CHAPTER_TARGET} ink wins the chapter.`;
  return state;
}

/** Begin the match from the title screen. */
export function startMatch(state) {
  state.chapter = 1;
  state.chaptersWon = { player: 0, editor: 0 };
  state.stats = { playerWords: 0, editorWords: 0, steals: 0, bestWord: '', bestScore: 0, cursedHits: 0 };
  state.winner = null;
  return startChapter(state);
}

function applyPlay(state, who, word) {
  const w = word.toLowerCase();
  const scored = scoreWord(state, who, w);
  const rival = who === 'player' ? 'editor' : 'player';
  // spend the tiles
  const rack = state.racks[who];
  for (const ch of w.toUpperCase()) {
    const at = rack.indexOf(ch);
    if (at >= 0) rack.splice(at, 1);
  }
  state.ink[who] += scored.total;
  if (scored.steal > 0) {
    const taken = Math.min(scored.steal, state.ink[rival]);
    state.ink[rival] -= taken;
    state.ink[who] += taken;
    scored.stolen = taken;
    if (who === 'player') state.stats.steals += 1;
  } else {
    scored.stolen = 0;
  }
  if (scored.cursed) {
    // the curse bites: two tiles crumble, one fresh tile arrives
    for (let i = 0; i < 2 && rack.length > 0; i += 1) rack.splice(state.random.int(rack.length), 1);
    drawTiles(state, who, 1);
    if (who === 'player') state.stats.cursedHits += 1;
  }
  drawTiles(state, who, RACK_SIZE);
  const entry = { who, word: w, points: scored.total, breakdown: scored, turn: state.turn + 1 };
  state.lastWord[who] = entry;
  state.history.push(entry);
  // Echo: the played word leaves two of its letters on the rival's rack,
  // replacing random tiles there. That is what makes steals happen: the
  // rival now holds part of your word and can rebuild it into a longer one.
  state.echo[rival] = [];
  if (!scored.cursed && w.length >= 3) {
    const letters = [...w.toUpperCase()];
    const rivalRack = state.racks[rival];
    for (let i = 0; i < 2 && letters.length > 0 && rivalRack.length > 0; i += 1) {
      const letter = letters.splice(state.random.int(letters.length), 1)[0];
      rivalRack[state.random.int(rivalRack.length)] = letter;
      state.echo[rival].push(letter);
    }
  }
  entry.echo = [...state.echo[rival]];
  if (who === 'player') {
    state.stats.playerWords += 1;
    if (scored.total > state.stats.bestScore) { state.stats.bestScore = scored.total; state.stats.bestWord = w; }
  } else {
    state.stats.editorWords += 1;
  }
  return entry;
}

/** Every word the Editor could play, best first, honouring curse and commission. */
function editorCandidates(state) {
  const have = letterCounts(state.racks.editor.join(''));
  const found = [];
  for (const word of WORD_LIST) {
    if (word.length > RACK_SIZE) continue;
    if (!countsFit(WORD_COUNTS.get(word), have)) continue;
    const scored = scoreWord(state, 'editor', word);
    if (scored.cursed) continue;
    found.push({ word, value: scored.total + scored.steal });
  }
  found.sort((a, b) => b.value - a.value || a.word.localeCompare(b.word));
  return found;
}

/** The Editor's move: sharp in later chapters, gentler in the first. */
export function editorMove(state) {
  const candidates = editorCandidates(state);
  if (candidates.length === 0) {
    // no word: the Editor swaps three tiles and passes
    const rack = state.racks.editor;
    for (let i = 0; i < 3 && rack.length > 0; i += 1) rack.splice(state.random.int(rack.length), 1);
    drawTiles(state, 'editor', RACK_SIZE);
    const entry = { who: 'editor', word: '', points: 0, breakdown: null, turn: state.turn + 1, swapped: true };
    state.history.push(entry);
    return entry;
  }
  const poolSize = state.chapter === 1 ? Math.min(6, candidates.length) : state.chapter === 2 ? Math.min(3, candidates.length) : 1;
  const pick = candidates[state.random.int(poolSize)];
  return applyPlay(state, 'editor', pick.word);
}

/** The player's move; returns the played entry, or a problem string. */
export function playerMove(state, word) {
  const problem = wordProblem(state, 'player', word);
  if (problem) return { problem };
  const entry = applyPlay(state, 'player', word);
  return { entry };
}

/** The player swaps up to three tiles instead of playing a word. */
export function playerSwap(state, indexes) {
  const rack = state.racks.player;
  const chosen = [...new Set(indexes)].filter((i) => i >= 0 && i < rack.length).slice(0, 3);
  if (chosen.length === 0) return { problem: 'Pick at least one tile to swap.' };
  chosen.sort((a, b) => b - a);
  for (const i of chosen) rack.splice(i, 1);
  drawTiles(state, 'player', RACK_SIZE);
  const entry = { who: 'player', word: '', points: 0, breakdown: null, turn: state.turn + 1, swapped: true };
  state.history.push(entry);
  return { entry };
}

/** After both writers moved: advance the round, or end the chapter/match. */
export function endRound(state) {
  state.turn += 1;
  const playerDone = state.ink.player >= CHAPTER_TARGET;
  const editorDone = state.ink.editor >= CHAPTER_TARGET;
  if (playerDone || editorDone || state.turn >= MAX_TURNS) {
    const winner = state.ink.player === state.ink.editor
      ? (state.ink.player >= CHAPTER_TARGET ? 'player' : 'editor')
      : (state.ink.player > state.ink.editor ? 'player' : 'editor');
    state.chapterWinner = winner;
    state.chaptersWon[winner] += 1;
    if (state.chaptersWon[winner] >= CHAPTERS_TO_WIN) {
      state.winner = winner;
      state.phase = 'match-end';
      state.message = winner === 'player' ? 'The manuscript is yours. The Editor bows.' : 'The Editor keeps the manuscript. Rematch?';
    } else {
      state.phase = 'chapter-end';
      state.message = winner === 'player' ? `Chapter ${state.chapter} is yours.` : `The Editor takes chapter ${state.chapter}.`;
    }
    return state;
  }
  state.commission = pickCommission(state);
  return state;
}

/** Move on to the next chapter after a chapter-end pause. */
export function nextChapter(state) {
  state.chapter += 1;
  return startChapter(state);
}

/** The best word a rack could play right now (the hint button's answer). */
export function bestWordFor(state, who) {
  const have = letterCounts(state.racks[who].join(''));
  let best = null;
  for (const word of WORD_LIST) {
    if (word.length > RACK_SIZE) continue;
    if (!countsFit(WORD_COUNTS.get(word), have)) continue;
    const scored = scoreWord(state, who, word);
    if (scored.cursed) continue;
    const value = scored.total + scored.steal;
    if (!best || value > best.value) best = { word, value };
  }
  return best;
}

/** The humblest word a rack could play (screenshot scenes use it to stall). */
export function weakestWordFor(state, who) {
  const have = letterCounts(state.racks[who].join(''));
  let best = null;
  for (const word of WORD_LIST) {
    if (word.length > 4) continue;
    if (!countsFit(WORD_COUNTS.get(word), have)) continue;
    const scored = scoreWord(state, who, word);
    if (scored.cursed) continue;
    if (!best || scored.total < best.value) best = { word, value: scored.total };
  }
  return best;
}

/** A word on this rack that would steal from the rival's last word, if any. */
export function stealWordFor(state, who) {
  const rival = who === 'player' ? 'editor' : 'player';
  const target = state.lastWord[rival];
  if (!target || target.swapped) return null;
  const have = letterCounts(state.racks[who].join(''));
  let best = null;
  for (const word of WORD_LIST) {
    if (word.length <= target.word.length || word.length > RACK_SIZE) continue;
    if (!countsFit(WORD_COUNTS.get(word), have)) continue;
    const scored = scoreWord(state, who, word);
    if (scored.cursed || scored.steal <= 0) continue;
    const value = scored.total + scored.steal;
    if (!best || value > best.value) best = { word, value };
  }
  return best;
}
