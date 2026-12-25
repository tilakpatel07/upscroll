# Swipeable Feed (stage 1) Implementation Plan

**Goal:** A Home Screen web app with an Instagram-style vertical feed of checked cards, YouTube videos, a true story and original hype music, with auto scroll that stops at the end of a set.

**Architecture:** Plain ES modules with no build step, served by GitHub Pages. Pure set-building logic lives in `js/session.js`. All personal records go through the async `js/store.js`, so it can move to Supabase without touching the feed. One YouTube player is moved between slides and never recreated, so sound permission carries over.

**Tech Stack:** HTML, CSS, JavaScript modules, YouTube IFrame API, `node --test`.

**Spec:** https://claude.ai/artifact/UC5eY1jYXwxCTaWhtax71h

## Global Constraints
- Nothing may be drawn on top of the YouTube player. Player at least 200 by 200 px.
- Every item needs a named source and an https link.
- No personal data in the repository.
- Auto scroll never starts another set.
- Music is original, made by `tools/make_music.js`.

## Review Focus
1. A video is deleted or blocked: say so and move on, never get stuck.
2. iPhone refuses sound: show a "tap the video" hint outside the player.
3. Saved records are corrupt or storage is refused: the app still opens.
4. A topic has only one or two items: the set is shorter, with no duplicates.
5. The app goes to the background mid-set: music, timer and video pause.

## Tasks
- [ ] 1. `js/session.js`: `buildSet(items, opts)`, `readTimeMs(card)`, `summarise(events)`. Tests in `tests/session.test.js`.
- [ ] 2. `js/store.js`: `createStore(backend)` with `load()`, `record(type, itemId)`, `getPref`, `setPref`. Tests in `tests/store.test.js`.
- [ ] 3. `content/feed.json` and `tests/content.test.js` (sources, unique ids, video id shape, try-it has a stop line).
- [ ] 4. `tools/make_music.js` and two tracks.
- [ ] 5. `js/audio.js`, `js/video.js`, `js/feed.js`, `js/app.js`, `css/app.css`, `index.html`, manifest and icons.
- [ ] 6. Check in the browser and the iPhone simulator, then publish.
