// True or Trap: eight statements, a shrinking bar, and a streak that builds.
import { el, icon } from './dom.js';
import { pickTraps } from './game.js';

export function openTrap({ root, traps, store, music, onClose }) {
  const round = pickTraps(traps); let n = 0, right = 0, combo = 0, topCombo = 0, timer = null, over = false;
  const TIME = 12000, bar = el('i'), score = el('b', {}, '0'), combos = el('span', { class: 'combo' }), stage = el('div', { class: 'stage' });
  const quit = () => { if (over) return; over = true; clearTimeout(timer); removeEventListener('keydown', key); music.pause(); onClose(); };
  root.replaceChildren(el('div', { class: 'trap' }, el('header', {}, el('button', { class: 'pill', 'aria-label': 'Close', on: { click: quit } }, icon('close')), el('div', { class: 'timer' }, bar), el('span', { class: 'tally' }, score, `/${round.length}`)), combos, stage));
  music.play('card'); let answer = () => {};
  const key = (e) => { if (e.key === 'ArrowLeft') answer(false); if (e.key === 'ArrowRight') answer(true); if (e.key === 'Escape') quit(); };
  addEventListener('keydown', key);

  function ask() {
    if (n >= round.length) return finish();
    const t = round[n]; let done = false, x0 = null, dx = 0;
    const card = el('div', { class: 'fact' }, el('small', {}, `${n + 1} of ${round.length}`), el('p', {}, t.text));
    const yes = el('button', { class: 'verdict yes' }, 'True'), no = el('button', { class: 'verdict no' }, 'Trap');
    answer = (say) => {
      if (done) return; done = true; clearTimeout(timer); const w = getComputedStyle(bar).width; bar.style.transition = 'none'; bar.style.width = w;
      const ok = say === t.true; store.record('trap', t.id, { ok });
      combo = ok ? combo + 1 : 0; topCombo = Math.max(topCombo, combo); if (ok) { right++; score.textContent = String(right); }
      combos.textContent = combo >= 3 ? `${combo} in a row` : '';
      card.style.transform = ''; card.classList.add(ok ? 'hit' : 'miss');
      card.append(el('div', { class: 'verdictline' }, icon(ok ? 'check' : 'close'), el('b', {}, say === null ? `Time. It is ${t.true ? 'true' : 'a trap'}.` : ok ? 'Right' : `No, it is ${t.true ? 'true' : 'a trap'}.`)), el('p', { class: 'why' }, t.why));
      yes.remove(); no.remove(); const go = el('button', { class: 'primary' }, n + 1 < round.length ? 'Next' : 'See score'); go.addEventListener('click', () => { n++; ask(); }); stage.append(go); go.focus({ preventScroll: true });
    };
    yes.addEventListener('click', () => answer(true)); no.addEventListener('click', () => answer(false));
    card.addEventListener('pointerdown', (e) => { if (!done) { x0 = e.clientX; card.setPointerCapture(e.pointerId); } });
    card.addEventListener('pointermove', (e) => { if (x0 === null || done) return; dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`; });
    const drop = () => { if (x0 === null) return; x0 = null; if (Math.abs(dx) > 80) answer(dx > 0); else card.style.transform = ''; dx = 0; };
    card.addEventListener('pointerup', drop); card.addEventListener('pointercancel', drop);
    stage.replaceChildren(card, el('div', { class: 'choices' }, no, yes));
    bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth; bar.style.transition = `width ${TIME}ms linear`; bar.style.width = '0';
    timer = setTimeout(() => answer(null), TIME);
  }
  function finish() {
    store.record('trap-score', null, { score: right });
    bar.style.width = '0'; combos.textContent = '';
    stage.replaceChildren(el('div', { class: 'fact final' }, el('small', {}, 'Your score'), el('p', { class: 'huge' }, `${right}/${round.length}`), el('p', {}, right === round.length ? 'Nothing gets past you.' : right >= 6 ? 'Hard to fool.' : 'The traps got you. Go again.'), topCombo >= 3 && el('small', {}, `Best run: ${topCombo} in a row`)),
      el('button', { class: 'primary', on: { click: () => { over = true; removeEventListener('keydown', key); openTrap({ root, traps, store, music, onClose }); } } }, 'Play again'), el('button', { class: 'ghost', on: { click: quit } }, 'Done'));
  }
  ask();
}
