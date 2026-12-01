// Canvas-generated textures (no downloads).
import * as THREE from 'three'

export function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647 }
const cache = {}
function ctex(key, w, h, draw, srgb = true) {
  if (cache[key]) return cache[key]
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return cache[key] = t
}
function noise(g, w, h, amt, r) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const n = (r() - .5) * amt; a[i] += n; a[i + 1] += n; a[i + 2] += n } g.putImageData(d, 0, 0) }
export function tiled(tex, rx, ry) { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t }

export const asphalt = () => ctex('asphalt', 512, 512, (g, w, h) => {
  const r = rng(7); g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); noise(g, w, h, 26, r)
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 70, gr = g.createRadialGradient(x, y, 0, x, y, rad), dk = r() < .6; gr.addColorStop(0, dk ? 'rgba(20,20,22,.16)' : 'rgba(140,140,140,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
  for (let i = 0; i < 9000; i++) { const v = 60 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},${.2 + r() * .35})`; g.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6) }
  g.strokeStyle = 'rgba(25,25,27,.5)'; g.lineWidth = 1.2
  for (let i = 0; i < 6; i++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (r() - .5) * 30; y += (r() - .5) * 30; g.lineTo(x, y) } g.stroke() }
})
// roughness map for wet asphalt: puddles are smooth (dark)
export const wetRough = () => ctex('wetRough', 512, 512, (g, w, h) => {
  const r = rng(19); g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, w, h); noise(g, w, h, 40, r)
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 30 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(10,10,10,.95)'); gr.addColorStop(.7, 'rgba(10,10,10,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
}, false)
export const concrete = () => ctex('concrete', 256, 256, (g, w, h) => {
  const r = rng(3); g.fillStyle = '#9d9991'; g.fillRect(0, 0, w, h); noise(g, w, h, 26, r)
  for (let i = 0; i < 1600; i++) { const v = 120 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v - 6},.35)`; g.fillRect(r() * w, r() * h, 1.5, 1.5) }
  g.fillStyle = 'rgba(60,58,54,.55)'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h)
})
export const grass = () => ctex('grass', 256, 256, (g, w, h) => {
  const r = rng(11); g.fillStyle = '#3a6e27'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 7000; i++) { const gg = 80 + r() * 70 | 0; g.fillStyle = `rgba(${gg * .45 | 0},${gg + 20},${gg * .3 | 0},.55)`; g.fillRect(r() * w, r() * h, 1, 2 + r() * 3) }
  noise(g, w, h, 18, r)
})
export const hedge = () => ctex('hedge', 256, 128, (g, w, h) => {
  const r = rng(5); g.fillStyle = '#2e4a22'; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = `rgba(${60 + v * 60 | 0},${100 + v * 70 | 0},${40 + v * 30 | 0},.7)`; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 3, 0, 7); g.fill() }
})
// road strip: lanes across U (0..1 = full width), repeating along V
export const roadLanes = (lanes, edge = '#f2f0e8', center = '#f2b705') => ctex('road' + lanes + edge + center, 256, 256, (g, w, h) => {
  const r = rng(lanes * 7); g.fillStyle = '#45474b'; g.fillRect(0, 0, w, h); noise(g, w, h, 30, r)
  for (let i = 0; i < 2500; i++) { const v = 60 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.3)`; g.fillRect(r() * w, r() * h, 1.5, 1.5) }
  g.fillStyle = edge; g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h)
  for (let l = 1; l < lanes; l++) { const x = l / lanes * w; if (lanes % 2 === 0 && l === lanes / 2) { g.fillStyle = center; g.fillRect(x - 5, 0, 3, h); g.fillRect(x + 2, 0, 3, h) } else { g.fillStyle = edge; g.fillRect(x - 2, 0, 4, h * .45) } }
})
export const facade = (seed, neon) => ctex('fac' + seed + (neon ? 'n' : ''), 256, 512, (g, w, h) => {
  const r = rng(seed); const walls = neon ? ['#1a1c24', '#22242c', '#16181f', '#2a2530'] : ['#cfc8bb', '#b0a99d', '#8e9196', '#ddd6ca', '#b37a5c', '#727780']
  g.fillStyle = walls[seed % walls.length]; g.fillRect(0, 0, w, h); noise(g, w, h, 14, r)
  for (let f = 0; f < 8; f++) for (let c = 0; c < 4; c++) {
    const x = c * 64 + 10, y = f * 64 + 12, gr = g.createLinearGradient(x, y, x + 44, y + 40)
    gr.addColorStop(0, neon ? '#151a26' : '#33424f'); gr.addColorStop(.55, neon ? '#0b0d14' : '#1b2530'); gr.addColorStop(1, neon ? '#232a3a' : '#5a6f80')
    g.fillStyle = gr; g.fillRect(x, y, 44, 40); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 21, y, 2, 40)
  }
})
export const facadeEmissive = (seed, neon) => ctex('emi' + seed + (neon ? 'n' : ''), 256, 512, g => {
  const r = rng(seed * 3 + 1); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512)
  for (let f = 0; f < 8; f++) for (let c = 0; c < 4; c++) if (r() < (neon ? .55 : .35)) { const v = r(); g.fillStyle = neon ? (v < .4 ? '#ffb070' : v < .7 ? '#7fd8ff' : '#ff7ae0') : (v < .5 ? '#ffcc88' : '#ffe2b0'); g.fillRect(c * 64 + 10, f * 64 + 12, 44, 40) }
})
export const facadeRough = () => ctex('facR', 256, 512, g => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#161616'; for (let f = 0; f < 8; f++) for (let c = 0; c < 4; c++) g.fillRect(c * 64 + 10, f * 64 + 12, 44, 40) }, false)
export const pSign = () => ctex('psign', 128, 128, g => { g.fillStyle = '#1f5fbf'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 112, 112); g.fillStyle = '#fff'; g.font = '800 92px Saira Condensed, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 70) })
export const checker = () => ctex('checker', 128, 32, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * 8, j * 8, 8, 8) } })
export const beam = () => ctex('beam', 16, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,207,51,0)'); gr.addColorStop(1, 'rgba(255,207,51,.9)'); g.fillStyle = gr; g.fillRect(0, 0, w, h) })
export const neonSign = (text, color) => ctex('ns' + text + color, 512, 128, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.font = '800 84px Saira Condensed, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 4); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = .55; g.fillText(text, w / 2, h / 2 + 4)
})
