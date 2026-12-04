# Cozi: minimum value prototype

One small website with two prototypes that test one question:

> How might we help young adults looking for roommates in Tel Aviv see how a potential roommate really lives day to day, before they move in?

- **Ryan's idea**: read a day in a potential roommate's life and compare choices.
- **Oz's idea**: swipe through home scenes to find what bothers you, then match on those thresholds.

All profiles are fictional and built into the app. There is no server code, no database and no secrets: the whole site is static files.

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
