// Generates voice lines with Kokoro (open model, runs locally on the build machine) -> public/vo/*.mp3 + index.json
// Run on drun: npm i --no-save kokoro-js && node tools/voices.mjs   (needs ffmpeg)
import { KokoroTTS } from 'kokoro-js';
import { execFileSync } from 'child_process';
import fs from 'fs';
import crypto from 'crypto';
import { LINES, ROUNDS, FILM_LINES } from '../src/content.js';

const V = {
  king: { voice: 'bm_george', p: 0.78, s: 0.92, fx: ',aecho=0.8:0.6:45:0.22,bass=g=5' },
  hero: { voice: 'am_fenrir', p: 1.04, s: 1.05, fx: '' },
  minion: { voice: 'am_puck', p: 1.3, s: 1.08, fx: '' },
  squire: { voice: 'af_nicole', p: 1.22, s: 1.1, fx: '' },
  bard: { voice: 'bm_fable', p: 1.1, s: 1.0, fx: '' },
};
const list = [];
const add = (who, arr) => { for (const t of [].concat(arr)) list.push([who, t]); };
const bones = ['ARM', 'LEG', 'HEAD'];
const K = LINES;
add('king', [...K.kingAttack.roar, ...K.kingAttack.swing, ...K.kingAttack.stomp, ...K.kingSelf, ...K.kingPop, ...K.kingSnap.arm, ...K.kingSnap.leg, ...Object.values(K.kingSpare), ...K.kingCatch, K.kingCatchHead, ...FILM_LINES.king, ...K.kingWin, ...ROUNDS.map((r) => r.king), 'AGAIN?!', 'BEHOLD MY WRATH!', 'MINION... I AM OUT OF BONES.', '...MINION. WHAT DID YOU DO.']);
add('hero', [...K.heroLook, ...K.heroSees.missing, ...K.heroSees.floor, ...K.heroSees.crack, ...K.heroSees.spare_arm, ...K.heroSees.spare_head, ...K.heroSees.spare_leg, ...K.heroBlocked, ...K.heroHit, ...K.heroAttack, ...K.heroStun, ...K.heroFlee, K.heroNoticed, ...ROUNDS.map((r) => r.intro), 'Did you think I was done?', 'My therapist says I should stop. NO.', ...K.mirror, 'Is the Dark Lord... a pile?']);
for (const t of K.heroPower) for (const b of bones) add('hero', t.replace('{B}', b));
add('minion', [...Object.values(K.minionSnap), ...K.minionCover]);
for (const t of K.squirePoint) for (const b of bones) add('squire', t.replace('{B}', b));
add('squire', [...K.squireBonk, 'Hello! I am Tobias! I notice things!']);
add('bard', [...K.bardBonk, '♪ A ballad for the brave! ♪']);
// two-button cut (Dec 13)
add('king', [...K.kingThrowArm]);
add('hero', [...K.heroBonked, ...K.heroSeesPop, ...K.heroSeesCarry, ...K.heroSeesFloor, 'LET ME OUT!', 'MY HAIR!']);
for (const t of K.squirePoint) add('squire', t.replace('{B}', 'GOBLIN'));
add('minion', ['Good golem!']);

function speakable(t) {
  return t.replace(/♪/g, '').replace(/\*/g, '').replace(/\b([A-Z][A-Z']+)\b/g, (w) => (w.length <= 1 ? w : w[0] + w.slice(1).toLowerCase())).replace(/\bI'Ll\b/g, "I'll").trim();
}
const out = 'public/vo'; fs.mkdirSync(out, { recursive: true });
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
const index = fs.existsSync(out + '/index.json') ? JSON.parse(fs.readFileSync(out + '/index.json', 'utf8')) : {};
const seen = new Set();
let n = 0;
for (const [who, text] of list) {
  const key = who + '|' + text; if (seen.has(key)) continue; seen.add(key);
  const id = who[0] + crypto.createHash('md5').update(key).digest('hex').slice(0, 8);
  if (index[key] && fs.existsSync(out + '/' + index[key])) continue;
  const v = V[who];
  const audio = await tts.generate(speakable(text), { voice: v.voice });
  const wav = '/tmp/' + id + '.wav'; await audio.save(wav);
  const p = v.p, s = v.s;
  const filt = 'asetrate=' + Math.round(24000 * p) + ',aresample=24000,atempo=' + (s / p).toFixed(3) + v.fx + ',silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', filt, '-ac', '1', '-ar', '22050', '-b:a', '48k', out + '/' + id + '.mp3']);
  index[key] = id + '.mp3'; n++;
  if (n % 10 === 0) console.log(n, 'lines');
}
fs.writeFileSync(out + '/index.json', JSON.stringify(index));
console.log('done', n, 'lines');
