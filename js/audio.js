// One audio element, first played by a tap, then reused so iPhone keeps allowing it.
import { createShuffle } from './session.js';
export function createMusic(tracks) {
  const a = new Audio(); a.loop = true; a.preload = 'auto';
  const pick = { card: createShuffle(tracks.filter(t => t.for === 'card')), story: createShuffle(tracks.filter(t => t.for === 'story')) };
  let current = null, enabled = true, wanted = false, changed = () => {};
  const start = () => { if (enabled && wanted && current) a.play().catch(() => { /* waits for the next tap */ }); };
  const load = (t) => { if (!t) return; if (t !== current) { current = t; a.src = t.file; } changed(t); };
  return {
    onChange(f) { changed = f; },
    // fresh: a new post gets a new track. Otherwise the same mood keeps playing.
    play(mood, fresh = true) { wanted = true; if (fresh || current?.for !== mood) load((pick[mood] || pick.card)()); a.volume = .8; start(); },
    skip() { load(pick.card()); wanted = true; start(); },
    pause() { wanted = false; a.pause(); },
    hold() { a.pause(); },
    resume: start,
    setEnabled(v) { enabled = v; if (v) start(); else a.pause(); },
    current: () => current,
  };
}
