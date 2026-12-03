// Small synthesized sounds for Ink & Oath: a quill scratch for a played
// word, a low thud for the curse, a bright chime for a steal. Everything is
// made with WebAudio at play time; no sound files ship with the game.

let context = null;

function audio() {
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type, gain) {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const at = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** A soft scratch as tiles settle into a word. */
export function playWordSound() {
  tone(620, 0, 0.08, 'triangle', 0.08);
  tone(840, 0.06, 0.1, 'triangle', 0.07);
}

/** The Editor answers: a drier, lower scratch. */
export function playEditorSound() {
  tone(320, 0, 0.09, 'square', 0.04);
  tone(260, 0.07, 0.11, 'square', 0.035);
}

/** A steal lands: two bright notes. */
export function playStealSound() {
  tone(880, 0, 0.12, 'sine', 0.1);
  tone(1318, 0.09, 0.18, 'sine', 0.09);
}

/** The cursed letter bites: one low thud. */
export function playCurseSound() {
  tone(110, 0, 0.25, 'sawtooth', 0.07);
}

/** A chapter or the match is won: a small rising figure. */
export function playWinSound() {
  tone(523, 0, 0.14, 'triangle', 0.09);
  tone(659, 0.12, 0.14, 'triangle', 0.09);
  tone(784, 0.24, 0.22, 'triangle', 0.1);
}
