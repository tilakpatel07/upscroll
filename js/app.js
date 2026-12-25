import { el, icon, toast } from './dom.js';
import { buildSet, dayKey } from './session.js';
import { createStore, localBackend } from './store.js';
import { createMusic } from './audio.js';
import { createVideo, warmUp } from './video.js';
import { openFeed } from './feed.js';
import { art } from './art.js';
import { computeGame, RANKS, WEEK_GOAL, PAY } from './game.js';
import { openTrap } from './play.js';

const screen = document.getElementById('screen'), tabs = document.getElementById('tabs');
const feedRoot = document.getElementById('feed'), scroller = feedRoot.querySelector('.scroller');
const video = createVideo(scroller);
const store = createStore(localBackend());
let feed, music, tab = 'home', rankBefore = 0;
const game = () => computeGame(store.events(), feed.items);

function show(name) {
  tab = name; document.body.classList.remove('watching');
  for (const b of tabs.children) if (b.dataset.tab) b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false');
  screen.replaceChildren(({ home, explore, saved, you })[name]()); screen.scrollTop = 0;
}
function open(set, opts = {}) {
  if (!set.length) return;
  document.body.classList.add('watching'); rankBefore = game().rank;
  openFeed({ library: feed.items, root: feedRoot, video, scroller, set, topics: feed.topics, store, music, onClose: () => { show(tab); celebrate(); }, onAgain: () => { celebrate(() => start(opts.topic)); }, ...opts });
}
const start = (topic = null) => open(buildSet(feed.items, { size: 9, topic, state: store.state() }), { topic });
const firstArt = (i) => Array.isArray(i.art) ? i.art[0] : i.art;
const logo = () => el('h1', { class: 'logo' }, 'upscroll', el('i', {}, '.'));
const circle = (item, label) => el('button', { class: 'circle', on: { click: () => open([item], { single: true }) } }, el('span', {}, art(firstArt(item), item.topic)), el('small', {}, label));

