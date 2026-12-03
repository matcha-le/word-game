// Screenshot scenes for Ink & Oath (?shot=start|play|steal|end). Each scene
// plays the real duel rules forward with scripted moves — the player's moves
// come from the same best-word search the hint button uses, bent toward a
// steal when one is on the rack — so every frame is a state a real match can
// reach, and the same seed always gives the same frame.

import { startMatch, playerMove, editorMove, endRound, nextChapter, bestWordFor, stealWordFor, weakestWordFor } from './duel.js';

/** Play one full round: the player takes their best word, the Editor answers. */
function playRound(state) {
  const best = bestWordFor(state, 'player');
  if (best) playerMove(state, best.word);
  editorMove(state);
  endRound(state);
}

/** Pose the requested scene on a fresh match. */
export function applyShotScene(state, ui, shot) {
  if (shot === 'start') {
    // the title screen, rules and all (the cover)
    ui.message = '';
    return;
  }
  startMatch(state);
  if (shot === 'play') {
    // two rounds in: ink on both bars, history filling, a draft preview live
    playRound(state);
    playRound(state);
    const next = bestWordFor(state, 'player');
    ui.draft = next ? next.word : '';
    ui.message = 'Your move — the preview shows exactly what this word earns.';
    ui.messageKind = 'hint';
    return;
  }
  if (shot === 'steal') {
    // hunt for a steal: play rounds until the Editor leaves a word whose
    // letters the player's rack can rebuild into a longer word
    for (let guard = 0; guard < 60; guard += 1) {
      const steal = stealWordFor(state, 'player');
      if (steal) {
        const result = playerMove(state, steal.word);
        if (!result.problem && result.entry.breakdown.stolen > 0) {
          ui.message = `Steal! ${steal.word.toUpperCase()} rebuilds the Editor's word and robs its ink.`;
          ui.messageKind = 'good';
          return;
        }
      }
      const best = weakestWordFor(state, 'player') || bestWordFor(state, 'player');
      if (best) playerMove(state, best.word);
      editorMove(state);
      endRound(state);
      if (state.phase === 'chapter-end') nextChapter(state);
      if (state.phase === 'match-end') break;
    }
    ui.message = 'Rebuild the Editor’s last word with extra letters to steal half its ink.';
    ui.messageKind = 'hint';
    return;
  }
  if (shot === 'end') {
    // play the whole match out with best words on both sides
    for (let guard = 0; guard < 200 && state.phase !== 'match-end'; guard += 1) {
      if (state.phase === 'chapter-end') { nextChapter(state); continue; }
      playRound(state);
    }
    ui.message = state.message;
    return;
  }
}
