export const DIFFS = {
  easy: { key: 'easy', name: 'APPRENTICE', blurb: 'Bones fall slowly. 5 spare bones. Glue lasts longer.', spares: 5, glueUse: 0.65, fly: 1.45, sus: 0.6, heroAtk: 1.25, heroCrack: 0.75, kingCrack: 0.85, hp: 0.85 },
  normal: { key: 'normal', name: 'MINION', blurb: 'The way the King likes it. 3 spare bones.', spares: 3, fly: 1.3, sus: 0.85, heroAtk: 1, heroCrack: 1, kingCrack: 1, hp: 1.1 },
  hard: { key: 'hard', name: 'ROYAL PHYSICIAN', blurb: 'Fast bones, sharp hero. 2 spare bones.', spares: 2, fly: 0.95, sus: 1.45, heroAtk: 0.8, heroCrack: 1.3, kingCrack: 1.15, hp: 1.25 },
};

// Each round the hero comes back with a new title and a new trick.
export const ROUNDS = [
  { title: 'the Brave', hp: 130, atk: 3.4, crack: 0.45, look: [8, 11], intro: 'Your reign ends today, old man!', king: 'STAND BACK, MINION. I NEED NO HELP.' },
  { title: 'the Braver', hp: 140, atk: 3.0, crack: 0.5, look: [7, 10], intro: "I'm BACK. I've been doing push-ups.", king: 'YOU AGAIN. HOW ADORABLE.' },
  { title: 'and His Squire', hp: 155, atk: 2.8, crack: 0.55, look: [7, 10], squire: true, intro: 'I brought a friend. He notices things.', king: 'BRING AN ARMY. I CRUSHED ARMIES.' },
  { title: 'Who Read A Book About You', hp: 165, atk: 2.6, crack: 0.6, look: [6.5, 9], power: true, intro: "Chapter Four: 'The Dark Lord's Weak Points.'", king: 'LIES. I HAVE NO WEAK POINTS.' },
  { title: 'and His Bard', hp: 175, atk: 2.5, crack: 0.62, look: [6.5, 9], bard: true, intro: 'Every hero needs a song. Hit it, Pip!', king: 'I HATE MUSIC.' },
  { title: 'the Twice-Annoyed', hp: 185, atk: 2.3, crack: 0.66, look: [6, 8.5], squire: true, power: true, intro: 'Five times. FIVE. This time I win.', king: 'YOU SAID THAT LAST TUESDAY.' },
  { title: 'of the Mirror Shield', hp: 195, atk: 2.2, crack: 0.7, look: [5.5, 8], mirror: true, power: true, intro: 'This shield shows me what is BEHIND you.', king: 'ONLY MY MAGNIFICENT CAPE.' },
  { title: 'the Final (Again)', hp: 210, atk: 2.0, crack: 0.75, look: [5.5, 8], squire: true, bard: true, mirror: true, power: true, intro: 'Last time. I promised my mum.', king: 'COME, THEN. MINION... STAY CLOSE.' },
];
export function roundDef(n) {
  if (n <= ROUNDS.length) return ROUNDS[n - 1];
  const k = n - ROUNDS.length;
  const endless = ['the Sequel', 'the Unstoppable', 'Who Has No Other Hobbies', 'the Inevitable', 'the Remastered', 'Who Should Really Go Home'];
  return { title: endless[(k - 1) % endless.length], hp: Math.round(210 * Math.pow(1.12, k)), atk: Math.max(1.4, 2.0 - k * 0.08), crack: 0.75 + k * 0.05, look: [5, 7.5], squire: true, bard: true, mirror: true, power: true, intro: pick(['Did you think I was done?', 'Round ' + n + '. I brought snacks.', 'My therapist says I should stop. NO.']), king: 'AGAIN?!' };
}

export const ATTACKS = [
  { key: 'roar', name: 'ROAR', keys: ['Digit1', 'KeyJ', 'Numpad1'], label: '1', dmg: 5, bone: 'JAW', desc: 'stuns the hero' },
  { key: 'swing', name: 'SWING', keys: ['Digit2', 'KeyK', 'Numpad2'], label: '2', dmg: 10, bone: 'ARM', desc: 'solid hit' },
  { key: 'stomp', name: 'STOMP', keys: ['Digit3', 'KeyL', 'Numpad3'], label: '3', dmg: 16, bone: 'LEGS', desc: 'big hit' },
];

export const CARDS = [
  { id: 'calcium', n: 'Calcium Smoothie', t: 'Every bone takes one more crack before it snaps.', icon: 'Ca', c: '#f4f0ea', max: 2 },
  { id: 'glue', n: 'Stickier Glue', t: 'Every glue dab fixes 50% more. +30% glue pot.', icon: 'G', c: '#5fd35a', max: 3 },
  { id: 'femur', n: 'Spare Femur', t: '+2 spare bones in the chest.', icon: '+2', c: '#fff1d6' },
  { id: 'cape', n: 'Bigger Cape', t: 'Your hiding circle is 40% wider.', icon: 'C', c: '#8a3ad0', max: 2 },
  { id: 'sneakers', n: 'Imp Sneakers', t: 'Run 20% faster. Dash recharges sooner.', icon: '>>', c: '#3d7bff', max: 2 },
  { id: 'magnet', n: 'Bone Magnet', t: 'Catch falling bones from twice as far.', icon: 'U', c: '#aaaacc', max: 1 },
  { id: 'molasses', n: 'Slow Gravity Hex', t: 'Snapped bones fall 25% slower.', icon: '~', c: '#4ad0c8', max: 2 },
  { id: 'pep', n: 'Pep Talk', t: 'The King hits 35% harder. (He also cracks 15% more.)', icon: '!', c: '#e0383a', max: 2 },
  { id: 'ears', n: 'Ear Trumpet', t: 'ROAR stuns the hero twice as long.', icon: '))', c: '#ffc23a', max: 1 },
  { id: 'marrow', n: 'Fresh Marrow', t: 'All cracks healed. Suspicion starts at zero.', icon: '*', c: '#ffd9d4' },
  { id: 'nap', n: 'Royal Nap', t: 'The King starts each round with full glue... and you get a bigger pot.', icon: 'z', c: '#9ab0ff', max: 2 },
];

