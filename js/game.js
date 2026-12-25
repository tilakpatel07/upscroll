// The rules of the game. Everything is worked out from saved events, so points
// can never drift. Points reward learning and doing, never time spent scrolling.
import { dayKey } from './session.js';

export const RANKS = [
  { name: 'Couch Scroller', at: 0, art: 'couch', line: 'Everyone starts here.' },
  { name: 'Lace Tier', at: 60, art: 'steps', line: 'Shoes on. That is half of it.' },
  { name: 'Easy Runner', at: 180, art: 'easy', line: 'You know why slow is smart.' },
  { name: 'Iron Mover', at: 400, art: 'lift', line: 'Strong is hard to injure.' },
  { name: 'Water Mover', at: 750, art: 'swim', line: 'Head down, long and calm.' },
  { name: 'Road Rider', at: 1250, art: 'bike', line: 'You make your own wind.' },
  { name: 'Racer', at: 2000, art: 'hero', line: 'Now you chase people.' },
  { name: 'Champion', at: 3200, art: 'podium', line: 'You built this one day at a time.' },
];
export const PAY = { quiz: 10, again: 5, perfect: 10, try: 30, set: 10, trap: 2 };
const CAP = { try: 2, set: 3, trap: 10 };
export const WEEK_GOAL = 300;

const valid = (events) => events.filter(e => e.at && !Number.isNaN(Date.parse(e.at))).map(e => ({ ...e, day: dayKey(new Date(e.at)) }));
export const weekStart = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const ACTIVE = new Set(['quiz', 'try', 'trap']);

// A day counts when you answer or try something. Two rest days in any seven are free.
export function streakOf(events, now) {
  const on = new Set(valid(events).filter(e => ACTIVE.has(e.type)).map(e => e.day));
  let count = 0, rests = [], pending = [];
  for (let i = 0; i < 4000; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    if (on.has(dayKey(d))) { count++; rests.push(...pending); pending = []; continue; }
    if (i === 0) continue;
    if ([...rests, ...pending].filter(r => i - r < 7).length >= 2) break;
    pending.push(i);
  }
  const used = count ? rests.filter(r => r < 7).length : 0;
  return { count, restsLeft: Math.max(0, 2 - used), today: on.has(dayKey(now)), rested: rests.length > 0 };
}

function score(list) {
  const got = new Set(), right = new Set(), n = {}, out = [];
  const once = (key) => !got.has(key) && got.add(key);
  const under = (kind, day) => (n[kind + day] = (n[kind + day] || 0) + 1) <= CAP[kind];
  for (const e of list) {
    let p = 0;
    if (e.type === 'quiz' && e.ok && e.itemId && once(`q${e.itemId}${e.day}`)) { p = right.has(e.itemId) ? PAY.again : PAY.quiz; right.add(e.itemId); }
    else if (e.type === 'perfect' && once(`p${e.day}`)) p = PAY.perfect;
    else if (e.type === 'try' && e.itemId && once(`t${e.itemId}${e.day}`) && under('try', e.day)) p = PAY.try;
    else if (e.type === 'set-done' && under('set', e.day)) p = PAY.set;
    else if (e.type === 'trap' && e.ok && e.itemId && once(`x${e.itemId}${e.day}`) && under('trap', e.day)) p = PAY.trap;
    out.push(p);
  }
  return out;
}

