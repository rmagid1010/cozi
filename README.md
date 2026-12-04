# Cozi: minimum value prototype

One small website with two prototypes that test one question:

> How might we help young adults looking for roommates in Tel Aviv see how a potential roommate really lives day to day, before they move in?

- **Ryan's idea**: read a day in a potential roommate's life and compare choices.
- **Oz's idea**: swipe through home scenes to find what bothers you, then match on those thresholds.

All profiles are fictional. Testers reach the site with an invite link, `/?code=XXXX`.

## How it is built

- `public/`: the whole site, plain HTML and JavaScript, no framework.
  - `app.js`: screens, state (kept in `localStorage`, so switching ideas or reloading never loses progress), saving.
  - `match.js`: all matching, filters and the threshold search. Runs in the browser.
  - `scenes.js`: Oz's scenes as inline SVG, plus their captions.
  - `profiles.json`: the 12 fictional people.
- `src/worker.js`: one Cloudflare Worker. It only checks invite codes, saves results to D1 and exports CSV.
- `migrations/`: the D1 table.
- `test/`: unit tests for both matching functions, the threshold search and the Worker helpers.

Only dependency: `wrangler` (dev only). No analytics, no names, no IP addresses stored.

## Local setup

Needs Node 20 or newer.

```bash
npm install
```

Create a file called `.dev.vars` (it is git-ignored) with local-only values:

```
INVITE_CODES=TEST1=ryan,TEST2=oz
EXPORT_SECRET=any-local-secret
```

Create the local database and start the site:

```bash
npm run db:local
```

```bash
npm run dev
```

Open http://localhost:8787/?code=TEST1

Run the tests:

```bash
npm test
```

To test as a new tester on the same device, finish both ideas and tap "Start again as a new tester", or open a private window. Progress is per device and per invite code.

## The D1 database

Nothing to do by hand. `wrangler.jsonc` has no `database_id`, so on the first deploy Wrangler creates a D1 database named `cozi` and binds it to the Worker. The Worker creates its `results` table on the first save. You can see the database in the Cloudflare dashboard under Storage & Databases, D1.

If you would rather use a database you created yourself (`npx wrangler d1 create cozi`), add its `"database_id"` to the `d1_databases` entry in `wrangler.jsonc`. The id is not a secret.

## Set the secrets

Invite codes and the export secret are Cloudflare secrets. They are never in the repo or in the code sent to the browser.

```bash
npx wrangler secret put INVITE_CODES
```

Enter comma-separated `CODE=idea` pairs. The idea is the one that **opens first** for that code, so you can split testers evenly, for example:

```
TLV1=ryan,TLV2=oz,TLV3=ryan,TLV4=oz
```

Codes are not case-sensitive. A code with no `=idea` opens Ryan's idea first. Adding `&idea=oz` or `&idea=ryan` to a link overrides the first idea for that link.

```bash
npx wrangler secret put EXPORT_SECRET
```

Use a long random value. You can also set both in the Cloudflare dashboard: Workers & Pages, cozi, Settings, Variables and Secrets (type: Secret).

## Connect the repo in Cloudflare

1. Cloudflare dashboard, Workers & Pages, Create, Import a repository.
2. Pick `rmagid1010/cozi`, branch `main`.
3. Build command: leave empty. Deploy command: `npx wrangler deploy`.
4. Add the two secrets (above). Until `INVITE_CODES` is set, every invite link says it is not valid.

Every push to `main` then deploys. To deploy by hand instead: `npm run deploy`.

Everything fits the free plan: static files are served by Workers Static Assets, the Worker runs only for `/api/*`, and results are one small D1 table.

## Export results

```bash
curl -H "Authorization: Bearer YOUR_EXPORT_SECRET" https://YOUR-WORKER-URL/api/export -o cozi-results.csv
```

Or open `https://YOUR-WORKER-URL/api/export?key=YOUR_EXPORT_SECRET` in a browser (this puts the secret in your browser history).

The CSV is long format: one row per answer, with columns
`created_at, session_id, invite_code, first_idea, idea, step, field, value`.
Pivot by `session_id` and `field` in a spreadsheet to get one row per tester.

- `idea` is `ryan`, `oz`, `shared` (start and basics) or `both` (the final question).
- `first_idea` is the idea the tester actually saw first.
- Every step saves `time_ms` (time on that step, paused while the tab is hidden). Basics also saves `time_start_ms`.
- Step reached = the last step saved for that idea.

Measures, the same for both ideas:

| field | step | what |
| --- | --- | --- |
| `picture_start` | matches | 1-5, about the top match, when the list first appears |
| `picture_end` | feedback | 1-5, same person, at the end |
| `meet` | meet | yes / maybe / no |
| `learned`, `still_want`, `uncomfortable` | feedback | free text |
| `which_helped`, `why` | final (idea `both`) | ryan / oz / neither |

Oz only: `swipe_01`... (`topic:level:bothers|ok`, `:repeat` on the repeated scene), `threshold_<topic>` (1-8 or `never`), `consistency_scene`, `consistency_first`, `consistency_second`, `consistency_same`, `topic_order`.
Ryan only: `bedtime`, `quiet`, `guests`, `dishes`, `shabbat`, `dealbreakers`, `choice_you`, `choice_them`, `choice_same`.
`loosen` rows show when a tester used "Do that" to loosen a filter.

Saves are batched at the end of each step. If a save fails, the tester carries on and it is retried on the next save.

## Edit profiles

Edit `public/profiles.json`, then push. Each person has:

- `area` (one of the areas in `match.js`), `rent` (₪ for the room), `moveIn` (`YYYY-MM`, matched within one month of the tester's month).
- `smokes`, `smokingOk` (OK living with a smoker), `pets`, `petsOk`, `kitchen` (`need`, `happy`, `not`).
- `ryan`: stated habits. `bedtime` 22-26 (22 = 22:00 or earlier, 24 = 00:00, 26 = 02:00 or later); `quiet`, `guests`, `dishes`, `shabbat` on 0-2 (see `_help` at the top of the file).
- `oz`: the first scene level (1-8) that bothers them per topic, or 9 for never.
- `day`: short text for Morning, Evening, Night, Kitchen, Guests, Weekend. Write behaviour ("Washes dishes the next morning"), not labels ("Messy").
- `choice` (0, 1 or 2, the options are in `app.js` as `CHOICES`) and `choiceWhy`.

Keep `oz` thresholds and `day` text in line with `ryan` habits; `npm test` checks the main ones. Move-in months are fixed dates, so update them if the test runs past spring 2027.

## Edit scenes

`public/scenes.js`. Captions are at the top (`SCENES`). Each topic has one draw function (`kitchen`, `livingGuests`, `noise`, `livingSpace`) where items appear with `if (level >= N)`. Keep the room the same and make each level add something clearly visible.

## Not built, on purpose

Accounts, real profiles, real chat, photos, notifications, payments, maps, admin dashboard, offline mode, apps, the one-month check-in.
