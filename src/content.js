export const DIFFS = {
  easy: { key: 'easy', name: 'APPRENTICE', blurb: 'Bones fall slowly. 5 spare bones for the run. A sleepy hero.', spares: 5, fly: 1.45, sus: 0.6, heroAtk: 1.25, heroCrack: 0.75, kingCrack: 0.85, hp: 0.85, sweep: 0.8 },
  normal: { key: 'normal', name: 'MINION', blurb: 'The way the King likes it. 4 spare bones for the run.', spares: 4, fly: 1.38, sus: 0.85, heroAtk: 1, heroCrack: 1, kingCrack: 1, hp: 1.0, sweep: 1 },
  hard: { key: 'hard', name: 'ROYAL PHYSICIAN', blurb: 'Fast bones, sharp eyes. 2 spare bones for the run.', spares: 2, fly: 0.95, sus: 1.25, heroAtk: 0.85, heroCrack: 1.2, kingCrack: 1.1, hp: 1.0, sweep: 1.2 },
};

// Each round the hero comes back with a new title and a new trick.
// sweep: how fast his gaze crosses the room (radians a second), cone: half-width of his gaze
export const ROUNDS = [
  { name: 'Sir Brannoc the Brave', armor: 0x3d7bff, cape: 0xe03a5a, hp: 115, atk: 3.6, crack: 0.42, sweep: 0.42, cone: 0.24, coneAt: 14, intro: 'Your reign ends today, old man!', king: 'STAND BACK, MINION. I NEED NO HELP.' },
  { name: 'Sir Brannoc the Braver', armor: 0x3d7bff, cape: 0xe03a5a, hp: 140, atk: 3.1, crack: 0.5, sweep: 0.55, cone: 0.27, intro: "I'm BACK. I've been doing push-ups.", king: 'YOU AGAIN. HOW ADORABLE.' },
  { name: 'Sir Percy and His Squire', armor: 0x3aa05a, cape: 0xf2d23a, hp: 195, atk: 2.9, crack: 0.55, sweep: 0.58, cone: 0.28, squire: true, intro: 'I brought a friend. He notices things.', king: 'BRING AN ARMY. I CRUSHED ARMIES.', look: 'His squire watches YOU' },
  { name: 'Garrick, Who Read A Book About You', armor: 0x8a5ad0, cape: 0x3ad0c8, hp: 225, atk: 2.7, crack: 0.58, sweep: 0.85, cone: 0.2, power: true, intro: "Chapter Four: 'The Dark Lord's Weak Points.'", king: 'LIES. I HAVE NO WEAK POINTS.', look: 'A narrow gaze that sweeps fast' },
  { name: 'Lord Fenwick and His Bard', armor: 0xd08a2a, cape: 0x8a3ad0, hp: 240, atk: 2.6, crack: 0.6, sweep: 0.5, cone: 0.33, bard: true, intro: 'Every hero needs a song. Hit it, Pip!', king: 'I HATE MUSIC.', look: 'A wide, slow gaze, wider while the bard sings' },
  { name: 'Nim the Rogue', armor: 0x4a4a5a, cape: 0x2a2a3a, hp: 265, atk: 2.4, crack: 0.63, sweep: 0.6, cone: 0.27, jumpy: true, power: true, intro: "Don't mind me. Just looking around.", king: 'A THIEF? IN MY HALL?', look: 'His eyes dart: the gaze jumps' },
  { name: 'Sir Ulric of the Mirror Shield', armor: 0xc8d8e8, cape: 0x3a6ad0, hp: 280, atk: 2.3, crack: 0.65, sweep: 0.6, cone: 0.27, mirror: true, power: true, intro: 'This shield shows me what is BEHIND you.', king: 'ONLY MY MAGNIFICENT CAPE.', look: 'A mirror shield: a second gaze behind him' },
  { name: 'Sir Brannoc, Back for the Final', armor: 0x3d7bff, cape: 0xe03a5a, hp: 300, atk: 2.2, crack: 0.66, sweep: 0.62, cone: 0.28, squire: true, bard: true, mirror: true, power: true, intro: 'Last time. I promised my mum.', king: 'COME, THEN. MINION... STAY CLOSE.', look: 'He brought everyone' },
];
export function roundDef(n) {
  if (n <= ROUNDS.length) return ROUNDS[n - 1];
  const k = n - ROUNDS.length;
  const endless = ['Sir Brannoc the Sequel', 'Sir Brannoc the Unstoppable', 'Sir Brannoc, Who Has No Other Hobbies', 'Sir Brannoc the Inevitable', 'Sir Brannoc the Remastered', 'Sir Brannoc, Who Should Really Go Home'];
  return { name: endless[(k - 1) % endless.length], armor: 0x3d7bff, cape: 0xe03a5a, hp: Math.round(300 * Math.pow(1.12, k)), atk: Math.max(1.5, 2.1 - k * 0.07), crack: 0.7 + k * 0.04, sweep: Math.min(0.9, 0.64 + k * 0.03), cone: 0.29, squire: true, bard: true, mirror: true, power: true, jumpy: k % 2 === 1, intro: pick(['Did you think I was done?', 'Round ' + n + '. I brought snacks.', 'My therapist says I should stop. NO.']), king: 'AGAIN?!' };
}

