import { ROUNDS } from './content.js';
// All sound is made in code with WebAudio: no samples.
let AC = null, master = null, sfxBus = null, musBus = null, muted = false, musicOn = true;
let LOG = null, logDepth = 0;
export function audioLog(fn) { LOG = fn; }
// film: render sound offline into an OfflineAudioContext
export function audioInitOffline(ctx) {
  AC = ctx; muted = false;
  master = AC.createGain(); master.gain.value = 0.8;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp).connect(AC.destination);
  sfxBus = AC.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
  musBus = AC.createGain(); musBus.gain.value = 0.32; musBus.connect(master);
  voBus = AC.createGain(); voBus.gain.value = 1.0; voBus.connect(master);
}
export async function voiceLoadAll() {
  voIndex = await (await fetch('./vo/index.json')).json();
  await Promise.all(Object.values(voIndex).map((f) => loadVo(f)));
}
export function audioInit() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.8;
      const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(comp).connect(AC.destination);
      sfxBus = AC.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
      musBus = AC.createGain(); musBus.gain.value = 0.32; musBus.connect(master);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
}
// ---- voices (Kokoro lines made at build time, see tools/voices.mjs) ----
let voBus = null, voIndex = null; const voBuf = {}, voPlaying = {};
export async function voiceInit() {
  if (!AC || voIndex) return;
  voBus = AC.createGain(); voBus.gain.value = 1.0; voBus.connect(master);
  voIndex = await voPrefetch(); if (!Object.keys(voIndex).length) return;
  // warm the cache in the background, a few at a time
  const files = Object.values(voIndex); let i = 0;
  const next = async () => { while (i < files.length) { const f = files[i++]; await loadVo(f); } };
  next(); next(); next();
}
// fetch the voice files as bytes at page load (no audio needed yet), decode once audio starts
const voRaw = {}, voRawP = {}; let voIdxP = null, voIdx0 = null;
function voPrefetch() {
  if (voIdxP) return voIdxP;
  voIdxP = fetch('./vo/index.json').then((r) => r.json()).then((ix) => { voIdx0 = ix; const first = new Set(ROUNDS.flatMap((d) => ['hero|' + d.intro, 'king|' + d.king]).map((k) => ix[k]).filter(Boolean)); const files = [...first, ...new Set(Object.values(ix))].filter((f, i, a) => a.indexOf(f) === i); let i = 0; const next = async () => { while (i < files.length) { const f = files[i++]; if (voRawP[f]) continue; voRawP[f] = fetch('./vo/' + f).then((r) => r.arrayBuffer()).then((b) => (voRaw[f] = b)).catch(() => null); await voRawP[f]; } }; for (let k = 0; k < 4; k++) next(); return ix; }).catch(() => ({}));
  return voIdxP;
}
if (typeof window !== 'undefined') setTimeout(voPrefetch, 300);
const voLoading = {};
async function loadVo(f) {
  if (voBuf[f]) return voBuf[f];
  if (voLoading[f]) return voLoading[f];
  voBuf[f] = null;
  return (voLoading[f] = (async () => { try { if (!voRaw[f] && voRawP[f]) await voRawP[f]; const ab = voRaw[f] ? voRaw[f].slice(0) : await (await fetch('./vo/' + f)).arrayBuffer(); voBuf[f] = await new Promise((res, rej) => AC.decodeAudioData(ab, res, rej)); } catch (e) { voBuf[f] = false; }
    return voBuf[f]; })());
}
// level meter on the voice bus (checking hooks only): proves a line reached the speakers' mix
let voAn = null, voMiss = ''; const voStarts = [];
export function voRecord(sec = 3, bus = 'voice') {
  const src = bus === 'music' ? musBus : bus === 'all' ? master : voBus;
  if (!AC || !src || !window.MediaRecorder) return Promise.resolve(null);
  const dest = AC.createMediaStreamDestination(); src.connect(dest);
  const rec = new MediaRecorder(dest.stream); const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  return new Promise((res) => { rec.onstop = () => { try { src.disconnect(dest); } catch (e) {} const b = new Blob(chunks, { type: rec.mimeType }); const fr = new FileReader(); fr.onload = () => res({ mime: rec.mimeType, bytes: b.size, dataUrl: fr.result }); fr.readAsDataURL(b); }; rec.start(); setTimeout(() => rec.stop(), sec * 1000); });
}
export function voMeter() {
  if (!AC || !voBus) return { state: AC ? AC.state : 'none', ready: false, muted };
  if (!voAn) { voAn = AC.createAnalyser(); voAn.fftSize = 2048; voBus.connect(voAn); }
  const a = new Float32Array(voAn.fftSize); voAn.getFloatTimeDomainData(a); let m = 0; for (const v of a) m = Math.max(m, Math.abs(v));
  return { state: AC.state, peak: +m.toFixed(3), clock: +AC.currentTime.toFixed(2), loaded: Object.values(voBuf).filter(Boolean).length, total: voIndex ? new Set(Object.values(voIndex)).size : 0, started: voStarts.slice(-6), muted, lastMiss: voMiss };
}
export function voice(who, text) {
  if (LOG) LOG('voice', who, [text]);
  if (!voIndex && voIdx0 && voBus) voIndex = voIdx0;
  if (!AC || muted || !voIndex) { voMiss = !AC ? 'no audio' : muted ? 'muted' : 'index not loaded'; return 0; }
  const f = voIndex[who + '|' + text]; if (!f) { voMiss = 'no clip for ' + who + '|' + text; return 0; }
  const b = voBuf[f];
  if (!b) { voMiss = 'clip not decoded yet'; if (b !== false) { const t0 = AC.currentTime; loadVo(f).then((bb) => { if (bb && AC.currentTime - t0 < 2.5 && !voPlaying[who]) playVo(who, text, f, bb); }); } return 0; }
  return playVo(who, text, f, b);
}
function playVo(who, text, f, b) {
  if (voPlaying[who]) { try { voPlaying[who].stop(); } catch (e) {} }
  const s = AC.createBufferSource(); s.buffer = b; s.connect(voBus); s.start(); voStarts.push(who + ': ' + text + ' (' + b.duration.toFixed(1) + ' s, ' + f + ')');
  voPlaying[who] = s; s.onended = () => { if (voPlaying[who] === s) voPlaying[who] = null; };
  // duck the music under speech
  if (musBus) { const t = AC.currentTime; musBus.gain.cancelScheduledValues(t); musBus.gain.setTargetAtTime(0.14, t, 0.05); musBus.gain.setTargetAtTime(0.32, t + b.duration, 0.3); }
  return b.duration;
}
export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; }
export function isMuted() { return muted; }
export function audioTime() { return AC ? AC.currentTime : 0; }

