// Oz's idea: four scenes, 8 levels each, drawn as inline SVG line drawings.
// Same room at every level; one thing increases. Edit captions here.
// To use image files instead of these drawings, see scenes/config.js.
import { SCENE_FILES, SCENE_IMAGE_VERSION } from './scenes/config.js';

export const SCENES = {
  cleanliness: {
    title: 'The shared kitchen',
    captions: [
      'One cup left on the counter.',
      'A few cups out, a plate in the sink.',
      'Last night’s plates in the sink, some crumbs.',
      'A dirty pan on the stove, a bowl, more crumbs.',
      'Two days of dishes, a full rubbish bag.',
      'The sink is full. Pizza box, rubbish bag split open.',
      'Dishes piled high, rubbish on the floor.',
      'A week of dishes, rubbish everywhere, flies.'
    ]
  },
  guests: {
    title: 'Your flatmate’s friends, on a weeknight',
    captions: [
      'Tuesday 19:00. One friend over.',
      'Tuesday 20:00. Two friends over.',
      'Tuesday 21:00. Three friends over.',
      'Tuesday 22:00. Four friends over.',
      'Tuesday 23:00. Five friends over.',
      'Tuesday 00:00. Six friends over.',
      'Tuesday 01:00. Eight friends over.',
      'Tuesday 02:00. Ten friends over.'
    ]
  },
  noise: {
    title: 'Noise from your flatmate’s room, while you are in bed',
    captions: [
      '21:00. Quiet talking next door.',
      '22:00. A TV on next door.',
      '22:30. TV loud enough to follow the show.',
      '23:00. Music, you can hear the beat.',
      '23:30. Music, you can hear the words.',
      '00:00. Loud music and laughing.',
      '00:30. Party music, the wall hums.',
      '01:00. Very loud party music.'
    ]
  },
  space: {
    title: 'Your flatmate’s things in the shared living room',
    captions: [
      'A jacket on the chair.',
      'A jacket on the chair, shoes by the door.',
      'A bag left on the sofa, shoes by the door.',
      'A laptop and papers on the table, a bag on the sofa.',
      'A drying rack of clothes, laptop and bag still out.',
      'Boxes stacked on the floor, drying rack still up.',
      'A bike on the wall, clothes on the sofa, boxes.',
      'Their things on every surface and the floor.'
    ]
  }
};

export function sceneCaption(topic, level) {
  return SCENES[topic].captions[level - 1];
}

export function sceneAlt(topic, level) {
  return `${SCENES[topic].title}, level ${level} of 8. ${sceneCaption(topic, level)}`;
}

const W = '#fff';

function wrap(inner, alt) {
  return (
    `<svg class="scene" viewBox="0 0 320 220" role="img" aria-label="${alt.replace(/"/g, '&quot;')}" xmlns="http://www.w3.org/2000/svg">` +
    `<g fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`
  );
}

const text = (x, y, s, size = 16) =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="#000" stroke="none" font-family="sans-serif">${s}</text>`;
const dot = (x, y, r = 1.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000" stroke="none"/>`;

// Deterministic pseudo-random positions so every render is identical.
function seq(seed) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

// ---------- Kitchen ----------
function cup(x, y = 120) {
  return `<g transform="translate(${x},${y}) scale(1.5)"><path d="M0,-16 h12 v14 q0,2 -2,2 h-8 q-2,0 -2,-2 z" fill="${W}" stroke-width="1.4"/><path d="M12,-12 q5,0 5,4 q0,4 -5,4" stroke-width="1.4"/></g>`;
}
function plateUp(x, y) {
  // a plate standing on edge, seen side-on
  return `<ellipse cx="${x}" cy="${y - 4}" rx="5" ry="19" fill="${W}"/>`;
}
function plateFlat(x, y, w = 34) {
  return `<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="3" fill="${W}"/>`;
}
function bag(x, open) {
  const top = open
    ? `<path d="M${x + 6},150 l-4,-10 M${x + 16},148 l2,-12 h8 v6 M${x + 26},150 l6,-8"/>`
    : `<path d="M${x + 12},150 l-4,-8 M${x + 18},150 l4,-8"/>`;
  return `<path d="M${x},205 q-4,-30 6,-52 h24 q10,22 6,52 z" fill="${W}"/>${top}`;
}
function fly(x, y) {
  return `${dot(x, y, 2)}<ellipse cx="${x - 3}" cy="${y - 4}" rx="3" ry="2"/><ellipse cx="${x + 3}" cy="${y - 4}" rx="3" ry="2"/>`;
}
function crumple(x, y) {
  return `<path d="M${x},${y} l5,-7 l6,3 l4,-4 l3,8 z" fill="${W}"/>`;
}

