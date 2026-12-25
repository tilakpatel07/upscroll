// One YouTube player, moved between slides and never rebuilt, so that sound
// allowed by one tap can carry over to the next video.
// YouTube's rules: nothing may sit on top of the player.
let api;
const loadApi = () => (api ??= new Promise((ok, fail) => {
  window.onYouTubeIframeAPIReady = () => ok(window.YT);
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api';
  s.onerror = () => { api = null; fail(new Error('offline')); };
  document.head.append(s);
}));

export function createVideo(scroller, { onEnded, onBlocked, onError, onPlaying }) {
  const holder = document.createElement('div'); holder.className = 'player'; holder.hidden = true;
  const mount = document.createElement('div'); holder.append(mount); scroller.append(holder);
  let player = null, ready = null, currentId = null, gone = false;

  const ensure = (id) => (ready ??= loadApi().then(YT => new Promise(ok => {
    if (gone) return;
    player = new YT.Player(mount, {
      width: '100%', height: '100%', videoId: id,
      playerVars: { playsinline: 1, rel: 0, autoplay: 1, origin: location.origin },
      events: {
        onReady: () => ok(true),
        onStateChange: (e) => { if (!currentId) return; if (e.data === 0) onEnded(); if (e.data === 1) onPlaying(); },
        onAutoplayBlocked: () => { if (currentId) onBlocked(); },
        onError: () => { if (currentId) onError(); },
      },
    });
  })).catch(e => { ready = null; throw e; }));

  return {
    async show(id, slot) {
      const first = !ready; currentId = id;
      const top = slot.closest('.slide').offsetTop + slot.offsetTop;
      holder.style.cssText = `top:${top}px;left:${slot.offsetLeft}px;width:${slot.offsetWidth}px;height:${slot.offsetHeight}px`;
      holder.hidden = false;
      try {
        await ensure(id);
        if (currentId !== id || gone) return;
        if (!first || player.getVideoData?.()?.video_id !== id) player.loadVideoById(id);
        else player.playVideo();
      } catch { if (currentId === id) onError(); }
    },
    place(slot) {
      const top = slot.closest('.slide').offsetTop + slot.offsetTop;
      Object.assign(holder.style, { top: `${top}px`, left: `${slot.offsetLeft}px`, width: `${slot.offsetWidth}px`, height: `${slot.offsetHeight}px` });
    },
    stop() { currentId = null; holder.hidden = true; player?.pauseVideo?.(); },
    pause() { player?.pauseVideo?.(); },
    destroy() { gone = true; currentId = null; player?.destroy?.(); holder.remove(); },
  };
}
