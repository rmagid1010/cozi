# Cozi: minimum value prototype

One small website with two prototypes that test one question:

> How might we help young adults looking for roommates in Tel Aviv see how a potential roommate really lives day to day, before they move in?

- **Ryan's idea**: read a day in a potential roommate's life and compare choices.
- **Oz's idea**: swipe through home scenes to find what bothers you, then match on those thresholds.

All profiles are fictional and built into the app. There is no server code, no database and no secrets: the whole site is static files.

## How it is built

- `public/`: the whole site, plain HTML and JavaScript, no framework.
  - `app.js`: screens and state. State is kept in the browser (`localStorage`), so switching ideas or reloading never loses progress.
  - `match.js`: all matching, filters and the threshold search.
  - `scenes.js`: Oz's scenes as inline SVG, plus their captions.
  - `profiles.js`: the 12 fictional people.
  - `csv.js`: the CSV download.
- `test/`: unit tests for both matching functions, the threshold search and the CSV.

Only dependency: `wrangler` (dev only). Nothing leaves the device. No analytics, no names.

## Invite links

`/?code=XXXX` tags every answer with the code. Any code works; there is no list of valid codes. A link without a code also works (tagged `NONE`).

Which idea opens first:

- `&idea=ryan` or `&idea=oz` on the link sets it. Use this to split testers evenly, for example send half `/?code=TLV1&idea=ryan` and half `/?code=TLV2&idea=oz`.
- Without `&idea=`, the code decides, so the same code always opens the same idea (`TLV1` opens Oz's idea, `TLV2` opens Ryan's idea).

## Collecting results

Answers stay on the tester's device. At the end, the "All done" screen has **Download answers (CSV)**. After the first idea there is also **Download answers so far**. In a moderated session, the moderator taps it and keeps the file. On iPhone, Safari asks where to save it (Files) or offers to share it.

Every screen has **Reset for a new tester** at the bottom. It asks first, offers to download the current answers, then deletes them from the device and restarts on the same link (same code and first idea, new session id). Cancel goes back to where the tester was.

The CSV is long format: one row per answer, with columns
`saved_at, session_id, invite_code, first_idea, idea, step, field, value`.
Combine the files from all testers into one sheet, then pivot by `session_id` and `field` to get one row per tester.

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

## Local setup

Needs Node 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:8787/?code=TEST1

```bash
npm test
```

## Deploy on Cloudflare

1. Cloudflare dashboard, Workers & Pages, Create, Import a repository.
2. Pick `rmagid1010/cozi`, branch `main`.
3. Build command: leave empty. Deploy command: `npx wrangler deploy`.

Every push to `main` then deploys. To deploy by hand instead: `npm run deploy`. It is static files only, well within the free plan.

## Edit profiles

Edit `public/profiles.js`, then push. Each person has:

- `area` (one of the areas in `match.js`), `rent` (₪ for the room), `moveIn` (`YYYY-MM`, matched within one month of the tester's month).
- `smokes`, `smokingOk` (OK living with a smoker), `pets`, `petsOk`, `kitchen` (`need`, `happy`, `not`).
- `ryan`: stated habits. `bedtime` 22-26 (22 = 22:00 or earlier, 24 = 00:00, 26 = 02:00 or later); `quiet`, `guests`, `dishes`, `shabbat` on 0-2 (see the comment at the top of the file).
- `oz`: the first scene level (1-8) that bothers them per topic, or 9 for never.
- `day`: short text for Morning, Evening, Night, Kitchen, Guests, Weekend. Write behaviour ("Washes dishes the next morning"), not labels ("Messy").
- `choice` (0, 1 or 2, the options are in `app.js` as `CHOICES`) and `choiceWhy`.

Keep `oz` thresholds and `day` text in line with `ryan` habits; `npm test` checks the main ones. Move-in months are fixed dates, so update them if the test runs past spring 2027.

## Edit scenes

`public/scenes.js`. Captions are at the top (`SCENES`). Each topic has one draw function (`kitchen`, `livingGuests`, `noise`, `livingSpace`) where items appear with `if (level >= N)`. Keep the room the same and make each level add something clearly visible.

## Not built, on purpose

Accounts, real profiles, real chat, photos, notifications, payments, maps, admin dashboard, offline mode, apps, the one-month check-in, a server or database.