export function pick(a, r = Math.random) { return a[Math.floor(r() * a.length)]; }

export const LINES = {
  kingAttack: {
    roar: ['RAAAAAGH!', 'TREMBLE, WORM!', 'HEAR MY VOICE!', 'KNEEL!', 'BOO!'],
    swing: ['BEHOLD MY WRATH!', 'IN MY DAY WE SWUNG HARDER!', 'FEEL NINE CENTURIES OF RAGE!', 'TAKE THAT!', 'HAVE AT THEE!'],
    stomp: ['THE EARTH OBEYS ME!', 'STOMP!', 'MY KNEES ARE FINE!', 'FEEL THE GROUND SHAKE!'],
  },
  kingSelf: ['I NEED NO ADVICE!', 'I SHALL DECIDE MYSELF.', 'WHISPER FASTER, MINION.', 'WHAT? FINE. THIS ONE.'],
  kingPop: ['I MEANT TO DO THAT.', '...as I was saying.', 'A MERE FLESH WOUND.', 'Did you see that? No? GOOD.', 'TRICK OF THE LIGHT.', 'All part of the plan.'],
  kingSnap: { arm: ['...BEHOLD! MY OTHER ARM!', 'A FLESH WOUND.', 'MINION. FIX. NOW.', 'I AM... STRETCHING.'], leg: ['I SHALL KNEEL. ON PURPOSE.', 'I PREFER TO HOP.', 'MINION! THE LEG!'], head: ['mmf mmmf!', 'MMF MMMF MMMF!'] },
  kingSpare: { head: 'I FEEL... SEASONAL.', arm: 'IT IS A CANDLE OF DOOM.', leg: 'THIS LEG IS... ANTIQUE.' },
  kingCatchHead: 'Minion. Report.',
  kingCatch: ['Smooth, minion.', 'NOBODY SAW THAT.', 'Good catch. Do not tell anyone.'],
  minionSnap: { arm: 'MY LIEGE! YOUR ARM!', leg: 'MY LIEGE! YOUR LEG!', head: 'MY LIEGE! YOUR... EVERYTHING!' },
  minionCover: ['Nothing to see here!', 'Look at this lovely cape!', 'Ta-daaa!', 'Behold! Curtains!'],
  heroLook: ['Hmm?', 'Wait...', 'Hold on.', 'What was that?'],
  heroSees: { missing: ['Is he... missing an ARM?', 'Count his limbs...', 'Something is off.'], floor: ['Is that a bone on the floor?', "Whose femur is that?"], crack: ['Is he... cracking?', 'Did his elbow just creak?'], spare_arm: ['Is that a CANDLESTICK?', 'Why is his arm on FIRE?'], spare_head: ['Is his head a PUMPKIN?', 'Does his head smell of... soup?'], spare_leg: ['Is he standing on a CHAIR LEG?', 'Is that leg... furniture?'] },
  heroBlocked: ['A cape? Cowardly.', 'I can\'t see! Unfair!', 'Move, little goblin!', 'Nice cape, actually.'],
  heroHit: ['Ow.', 'Oof!', 'Lucky shot!', 'My hair!', 'That one counted.'],
  heroAttack: ['HYAH!', 'TAKE THIS!', 'For the kingdom!', 'HUP!'],
  heroPower: ['WEAK POINT: THE {B}!', "Page 40: aim for the {B}!", 'THE BOOK SAYS: {B}!'],
  heroStun: ['MY EARS!', 'Too... loud...', 'AAAH my eardrums!'],
  heroFlee: ["I'll be back... STRONGER!", 'This is not over!', 'I need a snack.', 'Next time, old man!'],
  heroNoticed: 'THE KING IS... HELD TOGETHER WITH GLUE?!',
  kingWin: ['AND STAY OUT! ...minion, my back.', 'VICTORY! ...someone fetch my hip.', 'HA! ...is my jaw on straight?'],
  squirePoint: ['SIR! HIS {B}!', 'Sir, look at his {B}!', 'SIR! SIR! THE {B}!'],
  squireBonk: ['Ow! Sir, the goblin pushed me!', 'I saw nothing! I saw STARS!'],
  bardVerse: ['♪ The King has bones like biscuits... ♪', '♪ Oh his elbow, it goes CRUNCH... ♪', '♪ Nine hundred years of brittle... ♪', '♪ Hold together, Dark Lord, hold... ♪'],
  bardBonk: ['My LUTE!', 'Critics everywhere!'],
  mirror: ['Mirror, mirror, show me...', 'My shield sees ALL!'],
  shatter: { arm: 'The arm SHATTERED! Grab a spare from the chest!', leg: 'The leg SHATTERED! Grab a spare from the chest!', head: 'The head SHATTERED! Grab a spare from the chest!' },
};

// lines voiced for the trailer only (same King voice)
export const FILM_LINES = { king: ['For nine hundred years, I have defeated every hero. Myself.'] };
