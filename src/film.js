// Film capture helpers (loaded only with ?film): scene snapshots as GLB for the path-traced trailer shots.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { audioLog, audioInitOffline, voiceLoadAll, sfx, voice, musicStart, musicStop, setIntensity, musicTick } from './audio.js';
export function makeFilm({ scene, camera, staticSet }) {
  const exp = new GLTFExporter();
  const b64 = (buf) => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  async function glb(which) {
    const objs = scene.children.filter((o) => o.visible && !o.isLight && !o.isCamera && (which === 'static' ? staticSet.has(o) : !staticSet.has(o)));
    // hide what the player cannot see (fully faded materials) for the export, then restore
    const hidden = [];
    for (const o of objs) o.traverse((m) => {
      if (!m.visible) return;
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
      if (m.userData.xray || m.isSprite || m.isPoints || m.isLine || (mats.length && mats.every((x) => !x.visible || (x.transparent && x.opacity < 0.03)))) { m.visible = false; hidden.push(m); }
    });
    const buf = await exp.parseAsync(objs, { binary: true, onlyVisible: true });
    for (const m of hidden) m.visible = true;
    return b64(buf);
  }
  function lights() {
    const L = []; scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isLight || !o.visible) return;
      const p = new THREE.Vector3(); o.getWorldPosition(p);
      L.push({ type: o.type, color: o.color.getHex(), intensity: o.intensity, distance: o.distance || 0, decay: o.decay || 0, pos: p.toArray(), target: o.target ? o.target.position.toArray() : null, ground: o.groundColor ? o.groundColor.getHex() : null });
    });
    return L;
  }
  function cam() { camera.updateMatrixWorld(true); return { pos: camera.position.toArray(), quat: camera.quaternion.toArray(), fov: camera.fov, aspect: camera.aspect }; }
  // sound log: every sfx / voice / music call with the film clock, to render the shot's sound offline later
  const log = { on: false, t: 0, ev: [] };
  function logStart() { log.ev = []; log.on = true; audioLog((kind, n, a) => { if (log.on) log.ev.push({ t: +log.t.toFixed(4), kind, n, a }); }); }
  function logTake() { const e = log.ev; log.ev = []; return e; }
  async function renderAudio(events, dur, music = false) {
    audioLog(null);
    const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(dur * SR), SR);
    audioInitOffline(ctx); await voiceLoadAll();
    const q = 128 / SR, groups = new Map();
    for (const e of events) { if (e.t < 0 || e.t >= dur - 0.01) continue; const k = Math.max(1, Math.round(e.t / q)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
    if (music) for (let k = 1; k * q < dur - 0.05; k += 32) { if (!groups.has(k)) groups.set(k, []); groups.get(k).push({ kind: 'tick' }); }
    for (const [k, list] of groups) ctx.suspend(k * q).then(() => {
      for (const e of list) {
        try {
          if (e.kind === 'sfx' && sfx[e.n]) sfx[e.n](...(e.a || []));
          else if (e.kind === 'voice') voice(e.n, e.a[0]);
          else if (music && e.kind === 'music') { if (e.n === 'start') musicStart(); else if (e.n === 'stop') musicStop(); else setIntensity(e.a[0]); }
          else if (e.kind === 'tick') musicTick();
        } catch (err) { /* keep rendering */ }
      }
      ctx.resume();
    });
    const buf = await ctx.startRendering();
    // 16-bit WAV
    const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)], out = new DataView(new ArrayBuffer(44 + n * 4));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, SR, true); out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, n * 4, true);
    for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < 2; c++, o += 2) out.setInt16(o, Math.max(-1, Math.min(1, ch[c][i])) * 32767, true);
    return b64(out.buffer);
  }
  return { glb, lights, cam, log, logStart, logTake, renderAudio };
}
