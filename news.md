# News

Changes in each version of the Cozi prototype. Newest first.

Versions follow `MAJOR.MINOR.PATCH`: bump PATCH for fixes and text changes, MINOR for changes to a flow or what is measured, MAJOR for a new round of testing with a different setup. Every saved answer carries `app_version`, so results can be split by version.

## 0.2.1 (2026-12-24)

Testing is finished, so the site no longer saves answers.

### Changed

- **Saving is closed.** `/api/save` answers "OK" without writing to the database, on the live site and on preview links. Testers' devices then drop any answers still waiting to be sent, instead of retrying. Nothing already in the database is changed or deleted, and `/api/export` and `/api/summary` still work.
- To save again, add the variable `SAVES` with the value `open` to the Worker in Cloudflare (Settings > Variables and Secrets).

## 0.2.0 (2026-12-18)

We are going ahead with Oz's idea. This version is built to test whether it is valuable, and saves every answer to a Cloudflare D1 database.

### Changed

- **Oz's idea only.** Ryan's idea and the idea toggle are removed. They stay in the git history at v0.1.0. `&idea=` in links is ignored.
- **New design** for phone, iPad and desktop: warm paper colours from the mockup, a 4-step progress bar (Basics, Scenes, Your match, Feedback), big tap targets, one main button per screen that stays at the bottom on phones, and a white panel on larger screens.
- **Swipe test:** the card follows your finger, with "Fine" and "Bothers me" stamps as you drag. The two buttons look the same, so the design never nudges the answer. Arrow keys work on a keyboard.
- **Matches:** up to 5 cards, best first, with a match %, "Close on" and "Talk about". The best one is preselected and the tester can pick any.
- **Compare:** an overview chart first (you and them on one line per topic), then the two scenes for each topic.
- **End screen:** the tester's own "home profile", the first scene that bothers them on each topic.
- Profiles keep only the fields Oz's idea uses.

### New: in-app research surveys (`public/surveys.js`)

Each survey shows at one point in the journey and saves its id and version with every answer.

- **SEQ** (1-7) right after the swipe test: how easy it was.
- **Picture living with them** (1-5), before and after comparing, about the same person. This is the core value measure.
- **Meet in person?** (yes, maybe, no) and **CSAT** for the match (1-5).
- **UMUX-Lite** (two 1-7 statements) and **NPS** (0-10) with the reason, at the end.
- Open questions: what you still wanted to know, anything uncomfortable or confusing.
- Behaviour is also saved: every swipe, the thresholds, the repeated-scene consistency check, which match was picked and its rank, time per step and total time.

### New: saving to Cloudflare D1

- The Worker (`src/worker.js`) saves answers in a D1 database called `cozi`, table `answers` (one row per answer). The database id is in `wrangler.jsonc`.
- Saves are queued on the device and retried. A failed save never blocks the tester. The footer shows "Saving…" or "Saved", and the reset screen warns if anything is not saved yet.
- `/api/export` (CSV) and `/api/summary` (funnel, SEQ, picture before and after, meet %, CSAT, UMUX-Lite and its SUS equivalent, NPS, consistency) need the `EXPORT_SECRET` Cloudflare secret. `?version=0.2.0` filters by version.
- Optional `INVITE_CODES` secret: if set, only those codes can take the test.
- Still no names, contact details, IP addresses or third-party analytics.
- Preview links for branches (Cloudflare `wrangler preview`) save into the same database. Use `?code=TEST` there and delete those rows before real testing.

### New: swappable scene images

- The swipe test now uses 32 illustrated scenes made with Gemini (`public/scenes/*.webp`, 1600×1200) in place of the line drawings, with the Gemini watermark cropped off. The next possible pictures load in the background so cards appear at once.
- `public/scenes/config.js` switches each topic from the built-in drawings to image files (`<topic>-<level>.webp`).
- `docs/scene-images.md`: specs, a shared style block and a prompt for each of the 32 images, for Gemini.

## 0.1.0 (2026-12-18)

First version for testing with screened testers (21-28, looking for a shared home in Tel Aviv).

### Both ideas

- Start screen: says it is a test with fictional profiles; two consent checkboxes.
- Basics, asked once: budget (₪ range), area (multi-select), move-in date.
- Toggle at the top of every screen between Ryan's idea and Oz's idea. Each keeps its own progress, also after a reload.
- Invite links: `/?code=XXXX` tags every answer. `&idea=ryan` or `&idea=oz` sets which idea opens first; without it, the code decides.
- 12 fictional people built into the app (`public/profiles.js`).
- If no one fits, the site says which filter to loosen and can loosen it in one tap.
- Same measures in both ideas: "How well can you picture living with…" (1-5) before and after, would you meet them, what you learned, what you still wanted to know, anything uncomfortable, time per step. After both ideas: which helped more, and why.
- Answers stay on the device and are downloaded as CSV from the end screens. No server, no database.
- "Reset for a new tester" on every screen, with a chance to download answers first.

### Ryan's idea

- Line-up of everyone who fits the basics straight away, best first, with match %, "Match: …" and "Talk about: …". Tester picks anyone.
- A day with the person: Morning, Evening, Night, Kitchen and cleaning, Guests, Weekend.
- Optional "Fine-tune your ranking": bedtime, quiet, guests, dishes, smoking, pets, kosher, Shabbat and deal-breakers. Re-ranks the line-up and marks what differs from the tester.
- Play it out: Tuesday 23:00, flatmate's friends still over. Ask for quiet / Join for a bit / Wear headphones; the person's answer shows after the tester's.
- Would you meet them, with three things to ask face to face.

### Oz's idea

- Swipe test: four topics (mess in the kitchen, guests, noise, things in the living room), 8 levels each, drawn as simple line scenes. "Bothers me" / "OK" or swipe. Up to 17 answers, with one repeated scene to check consistency.
- Top matches ranked by how close the thresholds are; anyone 4 or more levels apart on a topic is hidden.
- Compare: for each topic, the scene that bothers you and the one that bothers them.
- Pretend chat with a tip about the biggest difference, then "Set up the meeting".

### Not built

Accounts, real profiles, real chat, photos, notifications, payments, maps, admin dashboard, offline mode, apps, the one-month check-in.
