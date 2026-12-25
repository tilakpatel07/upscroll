// One audio element, first played by a tap, then reused so iPhone keeps allowing it.
export function createMusic(tracks) {
  const a = new Audio(); a.loop = true; a.preload = 'auto';
  let current = null, enabled = true, wanted = false;
  const start = () => { if (enabled && wanted && current) a.play().catch(() => { /* waits for the next tap */ }); };
  return {
    play(kind) {
      const t = tracks.find(x => x.for === kind) || tracks[0];
      if (!t) return;
      wanted = true;
      if (current !== t) { current = t; a.src = t.file; }
      a.volume = 0.7; start();
    },
    pause() { wanted = false; a.pause(); },
    hold() { a.pause(); },
    resume: start,
    setEnabled(v) { enabled = v; if (v) start(); else a.pause(); },
    title: () => current?.title || '',
    playing: () => !a.paused,
  };
}
