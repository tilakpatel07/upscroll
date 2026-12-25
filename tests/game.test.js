import test from 'node:test';
import assert from 'node:assert/strict';
import { computeGame, RANKS, streakOf, weekStart, pickQuiz, pickTraps } from '../js/game.js';

const day = (n, h = 12) => new Date(2026, 11, n, h);           // December 2026; the 21st is a Monday
const ev = (type, d, extra = {}) => ({ type, at: d.toISOString(), itemId: null, ...extra });
const items = [{ id: 'a', type: 'card', topic: 'running' }, { id: 'b', type: 'card', topic: 'books' }, { id: 'v', type: 'video', topic: 'running' }];
const g = (events, now = day(25)) => computeGame(events, items, now);

test('a new player starts at the first rank with nothing', () => {
  const s = g([]); assert.equal(s.xp, 0); assert.equal(s.rank, 0); assert.equal(s.streak.count, 0); assert.ok(s.badges.every(b => !b.won));
});
test('scrolling alone earns almost nothing', () => {
  const seen = Array.from({ length: 500 }, () => ev('seen', day(25), { itemId: 'a' }));
  assert.equal(g(seen).xp, 0);
  assert.equal(g(Array.from({ length: 20 }, () => ev('set-done', day(25)))).xp, 30, 'only three sets a day count');
});
test('quiz points: 10 the first time, 5 for getting it right again, once per question a day', () => {
  assert.equal(g([ev('quiz', day(24), { itemId: 'a', ok: true })]).xp, 10);
  assert.equal(g([ev('quiz', day(24), { itemId: 'a', ok: true }), ev('quiz', day(25), { itemId: 'a', ok: true })]).xp, 15);
  assert.equal(g([ev('quiz', day(25), { itemId: 'a', ok: true }), ev('quiz', day(25, 15), { itemId: 'a', ok: true })]).xp, 10);
  assert.equal(g([ev('quiz', day(25), { itemId: 'a', ok: false })]).xp, 0);
});
test('real-world tasks are worth most, but only two a day', () => {
  const d = (id) => ev('try', day(25), { itemId: id, feel: 'good' });
  assert.equal(g([d('a')]).xp, 30); assert.equal(g([d('a'), d('b'), d('c'), d('d')]).xp, 60); assert.equal(g([d('a'), d('a')]).xp, 30);
});
test('stopping because of pain earns the same as finishing', () => assert.equal(g([ev('try', day(25), { itemId: 'a', feel: 'pain' })]).xp, 30));
test('true or trap pays 2 per right answer, once per statement a day, up to 20', () => {
  const t = (id) => ev('trap', day(25), { itemId: id, ok: true });
  assert.equal(g([t('1'), t('1'), t('2')]).xp, 4); assert.equal(g(Array.from({ length: 30 }, (_, i) => t(`s${i}`))).xp, 20);
});
test('two rest days a week keep the streak, a third in the same week ends it', () => {
  const q = (n) => ev('quiz', day(n), { itemId: 'a', ok: false });
  assert.equal(streakOf([q(20), q(21), q(24), q(25)], day(25)).count, 4);
  assert.equal(streakOf([q(20), q(24), q(25)], day(25)).count, 2);
  assert.equal(streakOf([q(23), q(24)], day(25)).count, 2, 'today is not over yet');
  assert.equal(streakOf([], day(25)).count, 0);
});
test('scrolling does not build a streak', () => assert.equal(streakOf([ev('seen', day(25)), ev('set-done', day(25))], day(25)).count, 0));
test('ranks go up with points and the bar stays between 0 and 1', () => {
  assert.ok(RANKS.every((r, i) => !i || r.at > RANKS[i - 1].at));
  const many = Array.from({ length: 200 }, (_, i) => ev('try', new Date(2026, 5, 1 + i), { itemId: `t${i}`, feel: 'good' }));
  const s = g(many); assert.equal(s.rank, RANKS.length - 1); assert.ok(s.progress >= 0 && s.progress <= 1);
});
test('the week starts on Monday and last week does not count', () => {
  assert.equal(weekStart(day(27)).getDate(), 21); assert.equal(weekStart(day(21, 0)).getDate(), 21);
  assert.equal(g([ev('try', day(20), { itemId: 'a', feel: 'good' }), ev('try', day(21), { itemId: 'b', feel: 'good' })]).weekXp, 30);
});
test('three challenges a week, with progress capped at the goal', () => {
  const s = g(Array.from({ length: 40 }, (_, i) => ev('quiz', day(25), { itemId: `q${i}`, ok: true })));
  assert.equal(s.challenges.length, 3); assert.equal(new Set(s.challenges.map(c => c.id)).size, 3); assert.ok(s.challenges.every(c => c.have <= c.goal));
});
test('old records without extra fields do not break anything', () => assert.equal(g([{ type: 'quiz' }, { type: 'done', itemId: 'a' }, { type: 'trap', at: 'nonsense' }]).xp, 0));
test('missed questions come back first, then ones from this set', () => {
  const lib = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, quiz: { q: id } }));
  const events = [ev('quiz', day(24), { itemId: 'e', ok: false }), ev('quiz', day(24), { itemId: 'd', ok: false }), ev('quiz', day(25), { itemId: 'd', ok: true })];
  assert.deepEqual(pickQuiz([lib[0], lib[1], lib[2], { id: 'z' }], lib, events).map(i => i.id), ['e', 'a', 'b']);
  assert.deepEqual(pickQuiz([], lib, []), []);
});
test('a round of true or trap has no repeats', () => {
  const r = pickTraps(Array.from({ length: 14 }, (_, i) => ({ id: `t${i}` })), 8); assert.equal(new Set(r.map(x => x.id)).size, 8); assert.equal(pickTraps([{ id: 'x' }], 8).length, 1);
});
