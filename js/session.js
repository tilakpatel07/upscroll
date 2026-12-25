// Pure logic for sets. No screen, storage or network code here.

const count = (list) => list.reduce((m, k) => (m[k] = (m[k] || 0) + 1, m), {});

function rank(pool, all, state, random) {
  const topicOf = Object.fromEntries(all.map(i => [i.id, i.topic]));
  const liked = count(state.liked.map(id => topicOf[id]));
  const less = count(state.less.map(id => topicOf[id]));
  return pool
    .map(i => ({
      i,
      seen: state.seen[i.id] || 0,
      taste: Math.min(liked[i.topic] || 0, 3) - Math.min(less[i.topic] || 0, 3) * 1.5 + random(),
    }))
    .sort((a, b) => a.seen - b.seen || b.taste - a.taste)
    .map(x => x.i);
}

export function buildSet(items, { size = 9, topic = null, state, random = Math.random } = {}) {
  const usable = items.filter(i => !state.flagged.includes(i.id));
  const lessons = usable.filter(i => i.type !== 'story' && (!topic || i.topic === topic));
  const cards = rank(lessons.filter(i => i.type === 'card'), items, state, random);
  const videos = rank(lessons.filter(i => i.type === 'video'), items, state, random);
  const set = [];
  while (set.length < size && (cards.length || videos.length)) {
    const wantCard = set.length % 2 === 0;
    set.push((wantCard ? cards.shift() || videos.shift() : videos.shift() || cards.shift()));
  }
  const story = rank(usable.filter(i => i.type === 'story'), items, state, random)[0];
  if (story) set.push(story);
  return set;
}

export function readTimeMs({ title = '', body = '' }) {
  const words = `${title} ${body}`.split(/\s+/).filter(Boolean).length;
  return Math.max(7000, Math.min(30000, 3000 + words * 300));
}

export function summarise(events) {
  const s = { liked: new Set(), saved: new Set(), less: new Set(), flagged: new Set() };
  const seen = {};
  let sets = 0;
  const on = { like: 'liked', save: 'saved', less: 'less', flag: 'flagged' };
  for (const { type, itemId } of events) {
    if (on[type]) s[on[type]].add(itemId);
    else if (type.startsWith('un') && on[type.slice(2)]) s[on[type.slice(2)]].delete(itemId);
    else if (type === 'seen') seen[itemId] = (seen[itemId] || 0) + 1;
    else if (type === 'set-done') sets++;
  }
  return { liked: [...s.liked], saved: [...s.saved], less: [...s.less], flagged: [...s.flagged], seen, sets };
}

export const pickTries = (set) => set.filter(i => i.tryIt && i.stopIf).slice(0, 2);
