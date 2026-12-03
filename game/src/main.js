// Ink & Oath entry point: wires the duel engine to the view, runs the
// turn loop (your word, then The Editor answers), and shows a live score
// preview while you build a word so every point is readable before you play.

import { newMatch, startMatch, nextChapter, playerMove, playerSwap, editorMove, endRound, scoreWord, wordProblem, bestWordFor } from './duel.js';
import { createView, updateView } from './render.js';
import { seedFromLocation } from './random.js';
import { playWordSound, playEditorSound, playStealSound, playCurseSound, playWinSound } from './sound.js';
import { applyShotScene } from './shots.js';

const state = newMatch(seedFromLocation());
const ui = { draft: '', preview: '', message: '', messageKind: '', busy: false, selectedSwap: new Set() };

const view = createView(document.getElementById('app'), {
  onStart() {
    startMatch(state);
    ui.draft = '';
    ui.message = state.message;
    ui.messageKind = '';
    refresh();
    view.wordInput.focus();
  },
  onNextChapter() {
    nextChapter(state);
    ui.draft = '';
    ui.message = state.message;
    ui.messageKind = '';
    refresh();
    view.wordInput.focus();
  },
  onType(value) {
    ui.draft = value.replace(/[^a-zA-Z]/g, '').slice(0, 9);
    refresh();
  },
  onTile(index) {
    if (state.phase !== 'play' || ui.busy) return;
    const letter = state.racks.player[index];
    if (!letter) return;
    if (ui.draft.length < 9) ui.draft += letter.toLowerCase();
    refresh();
    view.wordInput.focus();
  },
  onClear() {
    ui.draft = '';
    refresh();
  },
  onHint() {
    if (state.phase !== 'play' || ui.busy) return;
    const best = bestWordFor(state, 'player');
    if (best) {
      ui.draft = best.word;
      ui.message = `Hint: ${best.word.toUpperCase()} would earn ${best.value} ink.`;
      ui.messageKind = 'hint';
    } else {
      ui.message = 'No word hides in this rack — swap some tiles.';
      ui.messageKind = 'hint';
    }
    refresh();
  },
  onSwap() {
    if (state.phase !== 'play' || ui.busy) return;
    // swap the tiles the draft currently holds, else the last three tiles
    const indexes = [];
    const counts = {};
    for (const ch of ui.draft.toUpperCase()) counts[ch] = (counts[ch] || 0) + 1;
    state.racks.player.forEach((letter, index) => {
      if (counts[letter] > 0 && indexes.length < 3) { indexes.push(index); counts[letter] -= 1; }
    });
    if (indexes.length === 0) indexes.push(0, 1, 2);
    const result = playerSwap(state, indexes);
    if (result.problem) {
      ui.message = result.problem;
      ui.messageKind = 'error';
      refresh();
      return;
    }
    ui.draft = '';
    ui.message = 'You swapped tiles. The Editor writes…';
    ui.messageKind = '';
    editorTurn();
  },
  onPlay() {
    if (state.phase !== 'play' || ui.busy) return;
    const result = playerMove(state, ui.draft);
    if (result.problem) {
      ui.message = result.problem;
      ui.messageKind = 'error';
      refresh();
      return;
    }
    const entry = result.entry;
    ui.draft = '';
    if (entry.breakdown.cursed) {
      playCurseSound();
      ui.message = `Cursed ink! ${entry.word.toUpperCase()} holds ${state.cursed.toUpperCase()} — no ink, and two tiles crumble.`;
      ui.messageKind = 'error';
    } else if (entry.breakdown.stolen > 0) {
      playStealSound();
      ui.message = `Steal! ${entry.word.toUpperCase()} extends the Editor's word — +${entry.points} ink and ${entry.breakdown.stolen} stolen.`;
      ui.messageKind = 'good';
    } else {
      playWordSound();
      ui.message = `${entry.word.toUpperCase()} earns ${entry.points} ink. The Editor writes…`;
      ui.messageKind = 'good';
    }
    refresh();
    editorTurn();
  },
});

function editorTurn() {
  ui.busy = true;
  refresh();
  window.setTimeout(() => {
    const entry = editorMove(state);
    if (entry.swapped) {
      ui.message = 'The Editor swaps tiles and passes.';
      ui.messageKind = '';
    } else if (entry.breakdown.stolen > 0) {
      playStealSound();
      ui.message = `The Editor steals with ${entry.word.toUpperCase()} (+${entry.points}, ${entry.breakdown.stolen} stolen from you).`;
      ui.messageKind = 'error';
    } else {
      playEditorSound();
      ui.message = `The Editor plays ${entry.word.toUpperCase()} for ${entry.points} ink.`;
      ui.messageKind = '';
    }
    endRound(state);
    ui.busy = false;
    if (state.phase === 'chapter-end' || state.phase === 'match-end') {
      if ((state.phase === 'match-end' && state.winner === 'player') || state.chapterWinner === 'player') playWinSound();
      ui.message = state.message;
      ui.messageKind = state.chapterWinner === 'player' ? 'good' : 'error';
    }
    refresh();
    if (state.phase === 'play') view.wordInput.focus();
  }, 650);
}

function previewText() {
  const draft = ui.draft.trim().toLowerCase();
  if (state.phase !== 'play' || draft.length < 3) return draft ? 'Keep going — words need 3+ letters.' : '';
  const problem = wordProblem(state, 'player', draft);
  if (problem) return problem;
  const scored = scoreWord(state, 'player', draft);
  if (scored.cursed) return `⚠ Cursed: ${draft.toUpperCase()} holds ${state.cursed.toUpperCase()} — it would score 0.`;
  const bits = [`${draft.toUpperCase()} → ${scored.total} ink`];
  if (scored.commission) bits.push('commission ✓');
  if (scored.fullQuill) bits.push('Full Quill ✓');
  if (scored.steal) bits.push(`steals ${scored.steal} ✓`);
  return bits.join(' · ');
}

function refresh() {
  ui.preview = previewText();
  updateView(view, state, ui);
}

// Screenshot scenes (?shot=start|play|steal|end) pose real game states.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  applyShotScene(state, ui, shot);
  refresh();
} else {
  refresh();
}
