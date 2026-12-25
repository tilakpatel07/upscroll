import { el, icon } from './dom.js';
import { buildSet, dayKey } from './session.js';
import { createStore, localBackend } from './store.js';
import { createMusic } from './audio.js';
import { createVideo, warmUp } from './video.js';
import { openFeed } from './feed.js';
import { art } from './art.js';

const screen = document.getElementById('screen'), tabs = document.getElementById('tabs');
const feedRoot = document.getElementById('feed'), scroller = feedRoot.querySelector('.scroller');
const video = createVideo(scroller);
const store = createStore(localBackend());
let feed, music, tab = 'home';

function show(name) {
  tab = name; document.body.classList.remove('watching');
  for (const b of tabs.children) if (b.dataset.tab) b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false');
  screen.replaceChildren(({ home, explore, saved, you })[name]()); screen.scrollTop = 0;
}
function open(set, opts = {}) {
  if (!set.length) return;
  document.body.classList.add('watching');
  openFeed({ root: feedRoot, video, scroller, set, topics: feed.topics, store, music, onClose: () => show(tab), onAgain: () => start(opts.topic), ...opts });
}
const start = (topic = null) => open(buildSet(feed.items, { size: 9, topic, state: store.state() }), { topic });
const firstArt = (i) => Array.isArray(i.art) ? i.art[0] : i.art;
const logo = () => el('h1', { class: 'logo' }, 'upscroll', el('i', {}, '.'));
const circle = (item, label) => el('button', { class: 'circle', on: { click: () => open([item], { single: true }) } }, el('span', {}, art(firstArt(item), item.topic)), el('small', {}, label));

function week() {
  const days = store.state().days, today = new Date();
  return el('div', { class: 'week', role: 'img', 'aria-label': 'Sets finished in the last seven days' }, Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(today.getDate() - 6 + i); const n = days[dayKey(d)] || 0;
    return el('div', { class: `day${i === 6 ? ' today' : ''}${n ? ' hit' : ''}` }, el('small', {}, d.toLocaleDateString('en', { weekday: 'short' })), el('b', {}, String(d.getDate())), el('i', {}, n ? icon('check') : ''));
  }));
}
function home() {
  const usable = feed.items.filter(i => !store.state().flagged.includes(i.id));
  return el('div', { class: 'page' }, el('div', { class: 'row' }, logo(), el('span', { class: 'pilltag' }, `${store.state().sets} set${store.state().sets === 1 ? '' : 's'} done`)),
    el('div', { class: 'circles' }, usable.filter(i => i.type === 'story').map(i => circle(i, i.short || i.title)), usable.filter(i => i.topic === 'books').map(i => circle(i, 'Book idea')), usable.filter(i => i.topic === 'mindset' && i.type === 'card').map(i => circle(i, 'Mindset'))),
    el('div', { class: 'hero' }, art('hero'), el('div', { class: 'herotext' }, el('h2', {}, 'Scroll like', el('br'), 'an athlete.'),
      el('p', {}, 'Ten minutes. Lessons, coaches, one true story.'),
      el('button', { class: 'primary', on: { click: () => start() } }, 'Start a set'))),
    week(),
    el('h3', {}, 'Pick a focus'), bento(4));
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
  return el('div', { class: 'page' }, el('h1', {}, 'You'), week(),
    el('div', { class: 'figures' }, [[s.sets, 'sets done'], [Object.keys(s.seen).length, 'posts seen'], [s.done.length, 'things tried']].map(([n, t]) => el('div', {}, el('b', {}, String(n)), el('small', {}, t)))),
    el('h3', {}, 'What you have covered'), rows.map(([k, name]) => { const all = seen(k), n = all.filter(i => s.seen[i.id]).length; return el('div', { class: 'cover' }, el('span', {}, name), el('div', { class: 'segs', role: 'img', 'aria-label': `${n} of ${all.length}` }, all.map((_, i) => el('i', { class: i < n && 'on' })))); }),
    el('h3', {}, 'Music'), feed.tracks.map(t => el('p', { class: 'credit' }, el('b', {}, t.title), ' by ', t.link ? el('a', { href: t.link, target: '_blank', rel: 'noopener' }, t.artist) : t.artist, t.licence && [', ', el('a', { href: t.licenceUrl, target: '_blank', rel: 'noopener' }, t.licence)])), el('p', { class: 'quiet' }, 'Music by free-stock-music.com'));
}

tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.tab) show(b.dataset.tab); else if (feed) start(); });

async function boot() {
  try {
    const [res] = await Promise.all([fetch('content/feed.json', { cache: 'no-cache' }), store.load()]);
    if (!res.ok) throw new Error(String(res.status));
    feed = await res.json(); music = createMusic(feed.tracks);
    navigator.storage?.persist?.().catch(() => {});
    show('home'); warmUp();
  } catch {
    screen.replaceChildren(el('div', { class: 'page' }, logo(), el('p', { class: 'quiet' }, "Couldn't load your feed. Check your connection."), el('button', { class: 'primary', on: { click: boot } }, 'Try again')));
  }
}
boot();
