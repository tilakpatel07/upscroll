import { el, icon, toast } from './dom.js';
import { readTimeMs, pickTries } from './session.js';
import { computeGame, pickQuiz, PAY } from './game.js';
import { art } from './art.js';

const SLOW = 'Slow to load. Open in YouTube';

export function openFeed({ root, video, scroller, set, library, topics, store, music, single = false, onAgain, onClose }) {
  let active = -1, timer = null, started = 0, left = 0, held = false, closed = false;
  let auto = store.getPref('auto', false), sound = store.getPref('music', true);
  music.setEnabled(sound);

  const has = (kind, id) => store.state()[kind].includes(id);
  const toggle = (kind, verb, item, msg) => {
    const btn = el('button', { class: 'act', 'aria-label': verb, 'aria-pressed': String(has(kind, item.id)) }, icon(verb), el('span', {}, verb[0].toUpperCase() + verb.slice(1)));
    btn.addEventListener('click', () => {
      const on = !has(kind, item.id);
      store.record(on ? verb : `un${verb}`, item.id);
      btn.setAttribute('aria-pressed', String(on));
      if (on) toast(msg);
    });
    return btn;
  };
  const actions = (item) => {
    const like = toggle('liked', 'like', item, 'More like this');
    const flag = el('button', { class: 'act', 'aria-label': "Something's wrong with this" }, icon('flag'), el('span', {}, 'Wrong?'));
    flag.addEventListener('click', () => { store.record('flag', item.id); toast("Hidden. It won't show again."); flag.disabled = true; next(); });
    const row = el('div', { class: 'acts' }, like, toggle('saved', 'save', item, 'Saved'), toggle('less', 'less', item, 'Less of this topic'), flag);
    row.like = like; return row;
  };
  const link = (s) => el('a', { class: 'source', href: s.url, target: '_blank', rel: 'noopener' }, `Source: ${s.name}`);

  const chip = () => el('button', { class: 'track', 'aria-label': 'Change the track', on: { click: () => { music.skip(); if (!sound) musicBtn.click(); } } }, icon('music'), el('span', {}, ''));
  let looks = 0;
  function cardSlide(item) {
    const acts = actions(item), look = ['paper', 'ink', 'mist'][looks++ % 3];
    const bars = item.bars && el('div', { class: 'bars' }, el('p', { class: 'barslabel' }, item.barsLabel || ''),
      item.bars.map(b => el('div', { class: 'bar' }, el('span', {}, b.label), el('em', {}, b.text), el('div', { class: 'rail' }, el('i', { style: `width:${b.value}%` })))));
    const s = el('section', { class: `slide card ${look}${item.topic === 'books' ? ' serif' : ''}` },
      el('div', { class: 'panel' }, art(item.art, item.topic), el('span', { class: 'topic' }, topics[item.topic])),
      el('div', { class: 'content' }, el('h2', {}, item.title),
        item.stat && el('p', { class: 'stat' }, el('b', {}, item.stat), el('small', {}, item.statLabel)), bars,
        el('p', { class: 'body' }, item.body), link(item.source)),
      el('div', { class: 'foot' }, chip(), acts));
    let last = 0;
    s.addEventListener('click', (e) => {
      if (e.target.closest('a,button')) return;
      const now = Date.now();
      if (now - last < 350) { if (!has('liked', item.id)) acts.like.click(); const h = el('div', { class: 'burst' }, icon('like')); s.append(h); setTimeout(() => h.remove(), 800); last = 0; } else last = now;
    });
    return s;
  }
  function videoSlide(item) {
    const soundBtn = el('button', { class: 'hint idle' });
    soundBtn.addEventListener('click', () => {
      if (soundBtn.dataset.msg === SLOW) { window.open(`https://www.youtube.com/shorts/${item.videoId}`, '_blank', 'noopener'); return; }
      video.unmute(); setTimeout(() => { if (steps[active]?.node.contains(soundBtn) && !soundBtn.classList.contains('idle') && !soundBtn.dataset.tried) { soundBtn.dataset.tried = '1'; soundBtn.textContent = 'Tap the video itself for sound'; } }, 900); });
    return el('section', { class: 'slide video' },
      el('div', { class: 'slot' }, el('span', {}, 'Loading video')),
      el('div', { class: 'under' }, soundBtn, el('h2', {}, item.videoTitle || item.title),
        el('p', { class: 'by' }, item.source.name, ' · ', topics[item.topic]), actions(item)));
  }
  function storyPages(item) {
    const first = item.pages.map((words, i) => {
      const lastPage = i === item.pages.length - 1;
      return el('section', { class: `slide card story serif ${i % 2 ? 'ink' : 'paper'}` },
        el('div', { class: 'panel' }, art(Array.isArray(item.art) ? item.art[i] : item.art, item.topic), el('span', { class: 'topic' }, `True story ${i + 1}/${item.pages.length}`)),
        el('div', { class: 'content' }, i === 0 && el('h2', {}, item.title), el('p', { class: 'big' }, words),
          lastPage && el('div', { class: 'links' }, link(item.source), item.source2 && link(item.source2))),
        el('div', { class: 'foot' }, chip(), lastPage ? actions(item) : null));
    });
    return item.videoId ? [...first, videoSlide({ ...item, source: { name: 'IRONMAN Triathlon', url: item.source.url } })] : first;
  }
  const before = computeGame(store.events(), library).xp;
  const quiz = single ? [] : pickQuiz(set, library, store.events());
  let correct = 0, answered = 0;
  function quizSlide(item, n) {
    const { q, options, answer, why } = item.quiz, order = options.map((_, i) => i).sort(() => Math.random() - .5);
    const note = el('p', { class: 'why', 'aria-live': 'polite' });
    const buttons = order.map(i => {
      const b = el('button', { class: 'option' }, el('span', {}, options[i]), el('i', {}));
      b.addEventListener('click', () => {
        const ok = i === answer; answered++; if (ok) correct++;
        store.record('quiz', item.id, { ok });
        buttons.forEach((x, k) => { x.disabled = true; if (order[k] === answer) { x.classList.add('right'); x.lastChild.append(icon('check')); } else if (x === b) { x.classList.add('wrong'); x.lastChild.append(icon('close')); } });
        note.textContent = why; if (!ok) toast('This one will come back later.');
        if (answered === quiz.length && correct === quiz.length && quiz.length >= 2) store.record('perfect');
        if (auto) setTimeout(() => { if (steps[active]?.item === item) next(); }, 3500);
      });
      return b;
    });
    return el('section', { class: 'slide card paper quiz' }, el('div', { class: 'panel' }, art(item.art, item.topic), el('span', { class: 'topic' }, `Quiz ${n + 1}/${quiz.length}`)),
      el('div', { class: 'content' }, el('h2', {}, q), buttons, note));
  }
  const FEEL = [['easy', 'Easy'], ['good', 'Good'], ['hard', 'Hard'], ['pain', 'It hurt']];
  function endSlide() {
    const s = el('section', { class: 'slide card ink end' }), body = el('div', { class: 'content' }); s.append(body);
    s.fill = () => {
      const now = computeGame(store.events(), library), won = now.xp - before;
      const total = el('b', {}, String(won)), refresh = () => { total.textContent = String(computeGame(store.events(), library).xp - before); };
      const tries = pickTries(set).map(t => {
        const box = el('div', { class: 'task' }), logged = el('p', { class: 'why' });
        const row = el('div', { class: 'feels' }, FEEL.map(([k, label]) => { const b = el('button', { class: 'feel' }, label); b.addEventListener('click', () => {
          store.record('try', t.id, { feel: k }); refresh(); row.remove(); box.classList.add('did');
          logged.textContent = k === 'pain' ? 'Good call to stop. Full points. Rest it, and see a professional if it stays.' : 'Logged. Your body log just got smarter.'; }); return b; }));
        row.hidden = true;
        const did = el('button', { class: 'try' }, el('span', {}, el('b', {}, t.tryIt), el('small', {}, t.stopIf)), el('i', {}, icon('check')));
        did.addEventListener('click', () => { if (!box.classList.contains('did')) row.hidden = !row.hidden; });
        box.append(did, row, logged); return box;
      });
      body.replaceChildren(...[el('p', { class: 'haul' }, '+', total, el('small', {}, 'points')), el('h2', {}, single ? 'Carry that into today.' : 'Set done.'),
        quiz.length > 0 && el('p', { class: 'endlead' }, `${correct} of ${quiz.length} right. Doing one of these is worth ${PAY.try} more.`),
        tries.length > 0 && el('p', { class: 'endlead' }, 'Tap one when you have done it, now or later on the You page.'), ...tries,
        el('button', { class: 'primary', on: { click: () => close(onClose) } }, 'Done for now'), !single && el('button', { class: 'ghost', on: { click: () => close(onAgain) } }, 'Start another set')].filter(Boolean));
    };
    return s;
  }

  // Each step is one screen: what it is, and how long auto scroll waits on it.
  const steps = [];
  for (const item of set) {
    if (item.type === 'video') steps.push({ item, kind: 'video', node: videoSlide(item) });
    else if (item.type === 'story') storyPages(item).forEach((node, i) => steps.push(node.classList.contains('video')
      ? { item, kind: 'video', node } : { item, kind: 'story', node, ms: readTimeMs({ body: item.pages[i] }), repeat: i > 0 }));
    else steps.push({ item, kind: 'card', node: cardSlide(item), ms: readTimeMs(item) });
  }
  quiz.forEach((item, n) => steps.push({ item, kind: 'quiz', node: quizSlide(item, n), repeat: true }));
  steps.push({ kind: 'end', node: endSlide() });

  const autoBtn = el('button', { class: 'pill', 'aria-pressed': String(auto) }, icon('auto'), 'Auto');
  const musicBtn = el('button', { class: 'pill', 'aria-pressed': String(sound) }, icon('music'), 'Music');
  const marks = el('div', { class: 'marks' }); const count = el('span', { class: 'count' });
  const top = el('header', { class: 'feedtop' }, el('button', { class: 'pill', 'aria-label': 'Close', on: { click: () => close(onClose) } }, icon('close')), count, musicBtn, autoBtn, marks);
  marks.append(...steps.slice(0, -1).map(() => el('span', {}, el('i'))));
  let bar = marks.querySelector('i');
  root.querySelector('.feedtop')?.remove(); scroller.querySelectorAll('.slide').forEach(n => n.remove());
  root.prepend(top); scroller.append(...steps.map(s => s.node)); scroller.scrollTop = 0;
  const off = new AbortController(), life = { signal: off.signal };

  video.listen({
    onEnded: () => { if (auto) next(); },
    onPlaying: () => hint(''),
    onMuted: () => hint('Tap for sound'),
    onSlow: () => hint(SLOW),
    onNeedsTap: () => hint('Tap the video to play it'),
    onError: () => { hint("This video can't play right now. Swipe on."); if (auto) setTimeout(next, 2500); },
  });
  function hint(msg) { const h = steps[active]?.node.querySelector('.hint'); if (h && h.dataset.msg !== msg) { h.dataset.msg = msg; h.textContent = (h.dataset.tried && msg === 'Tap for sound') ? 'Tap the video itself for sound' : msg; h.classList.toggle('idle', !msg); } }
  music.onChange((t) => root.querySelectorAll('.track span').forEach(n => { n.textContent = `${t.title} · ${t.artist}`; }));
  function go(i) { const s = steps[i]; if (s) scroller.scrollTo({ top: s.node.offsetTop, behavior: 'smooth' }); }
  function next() { if (!closed && active < steps.length - 1) go(active + 1); }

  function stopTimer() { clearTimeout(timer); timer = null; bar.style.transition = 'none'; }
  function runTimer(ms) {
    stopTimer(); left = ms; started = Date.now();
    const total = steps[active].ms;
    bar.style.width = `${100 * (1 - ms / total)}%`; void bar.offsetWidth;
    bar.style.transition = `width ${ms}ms linear`; bar.style.width = '100%';
    timer = setTimeout(next, ms);
  }
  function hold() { if (!timer) return; held = true; left -= Date.now() - started; const w = getComputedStyle(bar).width; stopTimer(); bar.style.width = w; }
  function release() { if (!held) return; held = false; if (auto && steps[active]?.ms) runTimer(Math.max(600, left)); }

  function activate(i) {
    if (i === active || closed) return;
    active = i; held = false; const s = steps[i];
    stopTimer();
    [...marks.children].forEach((m, k) => { m.firstChild.style.transition = 'none'; m.firstChild.style.width = k < i ? '100%' : '0'; });
    bar = marks.children[Math.min(i, marks.children.length - 1)].firstChild;
    top.className = `feedtop ${s.kind === 'video' ? 'ink' : ['ink', 'mist'].find(c => s.node.classList.contains(c)) || 'paper'}`;
    count.textContent = s.kind === 'end' ? '' : `${i + 1}/${steps.length - 1}`;
    if (s.kind !== 'end' && !(auto && s.ms)) bar.style.width = '100%';
    if (s.item && !s.repeat) store.record('seen', s.item.id);
    if (s.kind === 'end') { if (!single && !s.counted) { s.counted = true; store.record('set-done'); } s.node.fill(); }
    if (s.kind === 'video') { music.pause(); hint(''); video.show(s.item.videoId, s.node.querySelector('.slot')); }
    else { video.stop(); music.play(s.kind === 'story' ? 'story' : 'card', s.kind === 'card' || s.kind === 'quiz'); if (auto && s.ms) runTimer(s.ms); }
  }

  const nearest = () => { const h = scroller.clientHeight; if (h) activate(Math.max(0, Math.min(steps.length - 1, Math.round(scroller.scrollTop / h)))); };
  let settle;
  scroller.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(nearest, 90); }, { passive: true, ...life });
  scroller.addEventListener('pointerdown', hold, life); for (const e of ['pointerup', 'pointercancel']) scroller.addEventListener(e, release, life);
  autoBtn.addEventListener('click', () => {
    auto = !auto; store.setPref('auto', auto); autoBtn.setAttribute('aria-pressed', String(auto)); toast(auto ? 'Auto scroll on' : 'Auto scroll off');
    if (auto && steps[active].ms) runTimer(steps[active].ms); else { stopTimer(); bar.style.width = '100%'; }
  });
  musicBtn.addEventListener('click', () => { sound = !sound; store.setPref('music', sound); music.setEnabled(sound); musicBtn.setAttribute('aria-pressed', String(sound)); toast(sound ? 'Music on' : 'Music off. Play your own.'); });
  const onVisible = () => { if (document.hidden) { music.hold(); video.pause(); hold(); } else if (steps[active]?.kind === 'video') video.resume(); else { music.resume(); release(); } };
  const onResize = () => { const s = steps[active]; if (!s) return; scroller.scrollTop = s.node.offsetTop; if (s.kind === 'video') video.place(s.node.querySelector('.slot')); };
  const onKey = (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); next(); } if (e.key === 'ArrowUp') { e.preventDefault(); go(active - 1); } if (e.key === 'Escape') close(onClose); };
  document.addEventListener('visibilitychange', onVisible, life); addEventListener('resize', onResize, life); addEventListener('keydown', onKey, life);

  function close(then) {
    if (closed) return; closed = true; stopTimer(); clearTimeout(settle); music.pause(); video.listen({}); video.stop(); off.abort();
    then();
  }
  activate(0);
}
