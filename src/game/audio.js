// Procedural Web Audio: engine (RPM driven), turbo spool + blow-off, tyre screech, wind/road,
// impacts, nitro, horn and UI sounds. Everything is synthesized, nothing is downloaded.
let AC = null, A = null, enabled = true
export const audioCtx = () => AC
export const master = () => A && A.master

function noiseBuf(sec, brown) {
  const n = AC.sampleRate * sec | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let l = 0
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5 } else d[i] = w }
  return b
}
const loop = buf => { const s = AC.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s }
const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1] }
const filt = (type, f, q = 1) => { const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
const gain = (v = 0) => { const g = AC.createGain(); g.gain.value = v; return g }
const osc = (type, f) => { const o = AC.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o }

export function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return }
  try { AC = new (window.AudioContext || window.webkitAudioContext)() } catch (e) { return }
  const master = gain(enabled ? 0.9 : 0), comp = AC.createDynamicsCompressor()
  comp.threshold.value = -14; comp.ratio.value = 4; chain(master, comp, AC.destination)
  const sfx = gain(1); sfx.connect(master)
  const white = noiseBuf(2, false), brown = noiseBuf(4, true)
  // engine: 3 oscillators -> waveshaper -> firing AM -> lowpass
  const shaper = AC.createWaveShaper(), cv = new Float32Array(1024)
  for (let i = 0; i < 1024; i++) cv[i] = Math.tanh((i / 512 - 1) * 2.8)
  shaper.curve = cv
  const o1 = osc('sawtooth', 30), o2 = osc('square', 15), o3 = osc('sawtooth', 60)
  const g1 = gain(0.5), g2 = gain(0.4), g3 = gain(0.14)
  o1.connect(g1); o2.connect(g2); o3.connect(g3); [g1, g2, g3].forEach(g => g.connect(shaper))
  const am = gain(0.7), lfo = osc('square', 15), lfoG = gain(0.3); chain(lfo, lfoG); lfoG.connect(am.gain)
  const eLP = filt('lowpass', 500, 2.5), eBus = gain(0); chain(shaper, am, eLP, eBus, sfx)
  const iBP = filt('bandpass', 900, 1.2), iG = gain(0); chain(loop(white), iBP, iG, sfx)
  // turbo whistle
  const tw = osc('sine', 2200), twG = gain(0); chain(tw, twG, sfx)
  // tyres
  const sq = loop(white), b1 = filt('bandpass', 2100, 12), b2 = filt('bandpass', 3200, 16), sqG = gain(0)
  sq.connect(b1); sq.connect(b2); b1.connect(sqG); b2.connect(sqG); sqG.connect(sfx)
  const sqT = osc('triangle', 1100), sqTG = gain(0); chain(sqT, sqTG, sfx)
  // road + wind
  const rG = gain(0); chain(loop(brown), filt('lowpass', 170), rG, sfx)
  const wBP = filt('bandpass', 600, 0.6), wG = gain(0); chain(loop(white), wBP, wG, sfx)
  // nitro hiss
  const nBP = filt('bandpass', 1400, 0.8), nG = gain(0); chain(loop(white), nBP, nG, sfx)
  const nO = osc('sawtooth', 80), nOG = gain(0); chain(nO, filt('lowpass', 300), nOG, sfx)
  // traffic / opponents pass-by
  const tLP = filt('lowpass', 400), tG = gain(0); chain(loop(brown), tLP); const tO = osc('sawtooth', 70), tOG = gain(0.22); chain(tO, tOG, tLP); chain(tLP, tG, sfx)
  // horn
  const hLP = filt('lowpass', 1900), hG = gain(0); [415, 522].forEach(f => chain(osc('square', f), hLP)); chain(hLP, hG, sfx)
  // ambience
  const aG = gain(0); chain(loop(brown), filt('lowpass', 380), aG, sfx)
  A = { master, sfx, white, o1, o2, o3, lfo, eLP, eBus, iG, iBP, tw, twG, sqG, b1, sqT, sqTG, rG, wG, wBP, nG, nBP, nO, nOG, tG, tLP, tO, hG, aG, boost: 0, lastGas: 0, bovCd: 0, lastGear: 1 }
}
export function setSound(on) { enabled = on; if (A) A.master.gain.setTargetAtTime(on ? 0.9 : 0, AC.currentTime, 0.05) }
const can = () => AC && A && enabled

