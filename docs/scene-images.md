# Scene images: how to swap in AI-generated pictures

The swipe test shows 32 pictures: 4 topics × 8 levels. Each level is a little
"more" than the one before (messier, busier, louder). Cozi works out where
each tester's line is, so **the steps between levels have to be clear and
even**. That matters more than how pretty the pictures are.

Right now the app draws simple line pictures in code (`public/scenes.js`).
You can replace them with image files one topic at a time.

## Quick steps

1. Make the 8 images for one topic with the prompts below.
2. Export each one as **1600 × 1200 px (4:3)** in **WebP** (PNG or JPG are fine), each **under 300 KB**.
3. Name them exactly `<topic>-<level>.webp` and put them in `public/scenes/`:
   `cleanliness-1.webp` … `cleanliness-8.webp`, `guests-1.webp` …, `noise-1.webp` …, `space-1.webp` ….
4. In `public/scenes/config.js`, set that topic to the file type:
   ```js
   export const SCENE_FILES = { cleanliness: 'webp', guests: null, noise: null, space: null };
   ```
5. If you are **replacing** images that were already live, add 1 to `SCENE_IMAGE_VERSION` in the same file so browsers fetch the new ones.
6. Commit and deploy. To undo, set the topic back to `null`.

The caption under each picture stays the same text (it comes from `scenes.js`)
and is also the image's alt text for screen readers, so each picture should
show what its caption says.

> **Research note:** changing the pictures changes the test. Answers given with
> the drawings and answers given with the new images should not be mixed.
> Bump the app version (and add a line to `news.md`) when you switch, so the
> results can be split with `/api/summary?version=…`.

## Style for every image

Paste this block at the start of every prompt:

> Warm, calm editorial illustration of a small rented flat in Tel Aviv. Soft
> natural light, muted warm palette (off-white walls, light wood, terracotta
> and navy accents). Flat-ish illustration style with gentle shading, not
> photorealistic. Eye-level view, 4:3 landscape framing, the whole scene in
> view with nothing important near the edges. No text, no words, no logos, no
> brand names, no watermarks. People, if any, are simple and seen from a
> distance or from behind, with no detailed faces. Nothing gross or shocking;
> mess looks realistic, not disgusting.

Why: no text, because AI text comes out garbled and the caption already says
it. No faces, to avoid judging people by their looks (the test is about
habits). Realistic mess, because shock images make everyone swipe "bothers
me" and the test stops measuring anything.

## Keeping the 8 levels consistent (Gemini)

The 8 pictures of a topic must look like **the same room**, with only the
mess, people or noise changing. In Gemini:

1. Make **level 1** first with the style block and the level 1 prompt. Regenerate until you like the room.
2. In the **same chat**, ask for each next level as an edit of the previous image:
   *"Keep everything in this image exactly the same: same room, camera angle, light, colours and style. Only change this: …"* and then the "change from the last level" text in the tables below.
3. Go one level at a time (1 → 2 → 3 …), never jumping ahead.
4. Lay all 8 side by side before exporting. Check that each one is clearly a bit more than the last and that no two look the same.
5. Gemini may add a small "Gemini Notebook" badge in the bottom-right corner. Crop it off before exporting: cut the bottom 100 px of a 1600 × 1200 image, trim 66 px from each side to keep 4:3, and scale back to 1600 × 1200.
6. For the guests and noise topics, a small wall clock in the picture may show the time (hands only, no digits needed). The caption gives the exact time.

---

## 1. Cleanliness: the shared kitchen

**Base scene:** a small, bright shared kitchen: counter with a sink on the
left, a two-ring stove on the right, a rubbish bin by the counter, a window
above the sink. Seen straight on.

