import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryBackend } from '../js/store.js';

test('records survive a reload', async () => {
  const b = memoryBackend();
  const a = createStore(b); await a.load(); await a.record('like', 'x'); await a.setPref('auto', true);
  const c = createStore(b); await c.load();
  assert.deepEqual(c.state().liked, ['x']); assert.equal(c.getPref('auto', false), true);
});
test('corrupt records start fresh and keep the damaged copy', async () => {
  const b = memoryBackend({ upscroll: '{oops' });
  const s = createStore(b); await s.load();
  assert.deepEqual(s.state().liked, []); assert.equal(await b.get('upscroll-damaged'), '{oops');
});
test('wrong-shaped records start fresh', async () => {
  const s = createStore(memoryBackend({ upscroll: '{"events":5}' })); await s.load();
  assert.deepEqual(s.state().liked, []);
});
test('the app keeps working when storage is refused', async () => {
  const bad = { get() { throw new Error('no'); }, set() { throw new Error('no'); } };
  const s = createStore(bad); await s.load(); await s.record('save', 'x');
  assert.deepEqual(s.state().saved, ['x']);
});
test('each event has an id, a type and a time', async () => {
  const s = createStore(memoryBackend()); await s.load();
  const e = await s.record('like', 'x');
  assert.ok(e.id && e.type === 'like' && e.itemId === 'x' && !Number.isNaN(Date.parse(e.at)));
});
