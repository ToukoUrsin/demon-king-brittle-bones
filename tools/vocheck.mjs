// Re-makes a few shipped voice lines with Kokoro-82M (same voice settings as tools/voices.mjs) and compares them with the mp3s in public/vo.
// Run: npm i --no-save kokoro-js && node tools/vocheck.mjs   (needs ffmpeg). Prints one line per clip: correlation of the two waveforms and their lengths.
import { KokoroTTS } from 'kokoro-js';
import { execFileSync } from 'child_process';
import fs from 'fs';
const V = {
  king: { voice: 'bm_george', p: 0.78, s: 0.92, fx: ',aecho=0.8:0.6:45:0.22,bass=g=5' },
  hero: { voice: 'am_fenrir', p: 1.04, s: 1.05, fx: '' },
  minion: { voice: 'am_puck', p: 1.3, s: 1.08, fx: '' },
  squire: { voice: 'af_nicole', p: 1.22, s: 1.1, fx: '' },
  bard: { voice: 'bm_fable', p: 1.1, s: 1.0, fx: '' },
};
function speakable(t) {
  return t.replace(/♪/g, '').replace(/\*/g, '').replace(/\b([A-Z][A-Z']+)\b/g, (w) => (w.length <= 1 ? w : w[0] + w.slice(1).toLowerCase())).replace(/\bI'Ll\b/g, "I'll").trim();
}
const pcm = (f) => { const b = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-']); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); };
function corr(a, b) {
  let best = 0; const n = Math.min(a.length, b.length);
  for (let lag = -1500; lag <= 1500; lag += 10) { let s = 0, sa = 0, sb = 0; for (let i = Math.max(0, -lag); i < n && i + lag < b.length; i += 4) { const x = a[i], y = b[i + lag]; if (y === undefined) break; s += x * y; sa += x * x; sb += y * y; } const c = s / Math.sqrt(sa * sb + 1e-12); if (c > best) best = c; }
  return best;
}
const index = JSON.parse(fs.readFileSync('public/vo/index.json', 'utf8'));
const want = ['king', 'hero', 'minion', 'squire', 'bard'];
const pickd = want.map((w) => Object.keys(index).find((k) => k.startsWith(w + '|')));
const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });
for (const key of pickd) {
  const [who, text] = [key.split('|')[0], key.slice(key.indexOf('|') + 1)]; const v = V[who];
  const audio = await tts.generate(speakable(text), { voice: v.voice }); const wav = '/tmp/vc.wav'; await audio.save(wav);
  const filt = 'asetrate=' + Math.round(24000 * v.p) + ',aresample=24000,atempo=' + (v.s / v.p).toFixed(3) + v.fx + ',silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', filt, '-ac', '1', '-ar', '22050', '-b:a', '48k', '/tmp/vc.mp3']);
  const a = pcm('public/vo/' + index[key]), b = pcm('/tmp/vc.mp3');
  console.log(JSON.stringify({ line: key, shipped: index[key], correlation: +corr(a, b).toFixed(3), shippedSeconds: +(a.length / 22050).toFixed(2), remadeSeconds: +(b.length / 22050).toFixed(2) }));
}
// control: the same comparison between two different shipped lines
const k2 = Object.keys(index).filter((k) => k.startsWith('hero|')).slice(0, 2);
console.log(JSON.stringify({ control: 'two different hero lines', correlation: +corr(pcm('public/vo/' + index[k2[0]]), pcm('public/vo/' + index[k2[1]])).toFixed(3) }));
