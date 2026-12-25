// Every personal record goes through here. The feed only knows these async
// calls, so the backend can later become a private online database.
import { summarise } from './session.js';

const KEY = 'upscroll';

export const localBackend = () => ({
  get: async (k) => localStorage.getItem(k),
  set: async (k, v) => localStorage.setItem(k, v),
});
export const memoryBackend = (data = {}) => ({
  get: async (k) => data[k] ?? null,
  set: async (k, v) => { data[k] = v; },
});

const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function createStore(backend) {
  let data = { events: [], prefs: {} };
  let cached = null;
  const save = async () => { try { await backend.set(KEY, JSON.stringify(data)); } catch { /* keep going in memory */ } };
  return {
    async load() {
      let raw = null;
      try {
        raw = await backend.get(KEY);
        const d = raw && JSON.parse(raw);
        if (d) {
          if (!Array.isArray(d.events) || !d.events.every(e => typeof e?.type === 'string')) throw new Error('unexpected shape');
          data = { events: d.events, prefs: d.prefs || {} };
        }
      } catch {
        if (raw) try { await backend.set(`${KEY}-damaged`, raw); } catch { /* nothing more to do */ }
      }
      cached = null;
    },
    state: () => (cached ??= summarise(data.events)),
    events: () => data.events,
    async record(type, itemId = null, extra = {}) {
      const e = { ...extra, id: newId(), type, itemId, at: new Date().toISOString() };
      data.events.push(e); cached = null;
      await save();
      return e;
    },
    getPref: (k, fallback) => data.prefs[k] ?? fallback,
    async setPref(k, v) { data.prefs[k] = v; await save(); },
  };
}
