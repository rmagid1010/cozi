# News

Changes in each version of the Cozi prototype. Newest first.

Versions follow `MAJOR.MINOR.PATCH`: bump PATCH for fixes and text changes, MINOR for changes to a flow or what is measured, MAJOR for a new round of testing with a different setup. Every answer in the CSV carries `app_version`, so results can be split by version.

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
