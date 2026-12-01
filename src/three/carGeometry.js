// Procedural car models: extruded side profiles with wheel arches, glass cabin, lights,
// trim, and swappable rims. Forward = +Z, left = +X (matches vehicle.js).
import * as THREE from 'three'

const PI = Math.PI
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1)
export function place(g, x, y, z, rx = 0, ry = 0, rz = 0) { g = g.index ? g.toNonIndexed() : g; _q.setFromEuler(_e.set(rx, ry, rz)); _m.compose(_v.set(x, y, z), _q, _s); g.applyMatrix4(_m); return g }
export function merge(list) {
  let n = 0; list = list.map(g => { g = g.index ? g.toNonIndexed() : g; n += g.attributes.position.count; return g })
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0
  for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('uv', new THREE.BufferAttribute(U, 2)); m.computeBoundingSphere(); return m
}
const Bx = (w, h, l) => new THREE.BoxGeometry(w, h, l)

export const BODIES = {
  suv: { L: 4.4, W: 1.86, wr: 0.4, wx: 1.38, cw: 1.66, doors: 4, rails: 1, clad: 1,
    body: [[-2.2, .36], [2.2, .36], [2.26, .62], [2.18, 1.0], [1.0, 1.1], [-2.15, 1.1], [-2.25, .66]],
    cabin: [[-2.05, 1.06], [.98, 1.06], [.32, 1.74], [-1.95, 1.78]], roof: [-1.95, .32, 1.75] },
  hatch: { L: 3.95, W: 1.78, wr: 0.34, wx: 1.27, cw: 1.56, doors: 2,
    body: [[-1.95, .32], [1.95, .32], [2.0, .56], [1.92, .86], [.95, .96], [-1.9, .98], [-2.0, .6]],
    cabin: [[-1.86, .94], [.95, .94], [.3, 1.5], [-1.72, 1.54]], roof: [-1.72, .3, 1.51], spoiler: 'roof' },
  coupe: { L: 4.5, W: 1.86, wr: 0.35, wx: 1.36, cw: 1.56, doors: 2,
    body: [[-2.25, .3], [2.25, .3], [2.33, .5], [2.25, .72], [1.0, .86], [-1.7, .9], [-2.25, .88], [-2.33, .55]],
    cabin: [[-1.85, .88], [.95, .84], [.1, 1.3], [-.9, 1.32]], roof: [-.9, .1, 1.3], spoiler: 'lip' },
  muscle: { L: 4.8, W: 1.92, wr: 0.37, wx: 1.5, cw: 1.62, doors: 2, scoop: 1,
    body: [[-2.4, .34], [2.4, .34], [2.46, .6], [2.4, .92], [.7, .98], [-1.75, 1.0], [-2.4, .98], [-2.48, .62]],
    cabin: [[-1.75, .96], [.7, .96], [-.05, 1.38], [-1.05, 1.4]], roof: [-1.05, -.05, 1.38], spoiler: 'lip' },
  hyper: { L: 4.6, W: 2.0, wr: 0.36, wx: 1.42, cw: 1.48, doors: 2, intakes: 1,
    body: [[-2.3, .28], [2.3, .28], [2.42, .38], [2.3, .6], [.9, .82], [-1.2, .9], [-2.3, .86], [-2.36, .5]],
    cabin: [[-1.45, .84], [.9, .8], [-.05, 1.18], [-.85, 1.2]], roof: [-.85, -.05, 1.18], spoiler: 'wing' }
}

function profileGeo(pts, width, bev, arches) {
  const s = new THREE.Shape()
  if (arches) {
    const y0 = pts[0][1]; s.moveTo(pts[0][0], y0)
    for (const a of arches) { s.lineTo(a.x - a.r, y0); s.lineTo(a.x - a.r, a.y); s.absarc(a.x, a.y, a.r, PI, 0, true); s.lineTo(a.x + a.r, y0) }
    s.lineTo(pts[1][0], y0); for (let i = 2; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1])
  } else { s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]) }
  const d = width - 2 * bev
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 5, curveSegments: 24 })
  g.translate(0, 0, -d / 2); g.rotateY(-PI / 2); g.computeVertexNormals(); return g
}

