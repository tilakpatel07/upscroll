import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSet, readTimeMs, summarise, pickTries, createShuffle } from '../js/session.js';

const card = (id, topic = 'running') => ({ id, type: 'card', topic, title: 't', body: 'b' });
const video = (id, topic = 'swimming') => ({ id, type: 'video', topic, title: 't' });
const story = (id) => ({ id, type: 'story', topic: 'stories', title: 't' });
const items = [card('c1'), card('c2', 'strength'), card('c3', 'mindset'), card('c4'),
  video('v1'), video('v2', 'running'), video('v3', 'strength'), story('s1')];
const none = { liked: [], less: [], flagged: [], seen: {} };

test('a set ends with a story and has no duplicates', () => {
  const s = buildSet(items, { size: 5, state: none, random: () => 0.5 });
  assert.equal(s.length, 6);
  assert.equal(s.at(-1).type, 'story');
  assert.equal(new Set(s.map(i => i.id)).size, s.length);
});
test('cards and videos are mixed', () => {
  const s = buildSet(items, { size: 6, state: none, random: () => 0.5 });
  const types = s.slice(0, 6).map(i => i.type);
  assert.deepEqual(types, ['card', 'video', 'card', 'video', 'card', 'video']);
});
test('a small topic gives a short set, never duplicates', () => {
  const s = buildSet(items, { size: 8, topic: 'mindset', state: none });
  assert.deepEqual(s.map(i => i.id), ['c3', 's1']);
});
test('flagged items never appear', () => {
  const s = buildSet(items, { size: 8, state: { ...none, flagged: ['c1', 's1'] } });
  assert.ok(!s.some(i => i.id === 'c1' || i.id === 's1'));
});
test('unseen items come before seen ones', () => {
  const s = buildSet(items, { size: 2, state: { ...none, seen: { c1: 3, c2: 1, c3: 1, v1: 1, v2: 1 } }, random: () => 0.5 });
  assert.deepEqual(s.slice(0, 2).map(i => i.id), ['c4', 'v3']);
});
test('liked topics lead and "less" topics trail', () => {
  const s = buildSet(items, { size: 2, state: { ...none, liked: ['c3'], less: ['v1', 'v2'] }, random: () => 0.5 });
  assert.deepEqual(s.slice(0, 2).map(i => i.id), ['c3', 'v3']);
});
test('empty library gives an empty set', () => assert.deepEqual(buildSet([], { size: 5, state: none }), []));
test('reading time grows with length and stays between 7 and 30 seconds', () => {
  assert.equal(readTimeMs({ title: 'Hi', body: '' }), 7000);
  const mid = readTimeMs({ title: 'a b c', body: 'w '.repeat(50) });
  assert.ok(mid > 15000 && mid < 25000, String(mid));
  assert.equal(readTimeMs({ title: '', body: 'w '.repeat(900) }), 30000);
});
test('events become current state, and undo works', () => {
  const s = summarise([{ type: 'like', itemId: 'a' }, { type: 'save', itemId: 'a' }, { type: 'unlike', itemId: 'a' },
    { type: 'less', itemId: 'b' }, { type: 'flag', itemId: 'c' }, { type: 'seen', itemId: 'a' }, { type: 'seen', itemId: 'a' }]);
  assert.deepEqual(s, { liked: [], saved: ['a'], less: ['b'], flagged: ['c'], done: [], seen: { a: 2 }, sets: 0, days: {} });
});
test('at most two things to try, from cards in the set', () => {
  const t = pickTries([{ ...card('a'), tryIt: 'x', stopIf: 'y' }, card('b'), { ...card('c'), tryIt: 'x', stopIf: 'y' }, { ...card('d'), tryIt: 'x', stopIf: 'y' }]);
  assert.deepEqual(t.map(i => i.id), ['a', 'c']);
});
test('finished sets are counted per day', () => {
  const at = new Date(2026, 11, 25, 9).toISOString();
  assert.deepEqual(summarise([{ type: 'set-done', at }, { type: 'set-done', at }]).days, { '2026-12-25': 2 });
});
test('music plays every track before repeating and never twice in a row', () => {
  const next = createShuffle(['a', 'b', 'c', 'd']); let prev = null;
  for (let r = 0; r < 30; r++) { const round = [next(), next(), next(), next()]; assert.equal(new Set(round).size, 4); assert.notEqual(round[0], prev); prev = round[3]; }
  assert.equal(createShuffle([])(), null);
});