export function blip(freq, type, dur, vol, when = 0, slideTo) {
  if (!can()) return
  const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  o.connect(g); g.connect(A.sfx); o.start(t); o.stop(t + dur + 0.05)
}
export function burst(dur, vol, type, freq, q = 1, when = 0, sweepTo) {
  if (!can()) return
  const t = AC.currentTime + when, s = AC.createBufferSource(); s.buffer = A.white
  const f = filt(type, freq, q); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur)
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur)
  chain(s, f, g, A.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05)
}
export const sfx = {
  click: () => blip(1900, 'sine', 0.045, 0.06),
  beep: (f = 880, v = 0.1, d = 0.14) => blip(f, 'square', d, v),
  go: () => { blip(1320, 'square', 0.5, 0.12); blip(660, 'square', 0.5, 0.06) },
  shift: () => { burst(0.06, 0.25, 'lowpass', 520, 1); blip(140, 'sine', 0.08, 0.12, 0, 90) },
  bov: () => { burst(0.35, 0.35, 'bandpass', 3800, 1.4, 0, 900); burst(0.18, 0.2, 'highpass', 5000, 1, 0.02) },
  nitroOn: () => { burst(0.6, 0.4, 'lowpass', 300, 1, 0, 3500); blip(90, 'sawtooth', 0.6, 0.15, 0, 160) },
  start: () => { for (let i = 0; i < 5; i++) burst(0.09, 0.35, 'lowpass', 260, 2, i * 0.11); blip(55, 'sawtooth', 0.5, 0.12, 0.5, 90) },
  crash: (v = 1, kind = 'car') => {
    const k = Math.min(1, v)
    blip(95, 'sine', 0.55, 0.9 * k, 0, 26); burst(0.5, 0.8 * k, 'lowpass', 1300, 0.7); burst(0.3, 0.5 * k, 'bandpass', 2600, 1.4, 0.02)
    if (kind === 'cone') { blip(300, 'square', 0.18, 0.18, 0, 170); return }
    if (kind === 'wall') { blip(60, 'sine', 0.35, 0.7 * k, 0.04, 30); for (let i = 0; i < 4; i++) burst(0.05, 0.2 * k, 'highpass', 4000, 1, Math.random() * 0.2); return }
    ;[523, 811, 1290, 1733, 2410, 3170].forEach((f, i) => blip(f * (0.9 + Math.random() * 0.2), 'triangle', 0.4 + Math.random() * 0.7, 0.09 * k, 0.008 * i))
    for (let i = 0; i < 8; i++) burst(0.07, 0.25 * k, 'highpass', 5000 + Math.random() * 3500, 1, 0.05 + Math.random() * 0.4)
  },
  scrape: () => { burst(0.25, 0.25, 'bandpass', 1800, 3); blip(220, 'sawtooth', 0.2, 0.05, 0, 140) },
  win: () => { for (let i = 0; i < 7; i++) burst(0.03, 0.4, 'bandpass', 2300, 5, i * 0.045);[523, 659, 784, 1046].forEach((f, i) => { blip(f, 'sine', 0.8, 0.16, 0.35 + i * 0.09); blip(f * 2, 'sine', 0.45, 0.05, 0.35 + i * 0.09) }) },
  lose: () => { blip(440, 'square', 0.25, 0.1); blip(330, 'square', 0.25, 0.1, 0.25); blip(247, 'square', 0.6, 0.1, 0.5) },
  strike: () => { blip(200, 'square', 0.18, 0.12); blip(150, 'square', 0.3, 0.12, 0.15) },
  cash: () => [988, 1319].forEach((f, i) => blip(f, 'square', 0.12, 0.06, i * 0.07)),
  honk: v => [0, 0.42].forEach(w => { blip(380, 'square', 0.32, v, w); blip(476, 'square', 0.32, v * 0.8, w) }),
  whoosh: v => burst(0.5, 0.3 * v, 'bandpass', 500, 0.7, 0, 1800),
  rev: () => { if (!A) return; A.rev = 0.6 }
}