function wheelGeos(T, style) {
  const r = T.wr, ri = r * 0.68
  const prof = [[ri, -.12], [r - .05, -.13], [r - .012, -.115], [r, -.08], [r, .08], [r - .012, .115], [r - .05, .13], [ri, .12]].map(([a, b]) => new THREE.Vector2(a, b))
  const lg = new THREE.LatheGeometry(prof, 40); lg.rotateZ(PI / 2); lg.computeVertexNormals()
  const tire = merge([lg, place(new THREE.CylinderGeometry(ri, ri, .2, 30, 1, true), 0, 0, 0, 0, 0, PI / 2)])
  const face = style === 'dish' ? .07 : .105
  const parts = [
    place(new THREE.TorusGeometry(ri - .012, style === 'dish' ? .028 : .018, 8, 40), .122, 0, 0, 0, PI / 2, 0),
    place(new THREE.CylinderGeometry(ri, ri, .02, 30), face - .01, 0, 0, 0, 0, PI / 2),
    place(new THREE.CylinderGeometry(.075, .09, .05, 16), face + .03, 0, 0, 0, 0, PI / 2)
  ]
  if (style === 'dish') parts.push(place(new THREE.CylinderGeometry(ri, ri * .92, .06, 30, 1, true), .1, 0, 0, 0, 0, PI / 2))
  const spoke = (n, w, depth, rot = 0) => { for (let k = 0; k < n; k++) { const a = k * 2 * PI / n + rot; parts.push(place(Bx(depth, w, ri * .9), face + .015, Math.sin(a) * ri * .47, Math.cos(a) * ri * .47, a, 0, 0)) } }
  if (style === 'five') spoke(5, .075, .035)
  else if (style === 'ten') { spoke(5, .04, .035); spoke(5, .04, .03, PI / 5 * .55) }
  else if (style === 'mesh') { for (let k = 0; k < 14; k++) { const a = k * 2 * PI / 14; parts.push(place(Bx(.025, .018, ri * .95), face + .015, Math.sin(a) * ri * .47, Math.cos(a) * ri * .47, a + .5, 0, 0)); parts.push(place(Bx(.025, .018, ri * .95), face + .012, Math.sin(a) * ri * .47, Math.cos(a) * ri * .47, a - .5, 0, 0)) } }
  else spoke(6, .06, .03)
  const disc = merge([place(new THREE.CylinderGeometry(r * .5, r * .5, .02, 24), .02, 0, 0, 0, 0, PI / 2)])
  return { tire, rim: merge(parts), disc }
}

