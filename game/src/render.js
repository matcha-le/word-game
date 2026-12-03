// The view for Ink & Oath: a manuscript duel rendered as DOM. The page is a
// sheet of parchment under lamplight — The Editor's panel at the top, the
// commission and the cursed letter in the middle, your rack of letter tiles
// at the bottom, and the duel's history down the side. This module builds
// the DOM once and repaints it from game state; it holds no rules.

import { CHAPTER_TARGET, RACK_SIZE } from './duel.js';
import { LETTER_VALUES } from './words.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function inkBar(label, value, className) {
  const wrap = el('div', 'inkbar');
  const head = el('div', 'inkbar-head');
  head.append(el('span', 'inkbar-label', label), el('span', 'inkbar-value', `${value} / ${CHAPTER_TARGET} ink`));
  const track = el('div', 'inkbar-track');
  const fill = el('div', `inkbar-fill ${className}`);
  fill.style.width = `${Math.min(100, (value / CHAPTER_TARGET) * 100)}%`;
  track.append(fill);
  wrap.append(head, track);
  return wrap;
}

function wordTiles(word, className) {
  const row = el('div', `word-tiles ${className || ''}`);
  for (const ch of word.toUpperCase()) {
    const tile = el('span', 'mini-tile', ch);
    const points = el('small', 'mini-points', String(LETTER_VALUES[ch] || 0));
    tile.append(points);
    row.append(tile);
  }
  return row;
}

function breakdownText(entry) {
  if (!entry || entry.swapped) return 'swapped tiles and passed';
  const b = entry.breakdown;
  if (!b) return '';
  if (b.cursed) return 'cursed ink — scores nothing, two tiles crumble';
  const parts = [`letters ${b.letters}`];
  if (b.lengthBonus) parts.push(`length +${b.lengthBonus}`);
  if (b.commission) parts.push(`commission +${b.commission}`);
  if (b.fullQuill) parts.push(`full quill +${b.fullQuill}`);
  if (b.stolen) parts.push(`stole ${b.stolen} ink`);
  return parts.join(' · ');
}

/** Build the whole page skeleton inside `root`; returns handles for updates. */
export function createView(root, handlers) {
  root.innerHTML = '';
  const view = {};

  const header = el('header', 'masthead');
  const title = el('h1', 'game-title', 'INK & OATH');
  const subtitle = el('p', 'game-subtitle', 'A word duel against The Editor — out-write the red pen.');
  const chapterPips = el('div', 'chapter-pips');
  header.append(title, subtitle, chapterPips);
  view.chapterPips = chapterPips;

  const board = el('main', 'board');

  // The Editor's panel
  const editorPanel = el('section', 'panel editor-panel');
  const editorHead = el('div', 'panel-head');
  editorHead.append(el('span', 'avatar editor-avatar', '✒'), el('h2', 'panel-name', 'The Editor'));
  view.editorInk = el('div', 'ink-slot');
  view.editorWord = el('div', 'last-word');
  editorPanel.append(editorHead, view.editorInk, view.editorWord);

  // The middle: commission, curse, message
  const middle = el('section', 'middle');
  view.commission = el('div', 'commission');
  view.curse = el('div', 'curse');
  view.message = el('p', 'message');
  middle.append(view.commission, view.curse, view.message);

  // The player's panel
  const playerPanel = el('section', 'panel player-panel');
  const playerHead = el('div', 'panel-head');
  playerHead.append(el('span', 'avatar player-avatar', '🖋'), el('h2', 'panel-name', 'You, the Author'));
  view.playerInk = el('div', 'ink-slot');
  view.playerWord = el('div', 'last-word');
  view.rack = el('div', 'rack');
  const builder = el('div', 'builder');
  view.wordInput = el('input', 'word-input');
  view.wordInput.type = 'text';
  view.wordInput.placeholder = 'Type a word, or click tiles…';
  view.wordInput.autocomplete = 'off';
  view.wordInput.spellcheck = false;
  view.wordInput.addEventListener('input', () => handlers.onType(view.wordInput.value));
  view.wordInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') handlers.onPlay();
  });
  view.preview = el('div', 'preview');
  const buttons = el('div', 'buttons');
  view.playButton = el('button', 'btn btn-play', 'Play word ⏎');
  view.playButton.addEventListener('click', () => handlers.onPlay());
  view.swapButton = el('button', 'btn btn-swap', 'Swap tiles');
  view.swapButton.addEventListener('click', () => handlers.onSwap());
  view.hintButton = el('button', 'btn btn-hint', 'Hint');
  view.hintButton.addEventListener('click', () => handlers.onHint());
  view.clearButton = el('button', 'btn btn-clear', 'Clear');
  view.clearButton.addEventListener('click', () => handlers.onClear());
  buttons.append(view.playButton, view.swapButton, view.hintButton, view.clearButton);
  builder.append(view.wordInput, view.preview, buttons);
  playerPanel.append(playerHead, view.playerInk, view.playerWord, view.rack, builder);

  // History column
  const side = el('aside', 'side');
  side.append(el('h3', 'side-title', 'The duel so far'));
  view.history = el('ol', 'history');
  side.append(view.history);
  view.stats = el('div', 'stats');
  side.append(view.stats);

  board.append(editorPanel, middle, playerPanel, side);

  // Overlay screens (title, chapter end, match end)
  view.overlay = el('div', 'overlay hidden');
  view.overlayCard = el('div', 'overlay-card');
  view.overlay.append(view.overlayCard);

  root.append(header, board, view.overlay);
  view.handlers = handlers;
  return view;
}