| File | Caption (in the app) | Change from the last level | Full prompt (after the style block) |
|---|---|---|---|
| `cleanliness-1` | One cup left on the counter. | (start) | A tidy shared kitchen. The counter is clean except for one coffee cup. Sink empty, stove clean, bin closed. |
| `cleanliness-2` | A few cups out, a plate in the sink. | Add two more cups on the counter and one plate in the sink. | The same tidy kitchen with three cups on the counter and one plate in the sink. |
| `cleanliness-3` | Last night's plates in the sink, some crumbs. | Add a few more plates in the sink and a few crumbs on the counter. | The kitchen the morning after dinner: several plates in the sink, cups on the counter, a few crumbs. |
| `cleanliness-4` | A dirty pan on the stove, a bowl, more crumbs. | Add a used frying pan on the stove, a dirty bowl, more crumbs. | Same kitchen, now with a used pan on the stove, a dirty bowl, plates in the sink and crumbs on the counter. |
| `cleanliness-5` | Two days of dishes, a full rubbish bag. | Stack the dishes higher, the bin is full with the lid not closing. | Two days of dishes: stacked plates and cups in and beside the sink, the pan still on the stove, the rubbish bin full with the lid open. |
| `cleanliness-6` | The sink is full. Pizza box, rubbish bag split open. | The sink is completely full; add an open pizza box; a rubbish bag beside the bin, split open. | The sink is full to the top, an open pizza box on the counter, a rubbish bag by the bin split open with some rubbish spilling out. |
| `cleanliness-7` | Dishes piled high, rubbish on the floor. | Dishes piled high on the counter too; rubbish on the floor. | Dishes piled high in the sink and along the counter, rubbish spread on the floor around the bin, the pizza box still there. |
| `cleanliness-8` | A week of dishes, rubbish everywhere, flies. | Every surface covered; rubbish across the floor; a few small flies. | A week of dishes covering every surface, rubbish across the floor, a few small flies in the air. Messy but not disgusting. |

## 2. Guests: your flatmate's friends, on a weeknight

**Base scene:** the shared living room at night, seen from the hallway door: a
sofa, a low table, a window with the night outside, and a wall clock. It is a
Tuesday, a work and study night. People are simple figures, mostly from
behind or the side.

| File | Caption (in the app) | Change from the last level | Full prompt (after the style block) |
|---|---|---|---|
| `guests-1` | Tuesday 19:00. One friend over. | (start) | Early evening. The flatmate and one friend chat on the sofa with tea. The clock shows 7. Calm. |
| `guests-2` | Tuesday 20:00. Two friends over. | Add one more friend; the clock shows 8; the window is darker. | The flatmate and two friends on the sofa with drinks. The clock shows 8. |
| `guests-3` | Tuesday 21:00. Three friends over. | Add one more friend; snacks on the table; the clock shows 9. | Three friends and the flatmate, snacks on the table, relaxed. The clock shows 9, dark outside. |
| `guests-4` | Tuesday 22:00. Four friends over. | Add one more friend; the clock shows 10. | Four friends and the flatmate, some sitting on the floor, a few bottles on the table. The clock shows 10. |
| `guests-5` | Tuesday 23:00. Five friends over. | Add one more friend; more bottles; the clock shows 11. | Five friends and the flatmate, the room full and lively, more bottles and snacks. The clock shows 11. |
| `guests-6` | Tuesday 00:00. Six friends over. | Add one more friend; someone standing; the clock shows 12. | Six friends and the flatmate at midnight, people standing and talking, the table crowded. The clock shows 12. |
| `guests-7` | Tuesday 01:00. Eight friends over. | Add two more friends; music speaker on; the clock shows 1. | Eight friends at 1 am: the sofa and floor full, a small speaker on, a party mood. The clock shows 1. |
| `guests-8` | Tuesday 02:00. Ten friends over. | Add two more friends; the room is packed; the clock shows 2. | Ten friends at 2 am, the living room packed, people standing in the hallway too. The clock shows 2. |

## 3. Noise: from your flatmate's room, while you are in bed

**Base scene:** a cut-away view of two bedrooms side by side, divided by one
wall. On the left, "you" lie in bed trying to sleep (simple figure, eyes
closed). On the right is the flatmate's room. Sound is shown with soft wave
lines coming through the wall: **more and bigger waves = louder**. A bedside
clock on the left.