const geoCache = {}
function bodyGeo(key) {
  if (geoCache[key]) return geoCache[key]
  const T = BODIES[key], P = { paint: [], glass: [], trim: [], chrome: [], head: [], tail: [], plate: [], carbon: [] }
  const ar = T.wr + .07, bt = T.cabin[0][1], [r0, r1, ry] = T.roof, hw = T.W / 2, n = T.body.length
  const head = [(T.body[2][1] + T.body[3][1]) / 2, (T.body[2][0] + T.body[3][0]) / 2 + .02]
  const tail = [(T.body[n - 1][1] + T.body[n - 2][1]) / 2, (T.body[n - 1][0] + T.body[n - 2][0]) / 2 - .02]
  P.paint.push(profileGeo(T.body, T.W, .075, [{ x: -T.wx, y: T.wr, r: ar }, { x: T.wx, y: T.wr, r: ar }]))
  P.glass.push(profileGeo(T.cabin, T.cw, .05))
  P.paint.push(place(Bx(T.cw + .08, .07, r1 - r0 + .1), 0, ry + .07, (r0 + r1) / 2))
  P.paint.push(place(Bx(T.cw + .05, ry - bt, .12), 0, (ry + bt) / 2, (r0 + r1) / 2 - .15))
  P.paint.push(place(Bx(T.cw + .05, ry - bt - .02, .22), 0, (ry + bt) / 2, r0 + .13))
  for (const s of [-1, 1]) {
    P.chrome.push(place(Bx(.5, .16, .1), s * (hw - .34), head[0], head[1] - .03))
    P.head.push(place(Bx(.44, .11, .1), s * (hw - .34), head[0], head[1]))
    P.head.push(place(Bx(.34, .025, .04), s * (hw - .4), head[0] - .075, head[1] + .03))
    P.trim.push(place(Bx(.46, .15, .08), s * (hw - .3), tail[0], tail[1] + .02))
    P.tail.push(place(Bx(.42, .11, .1), s * (hw - .3), tail[0], tail[1]))
    P.chrome.push(place(Bx(.012, .03, T.cabin[1][0] - T.cabin[0][0] - .3), s * (T.cw / 2 + .035), bt + .03, (T.cabin[0][0] + T.cabin[1][0]) / 2))
    P.paint.push(place(Bx(.2, .11, .15), s * (T.cw / 2 + .14), bt + .14, T.cabin[1][0] - .28))
    P.trim.push(place(Bx(.05, .09, .12), s * (T.cw / 2 + .04), bt + .1, T.cabin[1][0] - .28))
    const dz = T.doors === 4 ? [.75, -.3, -1.3] : [.72, -.72]
    dz.forEach(z => P.trim.push(place(Bx(.012, .46, .022), s * (hw + .003), bt - .32, z)))
    ;(T.doors === 4 ? [.3, -.75] : [-.45]).forEach(z => P.chrome.push(place(Bx(.03, .04, .18), s * (hw + .01), bt - .16, z)))
    P.trim.push(place(Bx(.03, .12, 2 * (T.wx - ar) - .1), s * (hw + .004), .42, 0))
    if (T.clad) P.trim.push(place(Bx(.03, .17, 2 * (T.wx - ar) - .14), s * (hw + .006), .47, 0))
    if (T.rails) P.chrome.push(place(Bx(.05, .06, r1 - r0 - .2), s * (T.cw / 2 - .12), ry + .15, (r0 + r1) / 2))
    if (T.intakes) P.carbon.push(place(Bx(.04, .22, .7), s * (hw + .01), .6, -.75))
    // exhaust tips
    P.chrome.push(place(new THREE.CylinderGeometry(.045, .05, .14, 14), s * .42, .3, -T.L / 2 - .02, PI / 2, 0, 0))
  }
  P.trim.push(place(Bx(.86, .2, .08), 0, head[0] - .05, head[1] - .04))
  P.chrome.push(place(Bx(.7, .022, .09), 0, head[0] + .03, head[1] - .03))
  for (const s of [-1, 1]) { P.trim.push(place(Bx(T.W - .02, .18, .22), 0, .44, s * (T.L / 2 + .02))); P.plate.push(place(Bx(.52, .12, .02), 0, .58, s * (T.L / 2 + .14))) }
  if (T.scoop) P.carbon.push(place(Bx(.5, .1, .8), 0, .99, 1.5))
  if (T.spoiler === 'wing') { P.carbon.push(place(Bx(1.7, .04, .32), 0, 1.22, -2.05, -.12)); for (const s of [-1, 1]) P.carbon.push(place(Bx(.04, .32, .14), s * .6, 1.04, -2.05)) }
  else if (T.spoiler === 'lip') P.paint.push(place(Bx(1.5, .05, .2), 0, T.body[T.body.length - 2][1] + .06, -T.L / 2 + .2, -.15))
  else if (T.spoiler === 'roof') P.paint.push(place(Bx(1.3, .05, .3), 0, ry + .07, r0 - .1, .15))
  const out = { T, head, tail }
  for (const k in P) if (P[k].length) out[k] = merge(P[k])
  return geoCache[key] = out
}
const wheelCache = {}
const wheelFor = (key, style) => wheelCache[key + style] || (wheelCache[key + style] = wheelGeos(BODIES[key], style))

// ---- materials ----
const shared = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0x0a0f14, metalness: .3, roughness: .04, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.8 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x141517, roughness: .6, metalness: .2 }),
  carbon: new THREE.MeshPhysicalMaterial({ color: 0x1b1c1f, roughness: .35, metalness: .4, clearcoat: 1, clearcoatRoughness: .1 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xdfe2e6, roughness: .12, metalness: 1 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x1a1a1b, roughness: .88, side: THREE.DoubleSide }),
  disc: new THREE.MeshStandardMaterial({ color: 0x6d6f73, roughness: .4, metalness: .9 }),
  caliper: new THREE.MeshStandardMaterial({ color: 0xd8261c, roughness: .4, metalness: .2 }),
  headOff: new THREE.MeshPhysicalMaterial({ color: 0xdfe6ea, roughness: .05, metalness: .6, clearcoat: 1 }),
  tailOff: new THREE.MeshPhysicalMaterial({ color: 0x6a0b08, roughness: .1, clearcoat: 1 }),
  plate: new THREE.MeshStandardMaterial({ color: 0xf1f0ea, roughness: .45 })
}
const paintCache = {}
export function paintMat(color, finish = 'metallic') {
  const k = color + finish; if (paintCache[k]) return paintCache[k]
  const p = finish === 'matte' ? { metalness: .15, roughness: .62, clearcoat: 0 }
    : finish === 'pearl' ? { metalness: .35, roughness: .2, clearcoat: 1, clearcoatRoughness: .03, iridescence: .7, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 600] }
      : { metalness: .55, roughness: .26, clearcoat: 1, clearcoatRoughness: .04 }
  return paintCache[k] = new THREE.MeshPhysicalMaterial({ color, envMapIntensity: 1.3, ...p })
}
const rimCache = {}
const rimMat = c => rimCache[c] || (rimCache[c] = new THREE.MeshStandardMaterial({ color: c, roughness: .22, metalness: 1 }))
let shadowTex = null
function getShadowTex() {
  if (shadowTex) return shadowTex
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return shadowTex = new THREE.CanvasTexture(c)
}