function kitchen(level) {
  const r = seq(7);
  let s = '';
  // room
  s += '<path d="M0,205 H320"/>';
  s += '<rect x="10" y="12" width="120" height="48"/><path d="M70,12 V60 M64,50 h-6 M76,50 h6"/>';
  s += '<rect x="190" y="12" width="110" height="68"/><path d="M245,12 V80 M190,46 H300"/>';
  // cabinets + counter
  s += '<rect x="10" y="128" width="300" height="70"/><path d="M85,128 V198 M160,128 V198 M235,128 V198"/>';
  s += '<path d="M78,150 v10 M92,150 v10 M228,150 v10 M242,150 v10"/>';
  s += '<rect x="0" y="120" width="320" height="8" fill="' + W + '"/>';
  // stove burners
  s += '<path d="M24,120 h32 M66,120 h32"/>';
  // sink basin + tap
  s += '<path d="M175,128 l4,14 h66 l4,-14" fill="' + W + '"/><path d="M212,120 V96 h16 v6"/>';

  if (level >= 1) s += cup(112);
  if (level >= 2) s += cup(138) + cup(280) + plateUp(195, 114);
  if (level >= 3) {
    s += plateUp(203, 112) + plateUp(211, 114) + plateUp(219, 112);
    for (let i = 0; i < 6; i++) s += dot(100 + r() * 70, 117 + r() * 2, 2.2);
  }
  if (level >= 4) {
    s += '<path d="M22,118 q18,8 36,0 v-8 h-36 z" fill="' + W + '"/><path d="M58,112 h26"/><path d="M30,114 q8,-4 14,0 q6,3 10,-1"/>';
    s += '<path d="M150,104 q0,16 15,16 q15,0 15,-16 z" fill="' + W + '"/>';
    for (let i = 0; i < 8; i++) s += dot(90 + r() * 90, 116 + r() * 3, 2.2);
  }
  if (level >= 5) {
    s += plateFlat(268, 116) + plateFlat(268, 110) + plateFlat(268, 104) + plateFlat(268, 98);
    s += cup(248) + cup(296);
    s += bag(262, false);
  }
  if (level >= 6) {
    s += '<path d="M226,120 v-30 h22 v30" fill="' + W + '"/><path d="M230,96 h14 M230,104 h14"/>';
    s += plateUp(188, 108) + plateUp(197, 104) + plateUp(206, 106);
    s += '<path d="M66,118 l60,0 l0,-8 l-60,0 z" fill="' + W + '"/><path d="M70,110 l52,-14 l4,14"/>';
    s += bag(18, true);
    for (let i = 0; i < 12; i++) s += dot(10 + r() * 300, 117 + r() * 3, 2.2);
  }
  if (level >= 7) {
    for (let i = 0; i < 5; i++) s += plateFlat(268, 92 - i * 6);
    s += plateFlat(140, 116) + plateFlat(140, 110) + plateFlat(140, 104);
    for (let i = 0; i < 6; i++) s += crumple(60 + i * 34 + r() * 10, 205);
    s += '<rect x="120" y="190" width="10" height="15" fill="' + W + '"/>';
    s += '<ellipse cx="45" cy="165" rx="10" ry="5"/><ellipse cx="200" cy="175" rx="12" ry="5"/>';
  }
  if (level >= 8) {
    s += bag(62, true) + bag(222, true);
    s += cup(150, 205) + cup(170, 205);
    for (let i = 0; i < 7; i++) s += fly(30 + r() * 270, 22 + r() * 80);
    for (let i = 0; i < 5; i++) s += crumple(100 + r() * 180, 200 + r() * 5);
    s += '<path d="M72,118 q18,8 36,0 v-8 h-36 z" fill="' + W + '"/>';
  }
  return s;
}

// ---------- Living room with guests ----------
function standing(x, y = 205) {
  return `<circle cx="${x}" cy="${y - 66}" r="9" fill="${W}"/><path d="M${x},${y - 57} V${y - 26} M${x},${y - 26} l-8,26 M${x},${y - 26} l8,26 M${x},${y - 48} l-11,14 M${x},${y - 48} l11,14"/>`;
}
function seated(x) {
  return `<circle cx="${x}" cy="${110}" r="9" fill="${W}"/><path d="M${x},119 V152 h-16 v26 M${x},128 l-12,14 M${x},128 l12,14"/>`;
}
function floorSit(x) {
  return `<circle cx="${x}" cy="168" r="9" fill="${W}"/><path d="M${x},177 V200 M${x},200 h-16 M${x},200 h16 M${x},184 l-10,10 M${x},184 l10,10"/>`;
}

