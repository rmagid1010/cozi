// The fictional people, built into the app. All are fictional.
// Edit here; see README "Editing profiles".
// All people are fictional.
// See README 'Editing profiles'.
// ryan: bedtime 22=22:00 or earlier, 23, 24=00:00, 25=01:00, 26=02:00 or later; quiet 0 quiet/1 mix/2 lively; guests 0 rarely/1 sometimes/2 often; dishes 0 right away/1 same day/2 when they pile up; shabbat 0 observed/1 partly/2 not observed.
// kitchen: need/happy/not.
// oz: first level (1-8) that bothers them, 9 = never.
// choice: 0, 1 or 2 (see scenario in app.js).

export const PROFILES = [
  {
    "id": "p01",
    "name": "Noa",
    "age": 24,
    "gender": "f",
    "area": "Florentin",
    "rent": 3400,
    "moveIn": "2027-02",
    "smokes": true,
    "smokingOk": true,
    "pets": false,
    "petsOk": true,
    "kitchen": "not",
    "ryan": {
      "bedtime": 25,
      "quiet": 2,
      "guests": 2,
      "dishes": 1,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 5,
      "guests": 7,
      "noise": 7,
      "space": 5
    },
    "day": {
      "morning": "Up at 8:30. Coffee and a cigarette on the balcony. Leaves for a café shift by 9:30.",
      "evening": "Home around 19:00. Music on in the living room while cooking. A few things left on the sofa.",
      "night": "Bed around 01:00. Watches series in the living room until then.",
      "kitchen": "Washes the dishes the same evening, after friends leave. Wipes the counter once a week.",
      "guests": "Friends over 3–4 evenings a week, usually 2–4 people. They leave by midnight on weeknights.",
      "weekend": "Friday dinner with friends, at home or out. Does not keep Shabbat. Saturday is beach and laundry."
    },
    "choice": 1,
    "choiceWhy": "Weeknights are when my friends are free. I always do the dishes before I sleep, even at 1:00."
  },
  {
    "id": "p02",
    "name": "Itay",
    "age": 26,
    "gender": "m",
    "area": "Old North",
    "rent": 4300,
    "moveIn": "2027-01",
    "smokes": false,
    "smokingOk": false,
    "pets": false,
    "petsOk": true,
    "kitchen": "happy",
    "ryan": {
      "bedtime": 23,
      "quiet": 0,
      "guests": 0,
      "dishes": 0,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 2,
      "guests": 3,
      "noise": 2,
      "space": 3
    },
    "day": {
      "morning": "Up at 6:30 for a run in Yarkon Park. Out to the office by 8:00.",
      "evening": "Home at 18:30. Cooks, reads, keeps the living room quiet and clear.",
      "night": "Lights out at 23:00. Uses earplugs if there is noise.",
      "kitchen": "Washes each dish right after using it. Wipes the counter every night.",
      "guests": "A friend over about once a month, usually for dinner. Done by 22:00.",
      "weekend": "Friday lunch at his parents' in Herzliya. Saturday hiking or cycling. Does not keep Shabbat."
    },
    "choice": 0,
    "choiceWhy": "I start work at 8:30. At 23:00 I want the flat quiet and the sink empty."
  },
  {
    "id": "p03",
    "name": "Shira",
    "age": 23,
    "gender": "f",
    "area": "Shapira",
    "rent": 2900,
    "moveIn": "2027-03",
    "smokes": false,
    "smokingOk": false,
    "pets": true,
    "petsOk": true,
    "kitchen": "need",
    "ryan": {
      "bedtime": 24,
      "quiet": 1,
      "guests": 1,
      "dishes": 2,
      "shabbat": 0
    },
    "oz": {
      "cleanliness": 7,
      "guests": 5,
      "noise": 5,
      "space": 6
    },
    "day": {
      "morning": "Up at 7:30, feeds the cat, out to university by 8:15.",
      "evening": "Studies at the living room table with a podcast on low. Books and notes stay on the table.",
      "night": "Bed around midnight.",
      "kitchen": "Kosher kitchen with separate meat and dairy. Dishes stack up for 2–3 days, then one big wash.",
      "guests": "Friends over once or twice a week, 2–3 people, usually until 23:00.",
      "weekend": "Keeps Shabbat at home: no music, no TV, phone off. Friday dinner with 4–6 friends, long and loud."
    },
    "choice": 2,
    "choiceWhy": "Good evenings don't happen often on weeknights. The dishes will still be there on Thursday."
  },
  {
    "id": "p04",
    "name": "Daniel",
    "age": 27,
    "gender": "m",
    "area": "City Center (Lev HaIr)",
    "rent": 4000,
    "moveIn": "2027-02",
    "smokes": false,
    "smokingOk": true,
    "pets": false,
    "petsOk": false,
    "kitchen": "happy",
    "ryan": {
      "bedtime": 24,
      "quiet": 1,
      "guests": 1,
      "dishes": 1,
      "shabbat": 1
    },
    "oz": {
      "cleanliness": 4,
      "guests": 5,
      "noise": 4,
      "space": 4
    },
    "day": {
      "morning": "Up at 7:45. Works from home 3 days a week at the living room table, laptop packed away after.",
      "evening": "Gym at 18:00, home by 19:30. Cooks dinner most nights, TV on after.",
      "night": "Bed around midnight. TV off by 23:30.",
      "kitchen": "Dishes go in the dishwasher after dinner, which runs every second day. Cleans the kitchen every Friday.",
      "guests": "Partner stays over 2 nights a week. Friends over about once a week.",
      "weekend": "Friday dinner at home, big cooking. Keeps some of Shabbat: no work, but phone and TV are on."
    },
    "choice": 1,
    "choiceWhy": "I'd let people stay, but the dishes go in the dishwasher before bed."
  },
  {
    "id": "p05",
    "name": "Maya",
    "age": 22,
    "gender": "f",
    "area": "Jaffa",
    "rent": 3000,
    "moveIn": "2027-01",
    "smokes": false,
    "smokingOk": true,
    "pets": true,
    "petsOk": true,
    "kitchen": "not",
    "ryan": {
      "bedtime": 26,
      "quiet": 2,
      "guests": 2,
      "dishes": 2,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 8,
      "guests": 9,
      "noise": 8,
      "space": 7
    },
    "day": {
      "morning": "Up at 10:00 most days. Walks the dog around Jaffa port.",
      "evening": "Works in a bar 4 nights a week. Back home around 02:00. Clothes and dog things around the living room.",
      "night": "Bed 02:00–03:00. On nights off, friends over and music until late.",
      "kitchen": "Dishes wait until the sink is full, then a big clean-up. Rarely cooks.",
      "guests": "Friends over most nights off, often 5 or more. Sometimes someone sleeps on the sofa.",
      "weekend": "Works Friday night. Saturday is sleep, beach and the dog. Does not keep Shabbat."
    },
    "choice": 2,
    "choiceWhy": "23:00 is early! I'd join them. Dishes are a tomorrow problem."
  },
  {
    "id": "p06",
    "name": "Yonatan",
    "age": 25,
    "gender": "m",
    "area": "Kerem HaTeimanim",
    "rent": 3800,
    "moveIn": "2027-03",
    "smokes": false,
    "smokingOk": false,
    "pets": false,
    "petsOk": false,
    "kitchen": "need",
    "ryan": {
      "bedtime": 24,
      "quiet": 1,
      "guests": 2,
      "dishes": 0,
      "shabbat": 1
    },
    "oz": {
      "cleanliness": 2,
      "guests": 7,
      "noise": 5,
      "space": 3
    },
    "day": {
      "morning": "Up at 7:00. Cycles to work by 8:30.",
      "evening": "Home at 18:00. Often cooks for whoever is around. Living room tidied before bed.",
      "night": "Bed around midnight.",
      "kitchen": "Kosher kitchen. Washes up right after every meal, including after guests.",
      "guests": "Friends over 3–4 times a week, often for dinner. Sometimes 8 or more people on Thursdays.",
      "weekend": "Friday dinner at home most weeks. Keeps part of Shabbat: no cooking, but goes to the beach."
    },
    "choice": 1,
    "choiceWhy": "Let them stay, it's fun. But I can't sleep with a dirty sink, so I wash up first."
  },
  {
    "id": "p07",
    "name": "Tamar",
    "age": 28,
    "gender": "f",
    "area": "Bavli",
    "rent": 4600,
    "moveIn": "2027-04",
    "smokes": false,
    "smokingOk": false,
    "pets": false,
    "petsOk": true,
    "kitchen": "happy",
    "ryan": {
      "bedtime": 22,
      "quiet": 0,
      "guests": 0,
      "dishes": 1,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 4,
      "guests": 2,
      "noise": 2,
      "space": 4
    },
    "day": {
      "morning": "Up at 5:45 for a 7:00 hospital shift, 4 days a week.",
      "evening": "Home at 16:00. Naps, then cooks. Quiet from early evening.",
      "night": "In bed by 22:00 and needs the flat quiet from then.",
      "kitchen": "Does the dishes once a day, in the evening. Deep-cleans the kitchen every two weeks.",
      "guests": "Rarely has people over. Prefers meeting friends out.",
      "weekend": "Works some Saturdays. Does not keep Shabbat. Friday morning market, then rest."
    },
    "choice": 0,
    "choiceWhy": "I'm up at 5:45. I'd ask kindly to wrap up, and wash up so the morning is easy."
  },
  {
    "id": "p08",
    "name": "Omer",
    "age": 21,
    "gender": "m",
    "area": "Ramat Aviv",
    "rent": 3100,
    "moveIn": "2027-02",
    "smokes": true,
    "smokingOk": true,
    "pets": false,
    "petsOk": true,
    "kitchen": "happy",
    "ryan": {
      "bedtime": 25,
      "quiet": 1,
      "guests": 1,
      "dishes": 2,
      "shabbat": 1
    },
    "oz": {
      "cleanliness": 7,
      "guests": 5,
      "noise": 5,
      "space": 8
    },
    "day": {
      "morning": "Up at 9:00 for classes at the university. Smokes at his bedroom window.",
      "evening": "Plays guitar or video games in the living room. Guitar, bike and game things spread around.",
      "night": "Bed around 01:00. Headphones on after midnight.",
      "kitchen": "Dishes wait 2–3 days. Cleans when asked.",
      "guests": "Study group over once or twice a week, 3–4 people.",
      "weekend": "Goes to his family in Be'er Sheva most Fridays for Friday dinner. Keeps part of Shabbat there. Back Saturday night."
    },
    "choice": 2,
    "choiceWhy": "I'd stay up with them. I'll get to the dishes in a day or two, honestly."
  },
  {
    "id": "p09",
    "name": "Lior",
    "age": 25,
    "gender": "f",
    "area": "Neve Tzedek",
    "rent": 5200,
    "moveIn": "2027-01",
    "smokes": false,
    "smokingOk": false,
    "pets": true,
    "petsOk": true,
    "kitchen": "need",
    "ryan": {
      "bedtime": 24,
      "quiet": 0,
      "guests": 1,
      "dishes": 0,
      "shabbat": 1
    },
    "oz": {
      "cleanliness": 2,
      "guests": 4,
      "noise": 3,
      "space": 2
    },
    "day": {
      "morning": "Up at 7:00. Yoga in the living room, then a 30-minute walk to the office. Has a cat.",
      "evening": "Home at 19:00. Quiet evenings: cooking, reading, a call with family. Nothing left out in the living room.",
      "night": "Bed around midnight.",
      "kitchen": "Kosher kitchen. Dishes washed and dried right after eating. Floors cleaned twice a week.",
      "guests": "One or two friends over once a week, usually for dinner, gone by 22:30.",
      "weekend": "Friday dinner with family in Jaffa. Keeps part of Shabbat: phone off, no work, but drives to the beach."
    },
    "choice": 0,
    "choiceWhy": "On a Tuesday? I'd wrap it up and wash the dishes. I like waking up to a clean kitchen."
  },
  {
    "id": "p10",
    "name": "Eden",
    "age": 23,
    "gender": "f",
    "area": "Yad Eliyahu",
    "rent": 2800,
    "moveIn": "2027-03",
    "smokes": false,
    "smokingOk": true,
    "pets": false,
    "petsOk": false,
    "kitchen": "need",
    "ryan": {
      "bedtime": 23,
      "quiet": 1,
      "guests": 2,
      "dishes": 1,
      "shabbat": 0
    },
    "oz": {
      "cleanliness": 5,
      "guests": 6,
      "noise": 5,
      "space": 5
    },
    "day": {
      "morning": "Up at 6:45. Works at a kindergarten from 7:30.",
      "evening": "Home at 15:00. Choir twice a week. Other evenings, friends over.",
      "night": "Bed at 23:00 on weeknights.",
      "kitchen": "Kosher kitchen. Dishes done every evening before bed.",
      "guests": "Friends over 3–4 times a week, mostly early evening, 2–5 people.",
      "weekend": "Keeps Shabbat: no phone, no electricity. Big Friday dinners with 6–10 friends, singing until late."
    },
    "choice": 1,
    "choiceWhy": "Friends are welcome to stay. I just wash up before I go to bed."
  },
  {
    "id": "p11",
    "name": "Amit",
    "age": 27,
    "gender": "m",
    "area": "Montefiore / Sarona",
    "rent": 4800,
    "moveIn": "2027-02",
    "smokes": false,
    "smokingOk": false,
    "pets": false,
    "petsOk": false,
    "kitchen": "not",
    "ryan": {
      "bedtime": 24,
      "quiet": 1,
      "guests": 1,
      "dishes": 0,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 3,
      "guests": 5,
      "noise": 4,
      "space": 2
    },
    "day": {
      "morning": "Up at 7:30. Leaves for the office at 8:15.",
      "evening": "Back at 20:00, often on calls in his room until 21:00. Keeps his things in his room; likes the living room empty.",
      "night": "Bed around midnight.",
      "kitchen": "Dishes go straight into the dishwasher. A cleaner comes every two weeks; would split the cost.",
      "guests": "Friends over about once a week, more on Thursdays.",
      "weekend": "Thursday night out. Does not keep Shabbat. Saturday cycling and brunch."
    },
    "choice": 1,
    "choiceWhy": "They can stay a bit. Dishes into the dishwasher now, takes two minutes."
  },
  {
    "id": "p12",
    "name": "Gal",
    "age": 24,
    "gender": "m",
    "area": "New North",
    "rent": 4100,
    "moveIn": "2027-04",
    "smokes": false,
    "smokingOk": true,
    "pets": true,
    "petsOk": true,
    "kitchen": "happy",
    "ryan": {
      "bedtime": 25,
      "quiet": 2,
      "guests": 1,
      "dishes": 1,
      "shabbat": 2
    },
    "oz": {
      "cleanliness": 5,
      "guests": 5,
      "noise": 8,
      "space": 6
    },
    "day": {
      "morning": "Up at 9:30. Walks the dog in Yarkon Park.",
      "evening": "Makes music in his room most evenings, through speakers. Some gear ends up in the living room.",
      "night": "Bed around 01:00. Headphones after 23:00.",
      "kitchen": "Dishes done the same day, usually late at night.",
      "guests": "A friend or two over to record, about twice a week.",
      "weekend": "Plays gigs on Thursday or Friday nights. Does not keep Shabbat."
    },
    "choice": 1,
    "choiceWhy": "I'd keep the evening going, then wash up at the end. I'm up late anyway."
  }
];
