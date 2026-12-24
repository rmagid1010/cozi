# Cozi: minimum value prototype

> How might we help young adults looking for roommates in Tel Aviv see how a potential roommate really lives day to day, before they move in?

This prototype tests **Oz's idea**: swipe through everyday home scenes to find
what bothers you, then match with people whose limits are close to yours. It
has research surveys built in, and saved answers to a Cloudflare D1 database.

**Testing is finished: since 0.2.1 the site saves nothing.** `/api/save`
answers "OK" without writing. The results already saved stay in the
database. To save again, add the variable `SAVES` = `open` to the Worker
(Cloudflare dashboard, your Worker, Settings, Variables and Secrets).

All profiles are fictional and built into the app. Ryan's idea was tested in
v0.1.0 and is in the git history (`git checkout v0.1.0`).

## The tester's journey

| Phase | Screen | What we measure |
|---|---|---|
| 1 Basics | Welcome and consent, then budget, area and move-in | device type |
| 2 Scenes | How it works, swipe up to 17 scenes, then **SEQ** | every swipe, thresholds, consistency of a repeated scene, ease (1-7) |
| 3 Your match | Matches, **picture before** (1-5) about the picked person | match list, which match was picked and its rank |
|  | Compare, then **picture after** (1-5) and what they learned | change in "can picture living with them" |
|  | Pretend chat, then **meet?** and **CSAT** | would meet (yes, maybe, no), satisfaction (1-5) |
| 4 Feedback | **UMUX-Lite** and **NPS** with a reason, then open questions | usefulness and ease, recommend score |
|  | Thank you and the tester's own home profile | total time |

Time on every step is saved too. The questions and their wording are in
`public/surveys.js`. If you change the wording of a question, bump that
survey's `version`.

## Set up on Cloudflare (free plan)

The site is one Cloudflare Worker that serves the static files in `public/`
and runs `src/worker.js` for `/api/*`.

1. **Deploy.** Connect the repo in the Cloudflare dashboard (Workers & Pages, Create, Import a repository) or run `npx wrangler deploy`. The Worker is bound to the D1 database `cozi` (its id is in `wrangler.jsonc`) as `DB`. The Worker creates its `answers` table by itself on the first save. If you ever move to a new database, put its id in both places in `wrangler.jsonc`.
2. **Add the secrets** in the dashboard (your Worker, Settings, Variables and Secrets, type *Secret*) or on the command line:
   - `EXPORT_SECRET`: a long random password for downloading results. Required for `/api/export` and `/api/summary`.
   - `INVITE_CODES` (optional): comma-separated codes, for example `TLV1,TLV2`. If set, only links with one of these codes work. If not set, any code works and codes only tag the answers.

   ```bash
   npx wrangler secret put EXPORT_SECRET
   ```
   ```bash
   npx wrangler secret put INVITE_CODES
   ```
3. **Send testers a link** like `https://<your-worker>.workers.dev/?code=TLV1`.

Secrets never go in the repo or in the app's code.

### Preview links for branches

Cloudflare builds every branch and pull request as a preview link (shown on the PR's Cloudflare check). Previews save into the same `cozi` database as the live site (see `previews` in `wrangler.jsonc`), so open them with `?code=TEST` and delete those rows before real testing: `DELETE FROM answers WHERE invite_code = 'TEST';`. Previews have their own secrets, so `/api/summary` and `/api/export` only work on the live site unless you also add `EXPORT_SECRET` to previews.

## Get the results

Send the export secret as a Bearer token (or as `?key=` in the browser):

```bash
curl -H "Authorization: Bearer $EXPORT_SECRET" "https://<your-worker>.workers.dev/api/summary?version=0.2.0"
```
```bash
curl -H "Authorization: Bearer $EXPORT_SECRET" -o cozi-results.csv "https://<your-worker>.workers.dev/api/export?version=0.2.0"
```

- `/api/summary`: the funnel (how many testers reached each step), completion rate, median minutes, SEQ mean, picture before, after and change, % who would meet, CSAT, UMUX-Lite (0-100) and its SUS equivalent, NPS, and swipe consistency. With 5-15 testers, read these as signals, not statistics.
- `/api/export`: a CSV with one row per answer (`created_at, app_version, session_id, invite_code, step, field, value`). Pivot on `field` in a spreadsheet to get one row per tester.

You can also query the data in the dashboard (Storage & Databases, D1, `cozi`, Console), for example `SELECT step, field, value FROM answers WHERE session_id = '…'`.

**What is stored:** a random session id per tester, the invite code, the app version, answers and timings. No names, contact details or IP addresses, and no third-party analytics.

## Run it locally

```bash
npm install
```
```bash
printf 'EXPORT_SECRET=local-test-secret\nSAVES=open\n' > .dev.vars
```
```bash
npm run dev
```

Open http://localhost:8787/?code=LOCAL. A local D1 database is kept in `.wrangler/`. `npm test` runs the unit tests.

## Swap the scene pictures

The swipe test uses built-in line drawings. To use AI-generated images
instead, follow [docs/scene-images.md](docs/scene-images.md). It has the specs,
file names and a prompt for each of the 32 pictures. Then switch the topic in
`public/scenes/config.js`.

## Edit profiles

`public/profiles.js`. Each person has `area` (one of `AREAS` in `match.js`),
`rent` (₪ a month), `moveIn` (`YYYY-MM`, matched within two months of the
tester's month) and `oz`: the first scene level (1-8) that bothers them on each
topic, or 9 for never. Move-in months are fixed dates, so update them if
testing runs past spring 2027.

## Versions

The version is in `public/version.js` and `package.json`, and shows in the
footer of every screen. Every saved answer carries it. Changes are listed in
[news.md](news.md). To release: change both files, add a `## x.y.z (date)`
section to `news.md`, run `npm test` (it checks they agree), then merge and tag
`vx.y.z`.

## Files

- `public/app.js`: screens, swipe gesture, surveys and the save queue.
- `public/match.js`: filters, threshold search and match %.
- `public/surveys.js`: survey questions and score formulas.
- `public/scenes.js`, `public/scenes/config.js`: the scene drawings and the image switch.
- `public/styles.css`: the design system (colours, type, spacing and components).
- `src/worker.js`: `/api/invite`, `/api/save`, `/api/export`, `/api/summary`.
- `schema.sql`: a copy of the table, for reference.

## Not built, on purpose

Accounts, real profiles, real chat, photos of real people, notifications,
payments, maps, an admin dashboard, apps and the one-month check-in.