| File | Caption (in the app) | Change from the last level | Full prompt (after the style block) |
|---|---|---|---|
| `noise-1` | 21:00. Quiet talking next door. | (start) | Left: someone reading in bed, lamp on. Right: the flatmate talking quietly on the phone. One faint sound wave by the wall. Clock shows 9. |
| `noise-2` | 22:00. A TV on next door. | The flatmate watches TV; two faint waves; clock 10. | Left: in bed, lamp off. Right: a small TV on. Two faint waves through the wall. Clock shows 10. |
| `noise-3` | 22:30. TV loud enough to follow the show. | Waves a little bigger; clock 10:30. | Left: in bed, eyes open, listening. Right: the TV a bit louder. Three clear waves through the wall. Clock shows 10:30. |
| `noise-4` | 23:00. Music, you can hear the beat. | TV off, a speaker playing music; small music notes; clock 11. | Left: in bed. Right: a speaker playing music. Waves with a steady beat and a few small music notes through the wall. Clock shows 11. |
| `noise-5` | 23:30. Music, you can hear the words. | More notes, bigger waves; clock 11:30. | Left: in bed, looking at the wall. Right: music louder, more notes and bigger waves crossing the wall. Clock shows 11:30. |
| `noise-6` | 00:00. Loud music and laughing. | Add two friends laughing on the right; clock 12. | Left: in bed with a pillow over the head. Right: loud music and two friends laughing. Big waves through the wall. Clock shows 12. |
| `noise-7` | 00:30. Party music, the wall hums. | Small party; the wall itself vibrates (shake lines); clock 12:30. | Left: sitting up in bed. Right: a small party with dancing. Strong waves and shake lines on the wall. Clock shows 12:30. |
| `noise-8` | 01:00. Very loud party music. | Biggest waves, a picture on the wall tilting; clock 1. | Left: awake in bed, hands on ears. Right: a full party, very loud. Huge waves, a frame on the shared wall tilting. Clock shows 1. Not scary, just clearly very loud. |

## 4. Space: your flatmate's things in the shared living room

**Base scene:** the shared living room by day, seen from the window: a sofa, a
chair, a low table, the front door on the right with a little floor space
beside it, and a blank wall. Always the same furniture; only the flatmate's
belongings increase.

| File | Caption (in the app) | Change from the last level | Full prompt (after the style block) |
|---|---|---|---|
| `space-1` | A jacket on the chair. | (start) | A neat shared living room. One jacket hangs over the chair. Everything else is clear. |
| `space-2` | A jacket on the chair, shoes by the door. | Add a pair of shoes by the front door. | The same room with the jacket on the chair and a pair of shoes by the door. |
| `space-3` | A bag left on the sofa, shoes by the door. | Add a backpack on the sofa. | The jacket on the chair, a backpack left on the sofa, shoes by the door. |
| `space-4` | A laptop and papers on the table, a bag on the sofa. | Add an open laptop and papers on the table. | The bag on the sofa, shoes by the door, and an open laptop with scattered papers on the low table. |
| `space-5` | A drying rack of clothes, laptop and bag still out. | Add a clothes drying rack with laundry in the room. | A folding drying rack full of clothes in the middle of the room, the laptop and papers still on the table, the bag on the sofa. |
| `space-6` | Boxes stacked on the floor, drying rack still up. | Add three cardboard boxes stacked on the floor. | Cardboard boxes stacked on the floor by the wall, the drying rack still up, laptop and bag still out. |
| `space-7` | A bike on the wall, clothes on the sofa, boxes. | Add a bicycle leaning on the wall; clothes piled on the sofa. | A bicycle leaning on the wall, clothes piled on the sofa, boxes on the floor, the drying rack still up. |
| `space-8` | Their things on every surface and the floor. | Fill every surface and much of the floor. | The flatmate's things on every surface and much of the floor: clothes, boxes, the bike, bags, papers. Hard to find a place to sit. |

---

## Checklist before you switch a topic on

- [ ] All 8 files exist with the exact names, in `public/scenes/`.
- [ ] 1600 × 1200 (4:3). Other 4:3 sizes work but may look soft.
- [ ] Each file under 300 KB (phones on mobile data).
- [ ] Same room, angle and style across all 8.
- [ ] Each level is clearly "a bit more" than the last; no two look the same.
- [ ] No text, logos or detailed faces.
- [ ] Each picture shows what its caption says.
- [ ] `config.js` updated; `SCENE_IMAGE_VERSION` bumped if you replaced files.
- [ ] Version bumped and a `news.md` entry, so old and new answers can be told apart.