function livingGuests(level) {
  const people = [1, 2, 3, 4, 5, 6, 8, 10][level - 1];
  const times = ['19:00', '20:00', '21:00', '22:00', '23:00', '00:00', '01:00', '02:00'];
  let s = '<path d="M0,205 H320"/>';
  // window with sky
  s += '<rect x="14" y="14" width="74" height="56"/><path d="M51,14 V70"/>';
  if (level >= 4) s += '<path d="M30,26 a9,9 0 1 0 10,14 a7,7 0 1 1 -10,-14 z" fill="#000"/>';
  if (level >= 6) s += dot(66, 28) + dot(78, 46) + dot(60, 56);
  // clock
  s += '<rect x="216" y="14" width="92" height="32"/>' + text(262, 36, 'Tue ' + times[level - 1], 17);
  // sofa
  s += '<rect x="96" y="118" width="128" height="36" rx="4"/><rect x="90" y="150" width="140" height="28" rx="4"/>';
  s += '<path d="M96,178 v8 M224,178 v8"/>';
  const slots = [
    () => seated(160), () => seated(120), () => seated(200),
    () => standing(30), () => standing(290), () => standing(58),
    () => standing(262), () => standing(86), () => standing(234), () => floorSit(160)
  ];
  for (let i = 0; i < people; i++) s += slots[i]();
  return s;
}

// ---------- Noise ----------
function noise(level) {
  const times = ['21:00', '22:00', '22:30', '23:00', '23:30', '00:00', '00:30', '01:00'];
  let s = '<path d="M0,205 H320"/>';
  // wall between rooms
  s += '<path d="M176,8 V205 M184,8 V205"/>';
  s += text(88, 200, 'You', 13) + text(252, 200, 'Flatmate', 13);
  // your bed and you
  s += '<path d="M12,126 V186 M12,156 H164 V186 M12,170 H164"/>';
  s += '<ellipse cx="36" cy="148" rx="16" ry="7" fill="' + W + '"/>';
  s += '<circle cx="42" cy="140" r="9" fill="' + W + '"/>';
  s += '<path d="M54,146 q50,-14 106,6 v4 H54 z" fill="' + W + '"/>';
  if (level <= 3) s += '<path d="M38,140 h4 M45,140 h3"/>' + text(64, 118, 'z', 14) + text(76, 104, 'z', 18);
  else s += dot(40, 139) + dot(46, 139);
  // clock
  s += '<rect x="10" y="14" width="68" height="30"/>' + text(44, 35, times[level - 1], 17);
  // speaker / TV in the next room
  const w = 16 + level * 5;
  const h = Math.round(w * 1.5);
  const cx = 262;
  const top = 170 - h;
  s += `<rect x="${cx - w / 2}" y="${top}" width="${w}" height="${h}" fill="${W}"/>`;
  s += `<circle cx="${cx}" cy="${top + h * 0.33}" r="${w * 0.18}"/><circle cx="${cx}" cy="${top + h * 0.7}" r="${w * 0.3}"/>`;
  s += `<path d="M${cx - w / 2 + 4},170 v8 M${cx + w / 2 - 4},170 v8"/>`;
  // sound waves travelling left, through the wall
  const cy = top + h * 0.5;
  for (let i = 1; i <= level + 1; i++) {
    const rad = w / 2 + 8 + i * 15;
    const a = 0.55;
    const x1 = cx - rad * Math.cos(a);
    const y1 = cy - rad * Math.sin(a);
    const y2 = cy + rad * Math.sin(a);
    s += `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} A${rad},${rad} 0 0 0 ${x1.toFixed(1)},${y2.toFixed(1)}" stroke-width="${level >= 6 ? 3 : 2}"/>`;
  }
  // music notes from level 4
  const notes = [[150, 70], [110, 84], [205, 40], [96, 60], [130, 100], [300, 30], [110, 34], [150, 30], [76, 92], [130, 52]];
  const n = level < 4 ? 0 : (level - 3) * 2;
  for (let i = 0; i < n; i++) {
    const [x, y] = notes[i];
    s += `<ellipse cx="${x}" cy="${y}" rx="5" ry="4" fill="#000" stroke="none"/><path d="M${x + 4},${y} V${y - 18} l8,4"/>`;
  }
  return s;
}

