// One YouTube player for the whole visit, moved between slides and never rebuilt.
// iPhone only lets a video start by itself if it is silent, so the first one
// starts muted. After one tap for sound, that permission stays with the player.
// YouTube's rules: nothing may sit on top of the player.
let api;
const loadApi = () => (api ??= new Promise((ok, fail) => {
  if (window.YT?.Player) return ok(window.YT);
  const giveUp = (e) => { api = null; fail(e); };
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => giveUp(new Error('offline')); document.head.append(s);
  setTimeout(() => giveUp(new Error('slow')), 20000);
}));
export const warmUp = () => loadApi().catch(() => {});

export function createVideo(scroller) {
  const holder = document.createElement('div'); holder.className = 'player'; holder.hidden = true;
  const mount = document.createElement('div'); holder.append(mount); scroller.append(holder);
  const none = { onEnded() {}, onMuted() {}, onNeedsTap() {}, onSlow() {}, onError() {}, onPlaying() {} };
  let on = none, player = null, ready = null, currentId = null, playing = false, retried = false, watch = [];

  const clear = () => { watch.forEach(clearTimeout); watch = []; };
  const report = () => { if (playing) { if (player.isMuted()) on.onMuted(); else on.onPlaying(); } };
  // Sound was refused: go back to a silent start instead of a still picture.
  function goSilent() { if (!currentId || playing || retried || player.isMuted()) return; retried = true; player.mute(); player.loadVideoById(currentId); }
  function guard() {
    clear(); playing = false; retried = false;
    const slow = () => player.getPlayerState() === 3; // still loading, so leave it alone
    let waits = 0;
    const check = () => { if (!currentId || playing) return; if (!slow()) return on.onNeedsTap(); if (++waits > 3) on.onSlow(); else watch.push(setTimeout(check, 2000)); };
    watch.push(setTimeout(() => { if (!slow()) goSilent(); }, 3000), setTimeout(check, 6000));
  }
  const ensure = (id) => (ready ??= loadApi().then(YT => new Promise((ok, fail) => {
    const late = setTimeout(() => fail(new Error('player did not start')), 20000);
    player = new YT.Player(mount, {
      width: '100%', height: '100%', videoId: id,
      playerVars: { playsinline: 1, rel: 0, autoplay: 1, mute: 1, origin: location.origin },
      events: {
        onReady: () => { clearTimeout(late); ok(true); },
        onStateChange: (e) => {
          if (!currentId) { if (e.data === 1) player.pauseVideo(); return; }
          if (e.data === 0 && playing) { playing = false; on.onEnded(); }
          if (e.data === 1) { playing = true; report(); }
        },
        onVolumeChange: report,
        onAutoplayBlocked: goSilent,
        onError: () => { if (currentId) { clear(); on.onError(); } },
      },
    });
  })).catch(e => { ready = null; throw e; }));
  const place = (slot) => Object.assign(holder.style, { top: `${slot.closest('.slide').offsetTop + slot.offsetTop}px`, left: `${slot.offsetLeft}px`, width: `${slot.offsetWidth}px`, height: `${slot.offsetHeight}px` });
  // YouTube doesn't always announce a tap on its own sound button, so look.
  setInterval(() => { if (currentId && playing && !document.hidden) report(); }, 700);

  return {
    listen(handlers) { on = { ...none, ...handlers }; },
    async show(id, slot) {
      const first = !ready; currentId = id; place(slot); holder.hidden = false;
      try {
        await ensure(id);
        if (currentId !== id) return;
        guard();
        if (first) player.playVideo(); else player.loadVideoById(id);
      } catch { if (currentId === id) on.onError(); }
    },
    place,
    unmute() { player?.unMute?.(); player?.playVideo?.(); },
    stop() { currentId = null; playing = false; clear(); holder.hidden = true; player?.pauseVideo?.(); },
    pause() { player?.pauseVideo?.(); },
    resume() { if (currentId) player?.playVideo?.(); },
  };
}