function renderPips(view, state) {
  view.chapterPips.innerHTML = '';
  const label = el('span', 'pips-label', `Chapter ${state.chapter} · first to win 2 chapters`);
  view.chapterPips.append(label);
  for (const who of ['player', 'editor']) {
    const group = el('span', `pip-group ${who}`);
    group.append(el('span', 'pip-name', who === 'player' ? 'You' : 'Editor'));
    for (let i = 0; i < 2; i += 1) {
      group.append(el('span', `pip${state.chaptersWon[who] > i ? ' won' : ''}`, state.chaptersWon[who] > i ? '●' : '○'));
    }
    view.chapterPips.append(group);
  }
}

function renderLastWord(slot, entry, emptyText) {
  slot.innerHTML = '';
  if (!entry) {
    slot.append(el('p', 'last-empty', emptyText));
    return;
  }
  if (entry.swapped) {
    slot.append(el('p', 'last-empty', 'Swapped tiles and passed.'));
    return;
  }
  slot.append(wordTiles(entry.word, entry.breakdown && entry.breakdown.cursed ? 'cursed-word' : ''));
  const line = el('p', 'last-line', `+${entry.points} ink — ${breakdownText(entry)}`);
  slot.append(line);
}

function renderRack(view, state, ui) {
  view.rack.innerHTML = '';
  const used = new Map();
  for (const ch of (ui.draft || '').toUpperCase()) used.set(ch, (used.get(ch) || 0) + 1);
  const echoCounts = new Map();
  for (const ch of state.echo.player) echoCounts.set(ch, (echoCounts.get(ch) || 0) + 1);
  const seen = new Map();
  state.racks.player.forEach((letter, index) => {
    const count = (seen.get(letter) || 0) + 1;
    seen.set(letter, count);
    const inDraft = count <= (used.get(letter) || 0);
    const isEcho = count <= (echoCounts.get(letter) || 0);
    const tile = el('button', `tile${inDraft ? ' in-draft' : ''}${state.cursed === letter.toLowerCase() ? ' cursed-tile' : ''}${isEcho ? ' echo-tile' : ''}`);
    tile.append(el('span', 'tile-letter', letter), el('small', 'tile-points', String(LETTER_VALUES[letter] || 0)));
    tile.title = state.cursed === letter.toLowerCase() ? 'Cursed letter this chapter' : isEcho ? 'Echo letter from the Editor’s last word — rebuild it to steal' : `Tile ${letter}`;
    tile.addEventListener('click', () => view.handlers.onTile(index));
    view.rack.append(tile);
  });
  for (let i = state.racks.player.length; i < RACK_SIZE; i += 1) {
    view.rack.append(el('span', 'tile tile-empty', '·'));
  }
}

function renderHistory(view, state) {
  view.history.innerHTML = '';
  const recent = [...state.history].reverse().slice(0, 9);
  for (const entry of recent) {
    const item = el('li', `history-item ${entry.who}`);
    const who = entry.who === 'player' ? 'You' : 'Editor';
    if (entry.swapped) {
      item.textContent = `${who} swapped tiles.`;
    } else {
      const steal = entry.breakdown && entry.breakdown.stolen ? ` · stole ${entry.breakdown.stolen}` : '';
      item.textContent = `${who}: ${entry.word.toUpperCase()} +${entry.points}${steal}`;
    }
    view.history.append(item);
  }
  view.stats.innerHTML = '';
  const s = state.stats;
  view.stats.append(
    el('p', 'stat', `Best word: ${s.bestWord ? `${s.bestWord.toUpperCase()} (${s.bestScore})` : '—'}`),
    el('p', 'stat', `Steals: ${s.steals} · Cursed hits: ${s.cursedHits}`),
    el('p', 'stat', `Round ${Math.min(state.turn + 1, 10)} of 10`),
  );
}