const right = (l) => l.filter(e => e.type === 'quiz' && e.ok).length;
const tries = (l) => new Set(l.filter(e => e.type === 'try').map(e => e.itemId + e.day)).size;
const days = (l) => new Set(l.filter(e => ACTIVE.has(e.type)).map(e => e.day)).size;
const topicsOf = (l, topic) => new Set(l.filter(e => e.type === 'quiz' && e.ok).map(e => topic[e.itemId]).filter(Boolean)).size;
const best = (l) => Math.max(0, ...l.filter(e => e.type === 'trap-score').map(e => e.score || 0));
const CHALLENGES = [
  { id: 'c-right', text: 'Get 10 quiz answers right', goal: 10, have: right },
  { id: 'c-try', text: 'Try 3 things in real life', goal: 3, have: tries },
  { id: 'c-topics', text: 'Answer right in 4 topics', goal: 4, have: topicsOf },
  { id: 'c-perfect', text: 'Finish 2 quizzes with no mistakes', goal: 2, have: (l) => l.filter(e => e.type === 'perfect').length },
  { id: 'c-days', text: 'Learn or try something on 4 days', goal: 4, have: days },
  { id: 'c-trap', text: 'Score 7 in True or Trap', goal: 7, have: best },
];
const BADGES = [
  { id: 'first', name: 'Off the couch', how: 'Finish your first set', art: 'steps', won: (l) => l.some(e => e.type === 'set-done') },
  { id: 'sharp', name: 'Sharp', how: 'Finish a quiz with no mistakes', art: 'voice', won: (l) => l.some(e => e.type === 'perfect') },
  { id: 'doer', name: 'Doer', how: 'Try 1 thing in real life', art: 'easy', won: (l) => tries(l) >= 1 },
  { id: 'lab', name: 'Body scientist', how: 'Try 10 things and log how they felt', art: 'lift', won: (l) => tries(l) >= 10 },
  { id: 'three', name: 'Warm', how: 'Reach a 3 day streak', art: 'bike', won: (l, s) => s.count >= 3 },
  { id: 'ten', name: 'On fire', how: 'Reach a 10 day streak', art: 'hero', won: (l, s) => s.count >= 10 },
  { id: 'rest', name: 'Rest is training', how: 'Take a rest day and come back', art: 'sleep', won: (l, s) => s.rested },
  { id: 'back', name: 'Comeback', how: 'Fix a question you once missed', art: 'calendar', won: (l) => { const miss = new Set(); return l.some(e => { if (e.type !== 'quiz') return false; if (!e.ok) { miss.add(e.itemId); return false; } return miss.has(e.itemId); }); } },
  { id: 'wide', name: 'All-rounder', how: 'Answer right in 6 topics', art: 'swim', won: (l, s, t) => topicsOf(l, t) >= 6 },
  { id: 'trap', name: 'Trap proof', how: 'Get all 8 in True or Trap', art: 'kettle', won: (l) => best(l) >= 8 },
  { id: 'wise', name: 'Listens to the body', how: 'Stop a task because something hurt', art: 'empty', won: (l) => l.some(e => e.type === 'try' && e.feel === 'pain') },
  { id: 'week', name: 'Race week', how: `Reach ${WEEK_GOAL} points in a week`, art: 'podium', won: (l, s, t, weeks) => Object.values(weeks).some(x => x >= WEEK_GOAL) },
];

export function computeGame(events, items, now = new Date()) {
  const list = valid(events), pts = score(list), xp = pts.reduce((a, b) => a + b, 0);
  const topic = Object.fromEntries(items.map(i => [i.id, i.topic]));
  let rank = 0; RANKS.forEach((r, i) => { if (xp >= r.at) rank = i; });
  const next = RANKS[rank + 1] || null, progress = next ? (xp - RANKS[rank].at) / (next.at - RANKS[rank].at) : 1;
  const start = weekStart(now), wk = dayKey(start), weeks = {};
  list.forEach((e, i) => { const k = dayKey(weekStart(new Date(e.at))); weeks[k] = (weeks[k] || 0) + pts[i]; });
  const week = list.filter(e => dayKey(weekStart(new Date(e.at))) === wk), streak = streakOf(events, now);
  const turn = Math.round(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) / 6048e5);
  const challenges = [0, 1, 2].map(i => CHALLENGES[(turn * 3 + i) % CHALLENGES.length]).map(c => ({ id: c.id, text: c.text, goal: c.goal, have: Math.min(c.goal, c.have(week, topic)) }));
  return { xp, rank, next, progress, streak, weekXp: weeks[wk] || 0, challenges, best: best(list), tries: tries(list), right: right(list),
    badges: BADGES.map(b => ({ id: b.id, name: b.name, how: b.how, art: b.art, won: Boolean(b.won(list, streak, topic, weeks)) })) };
}

// Missed questions come back first, then the ones this set just taught.
export function pickQuiz(set, library, events, size = 3) {
  const last = {}; for (const e of events) if (e.type === 'quiz') last[e.itemId] = e.ok;
  const here = set.filter(i => i.quiz);
  if (!here.length) return [];
  const missed = library.filter(i => i.quiz && last[i.id] === false && !here.includes(i)).slice(0, 1);
  return [...missed, ...here.sort((a, b) => (last[a.id] === true) - (last[b.id] === true))].slice(0, size);
}
export function pickTraps(all, size = 8, random = Math.random) {
  const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, size);
}