// Rank up and new badges get their own full-screen moment.
function celebrate(then = () => {}) {
  const g = game(), known = store.getPref('badges', []), fresh = g.badges.filter(b => b.won && !known.includes(b.id));
  const queue = []; if (g.rank > rankBefore) queue.push({ top: 'New rank', name: RANKS[g.rank].name, line: RANKS[g.rank].line, art: RANKS[g.rank].art });
  fresh.forEach(b => queue.push({ top: 'New badge', name: b.name, line: b.how, art: b.art }));
  rankBefore = g.rank; if (fresh.length) store.setPref('badges', [...known, ...fresh.map(b => b.id)]);
  const step = () => { const q = queue.shift(); if (!q) return then();
    const box = el('div', { class: 'party', role: 'dialog', 'aria-label': q.top }, el('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => el('i', { style: `left:${(i * 61 + (i % 5) * 7) % 100}%;animation-delay:-${((i * 47) % 26) / 10}s;background:${i % 3 ? '#fff' : 'var(--dot)'}` }))),
      el('p', { class: 'pilltag' }, q.top), el('div', { class: 'medal' }, art(q.art)), el('h2', {}, q.name), el('p', {}, q.line), el('button', { class: 'primary', on: { click: () => { box.remove(); step(); } } }, 'Nice'));
    document.body.append(box); box.querySelector('button').focus(); };
  step();
}
const playTrap = () => { document.body.classList.add('playing'); rankBefore = game().rank; openTrap({ root: screen, traps: feed.traps, store, music, onClose: () => { document.body.classList.remove('playing'); show(tab); celebrate(); } }); };
function rankCard(g) {
  const r = RANKS[g.rank];
  return el('div', { class: 'rank' }, el('div', { class: 'who' }, art(r.art)), el('div', { class: 'herotext' }, el('p', {}, `Rank ${g.rank + 1} of ${RANKS.length}`), el('h2', {}, r.name),
    el('div', { class: 'xp', role: 'img', 'aria-label': `${g.xp} points` }, el('i', { style: `width:${Math.max(3, g.progress * 100)}%` })), el('p', {}, g.next ? `${g.xp} points. ${g.next.at - g.xp} to ${g.next.name}.` : `${g.xp} points. Top rank.`),
    el('button', { class: 'primary', on: { click: () => start() } }, 'Start a set')));
}
const flame = (g) => el('div', { class: 'stats' }, el('div', { class: `stat1${g.streak.today ? ' lit' : ''}` }, el('b', {}, String(g.streak.count)), el('small', {}, g.streak.count === 1 ? 'day streak' : 'days streak')), el('div', { class: 'stat1' }, el('b', {}, String(g.streak.restsLeft)), el('small', {}, 'rest days left')), el('div', { class: 'stat1' }, el('b', {}, String(g.weekXp)), el('small', {}, 'points this week')));
// The weekly race: swim, bike, run along one drawn line.
function race(g) {
  const p = Math.min(1, g.weekXp / WEEK_GOAL), box = el('div', { class: 'race' }), leg = p < .2 ? 'Swim' : p < .7 ? 'Bike' : p < 1 ? 'Run' : 'Finished';
  box.innerHTML = `<svg viewBox="0 0 340 130" aria-hidden="true"><path class="way" d="M12 84c10-12 20-12 30 0s20 12 30 0C100 40 120 26 150 62s48 44 78 8 50-34 100-34"/><path class="gone" d="M12 84c10-12 20-12 30 0s20 12 30 0C100 40 120 26 150 62s48 44 78 8 50-34 100-34"/><circle class="me" r="9"/><text x="12" y="122">Swim</text><text x="140" y="122">Bike</text><text x="282" y="122">Run</text></svg>`;
  requestAnimationFrame(() => { const w = box.querySelector('.gone'), len = w.getTotalLength(), pt = w.getPointAtLength(len * p), me = box.querySelector('.me'); w.style.strokeDasharray = `${len * p} ${len}`; me.setAttribute('cx', pt.x); me.setAttribute('cy', pt.y); });
  return el('section', { class: 'block' }, el('div', { class: 'row' }, el('h3', {}, "This week's race"), el('span', { class: 'pilltag' }, leg)), box, el('p', { class: 'quiet' }, p >= 1 ? 'You crossed the line. New race on Monday.' : `${WEEK_GOAL - g.weekXp} points to the finish. Quizzes and real tasks move you, scrolling doesn't.`));
}
const challenges = (g) => el('section', { class: 'block' }, el('h3', {}, 'Challenges'), g.challenges.map(c => el('div', { class: `chal${c.have >= c.goal ? ' hit' : ''}` }, el('div', { class: 'row' }, el('b', {}, c.text), c.have >= c.goal ? icon('check') : el('span', {}, `${c.have}/${c.goal}`)), el('div', { class: 'segs' }, Array.from({ length: c.goal }, (_, i) => el('i', { class: i < c.have && 'on' }))))));
const trapTile = (g) => el('button', { class: 'trapTile', on: { click: playTrap } }, el('span', {}, el('b', {}, 'True or Trap'), el('small', {}, `Eight claims. Twelve seconds each. ${g.best ? `Best: ${g.best}/8` : 'Can they fool you?'}`)), el('i', {}, '?'));
const badgeWall = (g) => el('section', { class: 'block' }, el('div', { class: 'row' }, el('h3', {}, 'Badges'), el('span', { class: 'pilltag' }, `${g.badges.filter(b => b.won).length}/${g.badges.length}`)), el('div', { class: 'badges' }, g.badges.map(b => el('div', { class: `badge${b.won ? ' won' : ''}` }, el('span', {}, b.won ? art(b.art) : '?'), el('b', {}, b.name), el('small', {}, b.how)))));

const FEELS = { easy: 'Easy', good: 'Good', hard: 'Hard', pain: 'It hurt' };
function todo() {
  const seen = store.state().seen, log = store.events().filter(e => e.type === 'try'), today = dayKey(new Date());
  const doneToday = new Set(log.filter(e => dayKey(new Date(e.at)) === today).map(e => e.itemId));
  const open = feed.items.filter(i => i.tryIt && seen[i.id] && !doneToday.has(i.id)).slice(0, 4);
  return el('section', { class: 'block' }, el('h3', {}, 'Try in real life'), open.length ? open.map(i => { const row = el('div', { class: 'feels' }, Object.entries(FEELS).map(([k, t]) => el('button', { class: 'feel', on: { click: () => { rankBefore = game().rank; store.record('try', i.id, { feel: k }); if (k === 'pain') toast('Good call to stop. See a professional if it stays.'); else toast(`+${PAY.try} points, up to twice a day`); show('you'); celebrate(); } } }, t))); row.hidden = true;
      return el('div', { class: 'task light' }, el('button', { class: 'try', on: { click: () => { row.hidden = !row.hidden; } } }, el('span', {}, el('b', {}, i.tryIt), el('small', {}, i.stopIf)), el('i', {}, icon('check'))), row); }) : el('p', { class: 'quiet' }, 'Finish a set to get things to try.'),
    log.length > 0 && el('div', { class: 'log' }, el('h3', {}, 'Body log'), log.slice(-6).reverse().map(e => { const i = feed.items.find(x => x.id === e.itemId); return i && el('p', {}, el('b', {}, FEELS[e.feel] || 'Done'), i.title); })));
}
function week() {
  const days = store.state().days, today = new Date();
  return el('div', { class: 'week', role: 'img', 'aria-label': 'Sets finished in the last seven days' }, Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - 6 + i); const n = days[dayKey(d)] || 0;
    return el('div', { class: `day${i === 6 ? ' today' : ''}${n ? ' hit' : ''}` }, el('small', {}, d.toLocaleDateString('en', { weekday: 'short' })), el('b', {}, String(d.getDate())), el('i', {}, n ? icon('check') : ''));
  }));
}
function home() {
  const usable = feed.items.filter(i => !store.state().flagged.includes(i.id));
  const g = game();
  return el('div', { class: 'page' }, el('div', { class: 'row' }, logo(), el('span', { class: 'pilltag' }, `${g.xp} pts`)),
    el('div', { class: 'circles' }, usable.filter(i => i.type === 'story').map(i => circle(i, i.short || i.title)), usable.filter(i => i.topic === 'books').map(i => circle(i, 'Book idea')), usable.filter(i => i.topic === 'mindset' && i.type === 'card').map(i => circle(i, 'Mindset'))),
    rankCard(g), flame(g), trapTile(g), race(g), challenges(g), el('h3', {}, 'Pick a focus'), bento(4));
}
function bento(limit = 99) {
  const have = Object.entries(feed.topics).filter(([k]) => k !== 'stories' && feed.items.some(i => i.topic === k)).slice(0, limit);
  return el('div', { class: 'bento' }, have.map(([k, name], n) => {
    const first = feed.items.find(i => i.topic === k && i.type === 'card');
    return el('button', { class: `tile ${['ink', 'mist', 'mist', 'line'][n % 4]}`, on: { click: () => start(k) } }, art(k === 'injury' ? 'kettle' : first ? firstArt(first) : '', k), el('b', {}, name), el('small', {}, ((n) => `${n} post${n === 1 ? '' : 's'}`)(feed.items.filter(i => i.topic === k).length)));
  }));
}
const explore = () => el('div', { class: 'page' }, el('h1', {}, 'Explore'), el('p', { class: 'quiet' }, 'Each focus is a set of its own.'), bento());
function saved() {
  const items = store.state().saved.map(id => feed.items.find(i => i.id === id)).filter(Boolean).reverse();
  return el('div', { class: 'page' }, el('h1', {}, 'Saved'), items.length
    ? el('div', { class: 'bento' }, items.map(i => el('button', { class: 'tile line', on: { click: () => open([i], { single: true }) } }, art(firstArt(i), i.topic), el('b', {}, i.title), el('small', {}, { video: 'Video', story: 'Story', card: 'Card' }[i.type]))))
    : el('div', { class: 'empty' }, art('push'), el('p', {}, 'Tap Save on anything worth replaying, like a story for your gym sets.')));
}
function you() {
  const s = store.state(), seen = (k) => feed.items.filter(i => i.topic === k), rows = Object.entries(feed.topics).filter(([k]) => seen(k).length);
  return el('div', { class: 'page' }, el('h1', {}, 'You'), flame(game()), week(), todo(), badgeWall(game()),
    el('div', { class: 'figures' }, [[s.sets, 'sets done'], [Object.keys(s.seen).length, 'posts seen'], [game().tries, 'things tried']].map(([n, t]) => el('div', {}, el('b', {}, String(n)), el('small', {}, t)))),
    el('h3', {}, 'What you have covered'), rows.map(([k, name]) => { const all = seen(k), n = all.filter(i => s.seen[i.id]).length; return el('div', { class: 'cover' }, el('span', {}, name), el('div', { class: 'segs', role: 'img', 'aria-label': `${n} of ${all.length}` }, all.map((_, i) => el('i', { class: i < n && 'on' })))); }),
    el('h3', {}, 'Music'), feed.tracks.map(t => el('p', { class: 'credit' }, el('b', {}, t.title), ' by ', t.link ? el('a', { href: t.link, target: '_blank', rel: 'noopener' }, t.artist) : t.artist, t.licence && [', ', el('a', { href: t.licenceUrl, target: '_blank', rel: 'noopener' }, t.licence)])), el('p', { class: 'quiet' }, 'Music by free-stock-music.com'));
}

tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) show(b.dataset.tab); else if (feed) start(); });

async function boot() {
  try {
    const [res] = await Promise.all([fetch('content/feed.json', { cache: 'no-cache' }), store.load()]);
    if (!res.ok) throw new Error(String(res.status));
    feed = await res.json(); music = createMusic(feed.tracks); music.setEnabled(store.getPref('music', true));
    navigator.storage?.persist?.().catch(() => {});
    show('home'); warmUp();
  } catch {
    screen.replaceChildren(el('div', { class: 'page' }, logo(), el('p', { class: 'quiet' }, "Couldn't load your feed. Check your connection."), el('button', { class: 'primary', on: { click: boot } }, 'Try again')));
  }
}
boot();
