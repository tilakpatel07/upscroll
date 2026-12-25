import { el } from './dom.js';
import { buildSet } from './session.js';
import { createStore, localBackend } from './store.js';
import { createMusic } from './audio.js';
import { openFeed } from './feed.js';

const screen = document.getElementById('screen'), tabs = document.getElementById('tabs');
const store = createStore(localBackend());
let feed, music, tab = 'home';

function show(name) {
  tab = name; document.body.classList.remove('watching');
  for (const b of tabs.children) b.setAttribute('aria-current', b.dataset.tab === name ? 'page' : 'false');
  screen.replaceChildren(({ home, explore, saved })[name]()); screen.scrollTop = 0;
}
function open(set, opts = {}) {
  if (!set.length) return;
  document.body.classList.add('watching');
  openFeed({ root: screen, set, topics: feed.topics, store, music, onClose: () => show(tab), onAgain: () => start(opts.topic), ...opts });
}
const start = (topic = null) => open(buildSet(feed.items, { size: 9, topic, state: store.state() }), { topic });

const circle = (item, label) => el('button', { class: 'circle', on: { click: () => open([item], { single: true }) } }, el('span', { class: `t-${item.topic}` }, label[0]), el('small', {}, label));

function home() {
  const usable = feed.items.filter(i => !store.state().flagged.includes(i.id));
  const sets = store.state().sets;
  return el('div', { class: 'page' }, el('h1', { class: 'logo' }, 'Upscroll'),
    el('div', { class: 'circles' }, usable.filter(i => i.type === 'story').map(i => circle(i, i.short || i.title)), usable.filter(i => i.topic === 'books').map(i => circle(i, 'Book idea'))),
    el('div', { class: 'hero' }, el('p', { class: 'topic' }, 'About 10 minutes'), el('h2', {}, 'Scroll into your next PB.'),
      el('p', {}, 'Lessons and coach videos, then a true story to finish.'),
      el('button', { class: 'primary', on: { click: () => start() } }, 'Start a set')),
    el('p', { class: 'quiet' }, sets ? `Sets finished: ${sets}` : 'Headphones on. One tap starts the music.'));
}
function explore() {
  const have = Object.entries(feed.topics).filter(([k]) => k !== 'stories' && feed.items.some(i => i.topic === k));
  return el('div', { class: 'page' }, el('h1', {}, 'Explore'), el('div', { class: 'grid' },
    have.map(([k, name]) => el('button', { class: `tile t-${k}`, on: { click: () => start(k) } }, el('b', {}, name), el('small', {}, String(feed.items.filter(i => i.topic === k).length) + ' to learn from')))));
}
function saved() {
  const items = store.state().saved.map(id => feed.items.find(i => i.id === id)).filter(Boolean).reverse();
  return el('div', { class: 'page' }, el('h1', {}, 'Saved'), items.length
    ? el('div', { class: 'grid' }, items.map(i => el('button', { class: `tile t-${i.topic}`, on: { click: () => open([i], { single: true }) } }, el('b', {}, i.title), el('small', {}, i.type === 'video' ? 'Video' : i.type === 'story' ? 'Story' : 'Card'))))
    : el('p', { class: 'quiet' }, 'Tap Save on anything you want to come back to, like a story for your gym sets.'));
}

tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); });

async function boot() {
  try {
    const [res] = await Promise.all([fetch('content/feed.json', { cache: 'no-cache' }), store.load()]);
    if (!res.ok) throw new Error(String(res.status));
    feed = await res.json(); music = createMusic(feed.tracks);
    navigator.storage?.persist?.().catch(() => {});
    show('home');
  } catch {
    screen.replaceChildren(el('div', { class: 'page' }, el('h1', { class: 'logo' }, 'Upscroll'), el('p', { class: 'quiet' }, "Couldn't load your feed. Check your connection."), el('button', { class: 'primary', on: { click: boot } }, 'Try again')));
  }
}
boot();
