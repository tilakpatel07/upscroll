import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { hasScene } from '../js/art.js';
const feed = JSON.parse(readFileSync(new URL('../content/feed.json', import.meta.url)));
const { items, topics, tracks } = feed;

test('ids are unique', () => assert.equal(new Set(items.map(i => i.id)).size, items.length));
test('there is something of every kind', () => {
  for (const [t, n] of [['card', 10], ['video', 10], ['story', 1]]) assert.ok(items.filter(i => i.type === t).length >= n, t);
});
for (const i of items) test(`${i.id} is complete`, () => {
  assert.ok(topics[i.topic], 'known topic');
  assert.ok(i.title && i.title.length <= 90);
  assert.ok(i.source?.name && /^https:\/\//.test(i.source.url), 'source');
  assert.match(i.checked, /^\d{4}-\d\d-\d\d$/);
  if (i.type === 'video' || i.videoId) assert.match(i.videoId, /^[\w-]{11}$/);
  if (i.type === 'card') assert.ok(hasScene(i.art), 'has its own artwork');
  if (i.type === 'card') assert.ok(i.body && i.body.split(/\s+/).length <= 75, 'short enough for one screen');
  if (i.tryIt) assert.ok(i.stopIf, 'try-it needs a stop line');
});
test('music files exist', () => { for (const t of tracks) assert.ok(existsSync(new URL('../' + t.file, import.meta.url)), t.file); });
test('enough different music, each credited', () => { assert.ok(tracks.filter(t => t.for === 'card').length >= 6); for (const t of tracks) assert.ok(t.title && t.artist); });
test('every card has a fair quiz question', () => { for (const i of items.filter(i => i.type === 'card')) { assert.equal(i.quiz.options.length, 3, i.id); assert.ok(i.quiz.options[i.quiz.answer] && i.quiz.why, i.id); } });
test('true or trap statements are balanced, explained and tied to a checked card', () => { const t = feed.traps; assert.ok(t.length >= 12); assert.equal(new Set(t.map(x => x.id)).size, t.length); const yes = t.filter(x => x.true).length / t.length; assert.ok(yes > .3 && yes < .7); for (const x of t) assert.ok(x.why && items.some(i => i.id === x.card), x.id); });
test('every video had its transcript read', () => { for (const i of items.filter(i => i.type === 'video')) assert.match(i.transcriptChecked || '', /^\d{4}-/, i.id); });