function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, d = 0.12, type = 'square', v = 0.08, f2, delay = 0, bus) {
  if (!AC || muted) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  env(g, t, 0.005, d, v);
  o.connect(g).connect(bus || sfxBus); o.start(t); o.stop(t + d + 0.05);
}
let noiseBuf = null;
function noise(d = 0.2, v = 0.1, fFrom = 2000, fTo = 400, q = 1, delay = 0, type = 'bandpass') {
  if (!AC || muted) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(fFrom, t); f.frequency.exponentialRampToValueAtTime(fTo, t + d);
  const g = AC.createGain(); env(g, t, 0.004, d, v);
  s.connect(f).connect(g).connect(sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
}

export const sfx = {
  pop() { tone(260, 0.1, 'square', 0.12, 900); tone(1200, 0.09, 'sine', 0.08, 600, 0.03); noise(0.06, 0.08, 3000, 1500, 2); },
  crack() { noise(0.07, 0.16, 5000, 1800, 3); tone(1800, 0.05, 'sawtooth', 0.04, 500); },
  snap() { noise(0.12, 0.3, 6000, 900, 2); tone(2600, 0.05, 'square', 0.1, 300); tone(150, 0.35, 'sawtooth', 0.12, 45, 0.02); },
  shatter() { for (let i = 0; i < 5; i++) noise(0.08, 0.16, 7000 - i * 600, 2000, 4, i * 0.035); tone(110, 0.4, 'triangle', 0.14, 40); },
  catch() { tone(520, 0.07, 'square', 0.1); tone(780, 0.07, 'square', 0.1, null, 0.07); tone(1040, 0.14, 'square', 0.1, null, 0.14); },
  roar() { tone(85, 0.7, 'sawtooth', 0.16, 50); tone(128, 0.6, 'square', 0.06, 64); noise(0.6, 0.12, 600, 150, 1, 0, 'lowpass'); },
  swing() { noise(0.18, 0.14, 800, 3000, 1.5); },
  stomp() { tone(70, 0.45, 'sine', 0.35, 30); noise(0.35, 0.2, 400, 80, 1, 0, 'lowpass'); },
  hit() { tone(210, 0.12, 'square', 0.12, 70); noise(0.08, 0.12, 2500, 800, 2); },
  heroHit() { noise(0.06, 0.14, 4000, 2000, 5); tone(900, 0.05, 'square', 0.05, 600); },
  glue(q) { const f = q === 2 ? 880 : q === 1 ? 660 : 220; tone(f, 0.08, 'sine', 0.1, f * 1.5); noise(0.1, 0.07, 900, 300, 2); if (q === 2) tone(1320, 0.12, 'sine', 0.07, null, 0.06); },
  splat() { noise(0.12, 0.12, 600, 200, 1.5); tone(160, 0.1, 'triangle', 0.08, 90); },
  slurp() { tone(300, 0.15, 'sine', 0.06, 600); },
  card() { tone(660, 0.1, 'sine', 0.1); tone(990, 0.16, 'sine', 0.1, null, 0.09); },
  whisper() { noise(0.16, 0.06, 3000, 6000, 3); tone(1400, 0.05, 'sine', 0.03); },
  look() { tone(440, 0.12, 'triangle', 0.08, 660); tone(660, 0.18, 'triangle', 0.08, 990, 0.12); },
  cape() { noise(0.2, 0.1, 400, 2000, 1); },
  bonk() { tone(400, 0.1, 'square', 0.12, 120); noise(0.05, 0.1, 2000, 800, 2); tone(1500, 0.3, 'sine', 0.05, 1200, 0.1); },
  dash() { noise(0.12, 0.08, 1200, 3500, 1); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'square', 0.09, null, i * 0.12)); },
  lose() { tone(300, 0.5, 'sawtooth', 0.12, 80); tone(200, 0.9, 'sawtooth', 0.12, 40, 0.4); },
  sus() { tone(880, 0.06, 'square', 0.05); },
  tick() { tone(1200, 0.03, 'square', 0.03); },
};