// ---------- Shared living room, belongings ----------
function shirt(x, y) {
  return `<path d="M${x},${y} l8,-6 h8 l8,6 l-4,6 l-3,-2 v14 h-10 v-14 l-3,2 z" fill="${W}"/>`;
}
function shoes(x) {
  return `<path d="M${x},205 v-7 h8 l8,4 v3 z M${x + 20},205 v-7 h8 l8,4 v3 z" fill="${W}"/>`;
}
function box(x, y, w, h) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${W}"/><path d="M${x + w / 2},${y} v8"/>`;
}

function livingSpace(level) {
  let s = '<path d="M0,205 H320"/>';
  // window, door
  s += '<rect x="16" y="16" width="62" height="50"/><path d="M47,16 V66"/>';
  s += '<rect x="272" y="56" width="40" height="149"/><circle cx="280" cy="134" r="2"/>';
  // chair
  s += '<path d="M18,120 V205 M18,165 H56 V205 M18,120 h6 V165"/>';
  // sofa
  s += '<rect x="96" y="118" width="120" height="36" rx="4"/><rect x="90" y="150" width="132" height="26" rx="4"/><path d="M96,176 v8 M216,176 v8"/>';
  // coffee table
  s += '<rect x="118" y="182" width="76" height="6" fill="' + W + '"/><path d="M124,188 V205 M188,188 V205"/>';

  if (level >= 1) s += '<path d="M18,122 l-6,30 h14 l4,-26 z" fill="' + W + '"/><path d="M12,152 l-4,12 M26,152 l2,12"/>';
  if (level >= 2) s += shoes(232);
  if (level >= 3) s += '<path d="M180,150 v-18 h26 v18 z" fill="' + W + '"/><path d="M184,132 q9,-12 18,0"/>';
  if (level >= 4) {
    s += '<path d="M132,182 l6,-16 h24 l-4,16 z" fill="' + W + '"/>';
    s += '<path d="M166,182 h22 M170,179 h18 M168,176 h16" />';
  }
  if (level >= 5) {
    s += '<path d="M228,130 L248,205 M268,130 L248,205 M226,130 H270 M232,150 H264" />';
    s += '<path d="M236,130 v18 h8 v-18 M252,130 v24 h10 v-24 M240,150 v10 h8 v-10" fill="' + W + '"/>';
  }
  if (level >= 6) s += box(62, 178, 32, 27) + box(64, 152, 28, 26) + box(68, 132, 22, 20);
  if (level >= 7) {
    s += '<circle cx="124" cy="68" r="18"/><circle cx="190" cy="68" r="18"/><path d="M124,68 l18,-26 h30 l18,26 M142,42 l14,26 l16,-26 M136,36 h12 M172,42 l4,-8 h8"/>';
    s += shirt(110, 140) + shirt(150, 142);
  }
  if (level >= 8) {
    s += '<path d="M192,205 q8,-16 22,-12 q10,-8 22,4 q10,0 10,8 z" fill="' + W + '"/>';
    s += '<path d="M96,205 q6,-12 16,-8 q8,-6 14,6 z" fill="' + W + '"/>';
    s += '<ellipse cx="262" cy="104" rx="10" ry="14" fill="' + W + '"/><path d="M262,90 V40 M258,40 h8"/>';
    s += shirt(86, 100) + '<path d="M140,162 h14 v-8 h-14 z M196,170 h10 v-12 h-10 z" fill="' + W + '"/>';
    s += '<path d="M30,205 v-12 h14 v12 M200,82 h20 v20 h-20 z" fill="' + W + '"/>';
  }
  return s;
}

const DRAW = { cleanliness: kitchen, guests: livingGuests, noise, space: livingSpace };

export function sceneSVG(topic, level) {
  if (level > 8) level = 8;
  return wrap(DRAW[topic](level), sceneAlt(topic, level));
}

// The picture for one scene: an image file if that topic is switched to files
// in scenes/config.js, otherwise the built-in drawing. Both fill a 4:3 frame.
export function sceneImagePath(topic, level) {
  const ext = SCENE_FILES[topic];
  return ext ? `scenes/${topic}-${Math.min(level, 8)}.${ext}?v=${SCENE_IMAGE_VERSION}` : null;
}

export function sceneHTML(topic, level) {
  const lv = Math.min(level, 8);
  const src = sceneImagePath(topic, lv);
  const alt = sceneAlt(topic, lv).replace(/"/g, '&quot;');
  const inner = src
    ? `<img class="scene" src="${src}" alt="${alt}" width="1600" height="1200" decoding="async" draggable="false">`
    : sceneSVG(topic, lv);
  return `<div class="scene-frame">${inner}</div>`;
}