// mode: 'player' | 'ai' | 'traffic' | 'parked' | 'show'
export function buildCar({ body = 'suv', paint = '#c2271a', finish = 'metallic', rim = 'five', rimColor = '#c9ccd1', mode = 'player', shadow = true } = {}) {
  const G = bodyGeo(body), T = G.T, root = new THREE.Group(), bodyG = new THREE.Group(); root.add(bodyG)
  const lit = mode !== 'parked'
  const headMat = lit ? new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d0, emissiveIntensity: 2.2, roughness: .08, toneMapped: false }) : shared.headOff
  const tailMat = lit ? new THREE.MeshStandardMaterial({ color: 0x3a0000, emissive: 0xff1a10, emissiveIntensity: 1.2, roughness: .2, toneMapped: false }) : shared.tailOff
  const mats = { paint: paintMat(paint, finish), head: headMat, tail: tailMat }
  for (const k of ['paint', 'glass', 'trim', 'chrome', 'head', 'tail', 'plate', 'carbon']) {
    if (!G[k]) continue
    const me = new THREE.Mesh(G[k], mats[k] || shared[k]); me.castShadow = k !== 'plate' && k !== 'head'; me.receiveShadow = k === 'paint'
    bodyG.add(me)
  }
  if (shadow) { const sh = new THREE.Mesh(new THREE.PlaneGeometry(T.W + .8, T.L + 1), new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false, opacity: .75 })); sh.rotation.x = -PI / 2; sh.position.y = .015; sh.renderOrder = 1; root.add(sh) }
  const W = wheelFor(body, rim), rm = rimMat(rimColor), pivots = [], spins = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * (T.W / 2 - .15), T.wr, sz * T.wx)
    const sp = new THREE.Group(), inner = new THREE.Group(); if (sx < 0) inner.rotation.y = PI
    const t = new THREE.Mesh(W.tire, shared.tire), r = new THREE.Mesh(W.rim, rm), d = new THREE.Mesh(W.disc, shared.disc)
    t.castShadow = r.castShadow = true; inner.add(t, r, d); sp.add(inner); piv.add(sp)
    const cal = new THREE.Mesh(Bx(.06, .12, .16), shared.caliper); cal.position.set(sx > 0 ? .04 : -.04, .12, -.12 * sz); piv.add(cal)
    root.add(piv); spins.push(sp); if (sz > 0) pivots.push(piv)
  }
  root.userData = { body: bodyG, pivots, spins, headMat, tailMat, T, hw: T.W / 2, hl: T.L / 2 + .08, exhaust: [[.42, .3, -T.L / 2 - .1], [-.42, .3, -T.L / 2 - .1]] }
  return root
}

// Per-frame animation helper
export function animateCar(car, { steer = 0, roll = 0, pitch = 0, spin = 0, brake = false, reverse = false, boost = false }) {
  const u = car.userData
  u.pivots.forEach(p => p.rotation.y = steer)
  u.spins.forEach(s => s.rotation.x += spin / u.T.wr)
  u.body.rotation.z = roll; u.body.rotation.x = pitch
  if (u.tailMat.emissive) { u.tailMat.emissiveIntensity = brake ? 6 : reverse ? 3 : 1.2; u.tailMat.emissive.setHex(reverse && !brake ? 0xfff0e0 : 0xff1a10) }
}