function renderOverlay(view, state, ui) {
  const show = state.phase === 'title' || state.phase === 'chapter-end' || state.phase === 'match-end';
  view.overlay.classList.toggle('hidden', !show);
  if (!show) return;
  view.overlayCard.innerHTML = '';
  if (state.phase === 'title') {
    view.overlayCard.append(
      el('h2', 'overlay-title', 'INK & OATH'),
      el('p', 'overlay-lede', 'A word duel against The Editor. Out-write the red pen, chapter by chapter.'),
    );
    const rules = el('ul', 'rules');
    const lines = [
      'You and The Editor each hold 9 letter tiles. Play a word from your rack to earn ink; first to 60 ink wins the chapter. Win 2 chapters to win the match.',
      'Every round sets a commission both writers share — meet it for +8 ink.',
      'One letter is cursed each chapter: a word holding it scores nothing and two of your tiles crumble.',
      'STEAL: rebuild every letter of your rival’s last word inside a longer word of your own and you steal half its ink. ART → START, TEA → STEAL.',
      'Echo letters: every word played leaves two of its letters on the rival’s rack (gold-ringed tiles) — the Editor’s own word hands you the tools to rob it.',
      'Use all 9 tiles for a Full Quill: +15 ink. Or swap up to 3 tiles instead of playing.',
      'Controls: type a word or click tiles, then Play word (or Enter). Hint shows your best word.',
    ];
    for (const line of lines) rules.append(el('li', 'rule', line));
    view.overlayCard.append(rules);
    const start = el('button', 'btn btn-play btn-big', 'Begin the duel');
    start.addEventListener('click', () => view.handlers.onStart());
    view.overlayCard.append(start);
  } else if (state.phase === 'chapter-end') {
    const won = state.chapterWinner === 'player';
    view.overlayCard.append(
      el('h2', 'overlay-title', won ? 'Chapter won' : 'Chapter lost'),
      el('p', 'overlay-lede', state.message),
      el('p', 'overlay-score', `You ${state.ink.player} ink · The Editor ${state.ink.editor} ink`),
    );
    const next = el('button', 'btn btn-play btn-big', `Begin chapter ${state.chapter + 1}`);
    next.addEventListener('click', () => view.handlers.onNextChapter());
    view.overlayCard.append(next);
  } else {
    const won = state.winner === 'player';
    view.overlayCard.append(
      el('h2', 'overlay-title', won ? '🏆 The manuscript is yours' : 'The Editor keeps the manuscript'),
      el('p', 'overlay-lede', state.message),
      el('p', 'overlay-score', `Chapters — You ${state.chaptersWon.player} · The Editor ${state.chaptersWon.editor}`),
      el('p', 'overlay-score', `Best word ${state.stats.bestWord.toUpperCase() || '—'} (${state.stats.bestScore}) · Steals ${state.stats.steals} · Words played ${state.stats.playerWords}`),
    );
    const again = el('button', 'btn btn-play btn-big', 'Rematch');
    again.addEventListener('click', () => view.handlers.onStart());
    view.overlayCard.append(again);
  }
  if (ui && ui.flash) view.overlayCard.append(el('p', 'flash', ui.flash));
}

/** Repaint everything from the current state. `ui` carries draft + preview. */
export function updateView(view, state, ui) {
  renderPips(view, state);
  view.editorInk.innerHTML = '';
  view.editorInk.append(inkBar('Editor ink', state.ink.editor, 'editor-fill'));
  view.playerInk.innerHTML = '';
  view.playerInk.append(inkBar('Your ink', state.ink.player, 'player-fill'));
  renderLastWord(view.editorWord, state.lastWord.editor, 'The Editor is sharpening a pencil…');
  renderLastWord(view.playerWord, state.lastWord.player, 'Your last word will appear here.');
  view.commission.innerHTML = '';
  view.commission.append(
    el('span', 'commission-label', 'Commission:'),
    el('strong', 'commission-text', state.commission ? `a word that ${state.commission.label}` : '—'),
    el('span', 'commission-bonus', '+8 ink'),
  );
  view.curse.innerHTML = '';
  view.curse.append(
    el('span', 'curse-label', 'Cursed letter:'),
    el('strong', 'curse-letter', state.cursed ? state.cursed.toUpperCase() : '—'),
    el('span', 'curse-note', 'words holding it score 0'),
  );
  view.message.textContent = ui.message || state.message || '';
  view.message.className = `message${ui.messageKind ? ` message-${ui.messageKind}` : ''}`;
  if (document.activeElement !== view.wordInput) view.wordInput.value = ui.draft || '';
  view.preview.innerHTML = '';
  if (ui.preview) view.preview.append(el('span', 'preview-text', ui.preview));
  const playing = state.phase === 'play' && !ui.busy;
  view.playButton.disabled = !playing;
  view.swapButton.disabled = !playing;
  view.hintButton.disabled = !playing;
  view.clearButton.disabled = !playing;
  view.wordInput.disabled = !playing;
  renderRack(view, state, ui);
  renderHistory(view, state);
  renderOverlay(view, state, ui);
}