// the King picks his own attacks now; each cracks a different bone
export const ATTACKS = [
  { key: 'roar', name: 'ROAR', dmg: 5, bone: 'JAW' },
  { key: 'swing', name: 'SWING', dmg: 10, bone: 'ARM' },
  { key: 'stomp', name: 'STOMP', dmg: 16, bone: 'LEGS' },
];

// relics change the King's body (and how you play); boosts are plain help
export const CARDS = [
  { id: 'boomerang', relic: true, n: 'Boomerang Arm', t: 'Every 10 s the King THROWS his arm at the hero. Catch it on the way back.', c: '#ff9a3a', max: 1 },
  { id: 'skull', relic: true, n: 'Skull Cannon', t: 'Your throws hit twice as hard. Throw his SKULL: four times, and a long stun.', c: '#f4f0ea', max: 1 },
  { id: 'ribs', relic: true, n: 'Rib Cage', t: 'A hero who lunges gets stuck in the King\'s ribs for 3 s. He can\'t look.', c: '#e8dcc0', max: 1 },
  { id: 'night', relic: true, n: 'Cape of Night', t: 'The throne room goes dark. His gaze is 40% narrower.', c: '#5a3ad0', max: 1 },
  { id: 'golem', relic: true, n: 'Calcium Golem', t: 'A little golem of spare bones catches a bone you cannot reach, then rests 12 s.', c: '#c8b8a0', max: 1 },
  { id: 'ricochet', relic: true, n: 'Ricochet', t: 'A thrown bone bounces off the hero and flies back into your hands.', c: '#3dd0ff', max: 1 },
  { id: 'hot', relic: true, n: 'Hot Bones', t: 'Thrown bones set the hero\'s hair on fire.', c: '#ff4a2a', max: 1 },
  { id: 'femur', n: 'Spare Femur', t: '+2 spare bones.', c: '#fff1d6' },
  { id: 'sneakers', n: 'Imp Sneakers', t: 'Run 20% faster.', c: '#3d7bff', max: 2 },
  { id: 'magnet', n: 'Bone Magnet', t: 'Catch falling bones from twice as far.', c: '#aaaacc', max: 1 },
  { id: 'molasses', n: 'Slow Gravity Hex', t: 'Bones fall 20% slower.', c: '#4ad0c8', max: 2 },
  { id: 'calcium', n: 'Calcium Smoothie', t: 'Every bone takes one more crack before it snaps.', c: '#f4f0ea', max: 2 },
  { id: 'pep', n: 'Pep Talk', t: 'The King hits 35% harder. (He also cracks 15% more.)', c: '#e0383a', max: 2 },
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
  heroNoticed: 'THE KING IS... FALLING APART?!',
  kingWin: ['AND STAY OUT! ...minion, my back.', 'VICTORY! ...someone fetch my hip.', 'HA! ...is my jaw on straight?'],
  squirePoint: ['SIR! HIS {B}!', 'Sir, look at his {B}!', 'SIR! SIR! THE {B}!'],
  squireBonk: ['Ow! Sir, the goblin pushed me!', 'I saw nothing! I saw STARS!'],
  bardVerse: ['♪ The King has bones like biscuits... ♪', '♪ Oh his elbow, it goes CRUNCH... ♪', '♪ Nine hundred years of brittle... ♪', '♪ Hold together, Dark Lord, hold... ♪'],
  bardBonk: ['My LUTE!', 'Critics everywhere!'],
  mirror: ['Mirror, mirror, show me...', 'My shield sees ALL!'],
  throwHit: ['BONK!', 'CATCH, HERO!', 'FROM THE KING, WITH LOVE!'],
  heroBonked: ['Was that... a FEMUR?', 'OW! Who throws BONES?', 'Did that arm just hit me?', 'Rude!'],
  heroSeesPop: ['...Did his arm just...?', 'Did you just PUT HIS LEG BACK ON?', 'I SAW that.', 'Wait. WAIT.'],
  heroSeesCarry: ['Is that goblin holding an ARM?', 'Why does your imp have a femur?', 'Whose bone is THAT?'],
  heroSeesFloor: ['Is that a bone on the floor?', 'Somebody dropped a... skeleton?'],
  kingThrowArm: ['CATCH, WORM!', 'HAVE AN ARM!', 'I HAVE SPARE ARMS. ...MINION?'],
  golem: ['bonk.', 'clack clack.', 'catch!'],
  shatter: { arm: 'The arm SHATTERED! Grab a spare from the chest!', leg: 'The leg SHATTERED! Grab a spare from the chest!', head: 'The head SHATTERED! Grab a spare from the chest!' },
};

// lines voiced for the trailer only (same King voice)
export const FILM_LINES = { king: ['For nine hundred years, I have defeated every hero. Myself.'] };
