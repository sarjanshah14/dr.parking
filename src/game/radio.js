// Procedural radio: a look-ahead step sequencer with two stations.
// Neon FM = synthwave (100 bpm), Drift Phonk = phonk (140 bpm, cowbell + 808 slides).
import { audioCtx, master, initAudio } from './audio'

export const STATIONS = [
  { id: 'neon', name: 'Neon FM', genre: 'Synthwave', bpm: 100 },
  { id: 'phonk', name: 'Drift Phonk 140', genre: 'Phonk', bpm: 140 }
]
let bus = null, timer = null, station = 0, step = 0, nextT = 0, white = null, on = false
const A = () => audioCtx()

function ensure() {
  initAudio(); const ac = A(); if (!ac || bus) return
  bus = ac.createGain(); bus.gain.value = 0.32
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3
  bus.connect(comp); comp.connect(master())
  const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  white = b
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12)
function env(g, t, a, peak, dec, sus = 0.0008) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0008), t + a + dec) }
function voice(t, type, freq, dur, vol, cutoff = 2400, detune = 0, slideTo) {
  const ac = A(), o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur * 0.9)
  f.type = 'lowpass'; f.frequency.setValueAtTime(cutoff, t); f.Q.value = 2
  env(g, t, 0.005, vol, dur); o.connect(f); f.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.1)
}
function kick(t, v = 0.9, low = 45) { const ac = A(), o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(low, t + 0.12); env(g, t, 0.002, v, 0.35); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.5) }
function noiseHit(t, type, freq, dur, vol, q = 1) { const ac = A(), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = white; f.type = type; f.frequency.value = freq; f.Q.value = q; env(g, t, 0.002, vol, dur); s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05) }
function snare(t, v = 0.5) { noiseHit(t, 'bandpass', 1800, 0.18, v, 0.8); voice(t, 'triangle', 190, 0.08, v * 0.5, 2000) }
function hat(t, v = 0.12, open) { noiseHit(t, 'highpass', 8000, open ? 0.2 : 0.04, v) }
function cowbell(t, note, v = 0.16) {
  const ac = A(), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'bandpass'; f.frequency.value = mtof(note) * 1.5; f.Q.value = 3
  env(g, t, 0.002, v, 0.22); f.connect(g); g.connect(bus)
  for (const r of [1, 1.48]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = mtof(note) * r; o.connect(f); o.start(t); o.stop(t + 0.3) }
}
function bass808(t, note, dur, slideTo) {
  const ac = A(), o = ac.createOscillator(), sh = ac.createWaveShaper(), g = ac.createGain(), c = new Float32Array(512)
  for (let i = 0; i < 512; i++) c[i] = Math.tanh((i / 256 - 1) * 3); sh.curve = c
  o.type = 'sine'; o.frequency.setValueAtTime(mtof(note), t); if (slideTo) o.frequency.exponentialRampToValueAtTime(mtof(slideTo), t + dur * 0.6)
  env(g, t, 0.004, 0.55, dur, 0.05); o.connect(sh); sh.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.1)
}

// Synthwave: Am - F - C - G, 16th steps
const SW_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
function synthwaveStep(t, i, dur) {
  const bar = (i >> 4) % 4, s = i % 16, ch = SW_CHORDS[bar]
  if (s % 4 === 0) kick(t, 0.85)
  if (s === 4 || s === 12) { snare(t, 0.45); noiseHit(t, 'lowpass', 3000, 0.6, 0.12) }
  if (s % 2 === 1) hat(t, 0.06)
  voice(t, 'sawtooth', mtof(ch[0] - 24), dur * 0.9, 0.16, 600 + (s % 4) * 200)
  if (s === 0) ch.forEach((n, k) => { voice(t, 'sawtooth', mtof(n), dur * 15, 0.035, 1400, -9); voice(t, 'sawtooth', mtof(n), dur * 15, 0.035, 1400, 9) })
  const arp = [0, 1, 2, 1][s % 4]; if (s % 2 === 0) voice(t, 'square', mtof(ch[arp] + 12), dur * 1.6, 0.04, 3200)
  if ((i >> 6) % 2 === 1 && [0, 3, 6, 10, 12].includes(s)) voice(t, 'triangle', mtof(ch[(s >> 2) % 3] + 24), dur * 3, 0.05, 4000)
}
// Phonk: cowbell riff in C# minor, 808 slides, hat rolls
const PH_RIFF = [61, -1, 64, 61, -1, 66, 64, -1, 61, -1, 64, 68, 66, -1, 64, 61]
const PH_BASS = [37, 37, 40, 35]
function phonkStep(t, i, dur) {
  const bar = (i >> 4) % 4, s = i % 16
  if (s === 0 || s === 10 || (s === 7 && bar % 2)) kick(t, 0.95, 40)
  if (s === 4 || s === 12) { snare(t, 0.4); noiseHit(t, 'bandpass', 1200, 0.12, 0.25, 1.5) }
  hat(t, 0.05 + (s % 4 === 2 ? 0.04 : 0))
  if (bar === 3 && s >= 12) { hat(t + dur / 3, 0.05); hat(t + 2 * dur / 3, 0.05) }
  const n = PH_RIFF[s]; if (n > 0) cowbell(t, n + (bar === 2 ? 2 : 0))
  if (s === 0) bass808(t, PH_BASS[bar], dur * 7, s === 0 && bar === 3 ? PH_BASS[0] : null)
  if (s === 8) bass808(t, PH_BASS[bar] + (bar % 2 ? 3 : 0), dur * 6)
}
function tick() {
  const ac = A(); if (!ac || !on) return
  const st = STATIONS[station], dur = 60 / st.bpm / 4
  while (nextT < ac.currentTime + 0.15) {
    if (station === 0) synthwaveStep(nextT, step, dur); else phonkStep(nextT, step, dur)
    step++; nextT += dur
  }
}
export function radioPlay(st = station) {
  ensure(); const ac = A(); if (!ac) return
  station = st; on = true; step = 0; nextT = ac.currentTime + 0.08
  bus.gain.cancelScheduledValues(ac.currentTime); bus.gain.setTargetAtTime(0.32, ac.currentTime, 0.2)
  if (!timer) timer = setInterval(tick, 25)
}
export function radioStop() {
  on = false; if (timer) { clearInterval(timer); timer = null }
  const ac = A(); if (bus && ac) bus.gain.setTargetAtTime(0, ac.currentTime, 0.1)
}
export const radioOn = () => on
export const radioStation = () => station