// Called every frame by the active scene
export function audioFrame(dt, s) {
  if (!A) return
  const t = AC.currentTime, live = s.live && enabled
  let rpm = s.rpm || 900
  if (A.rev > 0) { A.rev -= dt; rpm = Math.max(rpm, 900 + Math.sin((0.6 - A.rev) / 0.6 * Math.PI) * 5200) }
  const f = rpm / 30, k = 0.05
  A.o1.frequency.setTargetAtTime(f, t, k); A.o2.frequency.setTargetAtTime(f / 2, t, k); A.o3.frequency.setTargetAtTime(f * 2.01, t, k); A.lfo.frequency.setTargetAtTime(f / 2, t, k)
  const th = s.gas || 0
  A.eLP.frequency.setTargetAtTime(280 + th * 1100 + rpm * 0.17, t, 0.07)
  A.eBus.gain.setTargetAtTime(live || s.garage ? 0.22 + th * 0.16 : 0, t, 0.1)
  A.iG.gain.setTargetAtTime(live ? th * 0.06 * rpm / 6000 : 0, t, 0.1); A.iBP.frequency.setTargetAtTime(500 + rpm * 0.3, t, 0.1)
  // turbo: spools with throttle * rpm, blow-off when lifting at high boost
  const target = live && !s.parking ? th * Math.min(1, rpm / 5500) : 0
  A.boost += (target - A.boost) * Math.min(1, dt * (target > A.boost ? 1.6 : 6))
  A.twG.gain.setTargetAtTime(A.boost * 0.018, t, 0.05); A.tw.frequency.setTargetAtTime(1500 + A.boost * 2600, t, 0.05)
  A.bovCd -= dt
  if (A.lastGas > 0.6 && th < 0.2 && A.boost > 0.45 && A.bovCd <= 0) { sfx.bov(); A.bovCd = 0.8 }
  if (s.gear !== A.lastGear && s.gear > A.lastGear && s.gear > 1 && live && !s.parking) sfx.shift()
  A.lastGear = s.gear; A.lastGas = th
  const sk = live ? Math.min(1, s.skid || 0) : 0
  A.sqG.gain.setTargetAtTime(sk * 0.5, t, 0.04); A.sqTG.gain.setTargetAtTime(sk * 0.028, t, 0.04)
  A.b1.frequency.setTargetAtTime(1900 + Math.random() * 400, t, 0.03); A.sqT.frequency.setTargetAtTime(1050 + Math.sin(t * 23) * 90, t, 0.02)
  const sp = s.speed || 0
  A.rG.gain.setTargetAtTime(live ? Math.min(0.5, sp * 0.03) : 0, t, 0.1)
  A.wG.gain.setTargetAtTime(live ? Math.min(0.3, (sp / 70) ** 2 * 0.3) : 0, t, 0.1); A.wBP.frequency.setTargetAtTime(400 + sp * 25, t, 0.1)
  A.nG.gain.setTargetAtTime(live && s.boost ? 0.16 : 0, t, 0.06); A.nOG.gain.setTargetAtTime(live && s.boost ? 0.1 : 0, t, 0.06)
  const tv = live ? Math.min(0.5, 50 / ((s.near || 1e9) ** 2 + 50)) : 0
  A.tG.gain.setTargetAtTime(tv, t, 0.08); A.tO.frequency.setTargetAtTime(62 * (1 + (s.closing || 0) / 40), t, 0.08); A.tLP.frequency.setTargetAtTime(250 + tv * 900, t, 0.08)
  A.hG.gain.setTargetAtTime(live && s.horn ? 0.2 : 0, t, 0.02)
  A.aG.gain.setTargetAtTime(enabled ? (s.ambience ?? 0.12) : 0, t, 0.3)
}