// ---- a little villain polka, sequenced ahead of time ----
for (const k of Object.keys(sfx)) { const f = sfx[k]; sfx[k] = (...a) => { if (LOG && logDepth === 0) LOG('sfx', k, a); logDepth++; try { return f(...a); } finally { logDepth--; } }; }
const BPM = 132;
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
// bars of [bass, chord root] in D minor: Dm, Dm, Gm, A, Dm, Bb, Gm, A
const prog = [[50, 62], [50, 62], [55, 67], [57, 69], [50, 62], [58, 70], [55, 67], [57, 69]];
const minor = [0, 3, 7];
const major = [0, 4, 7];
const mel = [74, 77, 76, 74, 73, 74, 76, 77, 79, 77, 76, 74, 76, 73, 69, null, 74, 77, 81, 79, 77, 76, 74, 73, 74, 70, 74, 77, 76, 73, 74, null];
let seqT = 0, step = 0, intensity = 0, musicPlaying = false;
export function setIntensity(v) { if (LOG && Math.abs(v - (setIntensity.last ?? -1)) > 0.05) { setIntensity.last = v; LOG('music', 'intensity', [v]); } intensity = v; }
export function setMusic(on) { musicOn = on; }
export function musicStart() { if (LOG) LOG('music', 'start', []); if (!AC) return; musicPlaying = true; seqT = AC.currentTime + 0.1; step = 0; }
export function musicStop() { if (LOG) LOG('music', 'stop', []); musicPlaying = false; }
function mtone(f, t, d, type, v) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(musBus); o.start(t); o.stop(t + d + 0.02);
}
export function musicTick() {
  if (!AC || !musicPlaying || !musicOn || muted) { if (AC) seqT = Math.max(seqT, AC.currentTime); return; }
  const eighth = 60 / BPM / 2;
  while (seqT < AC.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % prog.length, s = step % 8;
    const [bass, root] = prog[bar];
    const isMaj = bar === 3 || bar === 7 || bar === 5;
    const ch = (isMaj ? major : minor).map((x) => root + x);
    // oom-pah
    if (s % 2 === 0) mtone(N(s % 4 === 0 ? bass - 12 : bass - 5), seqT, eighth * 1.6, 'triangle', 0.35);
    else ch.forEach((n) => mtone(N(n - 12), seqT, eighth * 0.7, 'square', 0.035));
    // melody, louder as the round heats up
    const m = mel[(step) % mel.length];
    if (m && (intensity > 0.15 || step % 2 === 0)) mtone(N(m), seqT, eighth * 0.9, 'square', 0.045 + intensity * 0.03);
    if (intensity > 0.55 && s % 2 === 1) mtone(N(m ? m + 12 : root + 12), seqT, eighth * 0.4, 'sine', 0.03);
    // tiny hat
    if (intensity > 0.3) { const o = AC.createBufferSource(); if (noiseBuf) { o.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000; const g = AC.createGain(); g.gain.setValueAtTime(0.05, seqT); g.gain.exponentialRampToValueAtTime(0.0001, seqT + 0.04); o.connect(f).connect(g).connect(musBus); o.start(seqT, Math.random() * 0.5); o.stop(seqT + 0.05); } }
    seqT += eighth; step++;
  }
}
