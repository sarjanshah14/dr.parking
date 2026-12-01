import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { RACES } from '../data/races'
import { CARS, carById, tune } from '../data/cars'
import { useProfile, useGame, useHud, hudMsg, customFor } from '../store'
import { Vehicle, sat } from '../game/vehicle'
import { Track, trackMeshes } from '../game/track'
import { input, steerInput, gasInput, brakeInput } from '../game/input'
import { audioFrame, sfx } from '../game/audio'
import { buildCar, animateCar, place, merge } from '../three/carGeometry'
import { makeFX, carEffects } from '../three/fx'
import { asphalt, wetRough, concrete, grass, tiled, roadLanes, facade, facadeEmissive, facadeRough, neonSign, checker, rng } from '../three/textures'
import { Atmosphere, Effects, CameraRig } from '../three/common'
import { mapState } from '../game/mapState'
import { setCmd, CAMS, CAM_NAMES } from '../game/commands'

const PI = Math.PI
const Bx = (w, h, l) => new THREE.BoxGeometry(w, h, l)
const NAMES = ['Kaito', 'Vex', 'Nova', 'Ravi', 'Zane', 'Mika', 'Ortiz']
const AI_COL = ['#ff2bd6', '#35e0ff', '#f2b705', '#3ddc84', '#ff6a00', '#f2f2ee']

function scenery(T, R) {
  const g = new THREE.Group(), r = rng(R.id.length * 131 + 7), night = R.mood === 'night'
  const coarse = []; for (let i = 0; i < T.n; i += 4) coarse.push([T.x[i], T.z[i]])
  const clear = (x, z, rad) => coarse.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > (T.width / 2 + rad) ** 2)
  // buildings / containers merged per texture variant
  const groups = {}
  const addBox = (key, x, z, w, d, h, rot, y0 = 0) => {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) { const face = Math.floor(i / 4); const fw = face < 2 ? d : w; uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(fw / 12)), uv.getY(i) * Math.max(1, Math.round(h / 26))) }
    geo.rotateY(rot); geo.translate(x, h / 2 + y0, z); (groups[key] = groups[key] || []).push(geo)
  }
  const signs = []
  if (R.id !== 'harbour') {
    for (let s = 0; s < T.len; s += 22) for (const side of [1, -1]) {
      const p = T.at(s, side * (T.width / 2 + 9 + r() * 14)), w = 10 + r() * 14, d = 10 + r() * 10, h = night ? 18 + r() * 60 : 8 + r() * 22
      if (!clear(p.x, p.z, Math.max(w, d) * .72 + 3)) continue
      addBox('b' + ((r() * 4) | 0), p.x, p.z, w, d, h, p.h)
      if (night && r() < .45) signs.push({ p, side, w, d, h })
    }
  } else {
    const cc = ['#b8361f', '#1f5fa8', '#2e7d4f', '#d9a420', '#7a3fa0', '#c4c4c4']
    for (let s = 0; s < T.len; s += 9) for (const side of [1, -1]) {
      if (r() < .35) continue
      const p = T.at(s, side * (T.width / 2 + 4 + r() * 16)), stack = 1 + (r() * 3 | 0)
      if (!clear(p.x, p.z, 7.5)) continue
      const rot = p.h + (r() < .5 ? 0 : PI / 2)
      for (let k = 0; k < stack; k++) addBox('c' + ((r() * cc.length) | 0), p.x, p.z, 2.45, 12.2, 2.6, rot + (r() - .5) * .08, k * 2.6)
    }
  }
  for (const key in groups) {
    let mat
    if (key[0] === 'b') { const seed = +key[1] + (night ? 10 : 1); mat = new THREE.MeshStandardMaterial({ map: facade(seed, night), emissiveMap: facadeEmissive(seed, night), emissive: 0xffffff, emissiveIntensity: night ? 1.6 : .05, roughnessMap: facadeRough(), roughness: 1, metalness: .05 }) }
    else { const cc = ['#b8361f', '#1f5fa8', '#2e7d4f', '#d9a420', '#7a3fa0', '#c4c4c4']; mat = new THREE.MeshStandardMaterial({ color: cc[+key.slice(1)], roughness: .6, metalness: .3 }) }
    const m = new THREE.Mesh(merge(groups[key]), mat); m.castShadow = m.receiveShadow = true; g.add(m)
  }
  // neon signs
  const words = ['NOS', 'DRIFT', 'YELLOW BAY', '24/7', 'RAMEN', 'GARAGE', 'TURBO', 'NEON']
  const nc = ['#ff2bd6', '#35e0ff', '#ffcf33', '#ff4d4d', '#7a5cff', '#3ddc84']
  signs.slice(0, 26).forEach((b, i) => {
    const tex = neonSign(words[i % words.length], nc[i % nc.length])
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(3, 3, 3), depthWrite: false }))
    // on the building face that looks at the track
    const nx = -Math.cos(b.p.h) * b.side, nz = Math.sin(b.p.h) * b.side
    m.position.set(b.p.x + nx * (b.w / 2 + .15), Math.min(b.h - 3, 6 + (i % 3) * 4), b.p.z + nz * (b.w / 2 + .15)); m.rotation.y = Math.atan2(nx, nz)
    g.add(m)
  })
  // street lamps (instanced)
  const lampPts = []
  for (let s = 0; s < T.len; s += R.id === 'highway' ? 45 : 34) for (const side of [1, -1]) { const p = T.at(s, side * (T.width / 2 + 1.4)); lampPts.push([p.x, p.z, p.h, side]) }
  const pole = merge([place(new THREE.CylinderGeometry(.08, .12, 8, 8), 0, 4, 0), place(Bx(.1, .1, 2.2), 0, 7.95, 1.1)])
  const head = place(Bx(.4, .12, .8), 0, 7.86, 2.1)
  const poles = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: 0x3b3e43, roughness: .5, metalness: .6 }), lampPts.length)
  const heads = new THREE.InstancedMesh(head, new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: R.mood === 'day' ? 0x000000 : 0xffcf8a, emissiveIntensity: 5, toneMapped: false }), lampPts.length)
  const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3()
  lampPts.forEach(([x, z, h, side], i) => { q.setFromEuler(e.set(0, h + (side > 0 ? -PI / 2 : PI / 2), 0)); mm.compose(pv.set(x, 0, z), q, one); poles.setMatrixAt(i, mm); heads.setMatrixAt(i, mm) })
  poles.castShadow = true; g.add(poles, heads)
  // trees for day/dusk tracks
  if (!night && !location.search.includes('notrees')) {
    const tp = []; for (let s = 0; s < T.len; s += 14) for (const side of [1, -1]) { const p = T.at(s, side * (T.width / 2 + 5 + r() * 25)); if (clear(p.x, p.z, 3)) tp.push([p.x, p.z, .8 + r() * .6]) }
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.6, 2), new THREE.MeshStandardMaterial({ color: R.mood === 'dusk' ? 0x3a5a28 : 0x2f6a24, roughness: .85 }), tp.length)
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .2, 3, 7), new THREE.MeshStandardMaterial({ color: 0x4a3627 }), tp.length)
    tp.forEach(([x, z, s], i) => { mm.compose(pv.set(x, 3.6 * s, z), q.identity(), new THREE.Vector3(s, s * 1.2, s)); crown.setMatrixAt(i, mm); mm.compose(pv.set(x, 1.5 * s, z), q, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(i, mm) })
    crown.castShadow = trunk.castShadow = true; g.add(crown, trunk)
  }
  if (R.id === 'highway' && !location.search.includes('nomtn')) { // distant mountains
    for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2, m = new THREE.Mesh(new THREE.ConeGeometry(160 + r() * 120, 120 + r() * 120, 7), new THREE.MeshStandardMaterial({ color: 0x5a4a5a, roughness: 1 })); m.position.set(150 + Math.cos(a) * 1500, 40, 1200 + Math.sin(a) * 1700); g.add(m) }
  }
  if (R.id === 'harbour') { // water + cranes
    const water = new THREE.Mesh(new THREE.PlaneGeometry(2000, 800), new THREE.MeshStandardMaterial({ color: 0x1d4f6b, roughness: .12, metalness: .4 })); water.rotation.x = -PI / 2; water.position.set(0, -.6, -330); g.add(water)
    for (let i = 0; i < 4; i++) { const cr = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xd9a420, roughness: .5, metalness: .4 }); for (const dx of [-5, 5]) { const l = new THREE.Mesh(Bx(1, 30, 1), m); l.position.set(dx, 15, 0); cr.add(l) } const b = new THREE.Mesh(Bx(40, 2, 2), m); b.position.set(10, 30, 0); cr.add(b); cr.position.set(-140 + i * 70, 0, -90); cr.traverse(o => o.castShadow = true); g.add(cr) }
  }
  return g
}

export default function RaceScene({ index }) {
  const R = RACES[index], runKey = useGame(s => s.runKey), { scene } = useThree()
  const T = useMemo(() => new Track(R.pts, { closed: R.kind !== 'sprint', width: R.width }), [index])
  const prof = useProfile.getState(), carDef = carById(prof.selected), cust = customFor(prof, prof.selected)
  const reflections = useProfile(s => s.settings.reflections)
  const v = useRef(null), S = useRef(null), camState = useRef({ mode: 'chase' }), camIdx = useRef(0)
  const night = R.mood === 'night'

  const world = useMemo(() => {
    const g = new THREE.Group()
    const lanes = R.id === 'highway' ? 4 : R.id === 'downtown' ? 4 : 2
    const lt = tiled(roadLanes(lanes, '#f2f0e8', R.id === 'highway' ? '#f2f0e8' : '#f2b705'), 1, 1)
    const roadMat = new THREE.MeshStandardMaterial({ map: lt, roughness: R.wet ? .35 : .85, metalness: R.wet ? .15 : 0, side: THREE.DoubleSide, transparent: !!R.wet && reflections, opacity: R.wet && reflections ? .78 : 1, polygonOffset: true, polygonOffsetFactor: -1 })
    const wallMat = new THREE.MeshStandardMaterial({ map: tiled(concrete(), 30, 1), color: night ? 0x777a82 : 0xcfcac0, roughness: .8, side: THREE.DoubleSide })
    const stripMat = night ? new THREE.MeshBasicMaterial({ color: new THREE.Color(R.id === 'neon' ? '#ff2bd6' : '#35e0ff').multiplyScalar(3), toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0xd8261c, side: THREE.DoubleSide })
    if (!location.search.includes('notrack')) g.add(trackMeshes(T, { roadMat, wallMat, stripMat }))
    // start/finish
    const sAt = T.at(R.kind === 'sprint' ? T.len - 8 : 0), s0 = T.at(0)
    for (const p of R.kind === 'sprint' ? [s0, sAt] : [s0]) {
      const lg = new THREE.Group(); lg.position.set(p.x, 0, p.z); lg.rotation.y = p.h
      const pl = new THREE.MeshStandardMaterial({ color: 0x222428, metalness: .6, roughness: .4 })
      for (const s of [-1, 1]) { const post = new THREE.Mesh(Bx(.6, 7, .6), pl); post.position.set(s * (T.width / 2 + 1), 3.5, 0); post.castShadow = true; lg.add(post) }
      const beamM = new THREE.Mesh(Bx(T.width + 2.6, 1.2, .8), pl); beamM.position.y = 7; lg.add(beamM)
      const glow = new THREE.Mesh(Bx(T.width + 2.4, .25, .85), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffcf33').multiplyScalar(4), toneMapped: false })); glow.position.y = 6.45; lg.add(glow)
      const ck = new THREE.Mesh(new THREE.PlaneGeometry(T.width, 2), new THREE.MeshBasicMaterial({ map: tiled(checker(), 6, 1), side: THREE.DoubleSide })); ck.rotation.x = -PI / 2; ck.position.y = .04; lg.add(ck)
      g.add(lg)
    }
    // drift zone decals
    for (const [a, b] of R.zones || []) for (let s = a * T.len; s < b * T.len; s += 6) {
      const p = T.at(s), m = new THREE.Mesh(new THREE.PlaneGeometry(T.width - 1, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2bd6').multiplyScalar(1.8), transparent: true, opacity: .35, toneMapped: false, depthWrite: false }))
      m.rotation.order = 'YXZ'; m.rotation.set(-PI / 2, p.h, 0); m.position.set(p.x, .04, p.z); g.add(m)
    }
    if (!location.search.includes('noscen')) g.add(scenery(T, R))
    return g
  }, [T, reflections])

  // ground
  const groundSize = 4000
  const groundTex = useMemo(() => tiled(night ? asphalt() : R.id === 'harbour' ? concrete() : grass(), groundSize / (night ? 10 : 6), groundSize / (night ? 10 : 6)), [index])
  const roughTex = useMemo(() => tiled(wetRough(), groundSize / 20, groundSize / 20), [])
  const center = useMemo(() => { let x = 0, z = 0; for (let i = 0; i < T.n; i++) { x += T.x[i]; z += T.z[i] } return [x / T.n, z / T.n] }, [T])

  const player = useMemo(() => buildCar({ body: carDef.body, paint: cust.paint, finish: cust.finish, rim: cust.rim, rimColor: cust.rimColor, mode: 'player' }), [runKey, index])

  useEffect(() => {
    const t = tune(carDef, cust.up), veh = new Vehicle(t, { halfW: player.userData.hw, halfL: player.userData.hl })
    const fx = makeFX(scene), r = rng(runKey * 31 + index * 7 + 3)
    // grid: player in the middle of the pack
    const nAI = R.ai, slots = []; for (let k = 0; k <= nAI; k++) slots.push({ s: (R.kind === 'sprint' ? 30 : T.len) - 12 - Math.floor(k / 2) * 9, off: (k % 2 ? -1 : 1) * T.width * .2 })
    const pSlot = slots[Math.min(nAI, Math.ceil(nAI / 2) + (nAI ? 1 : 0))] || slots[0]
    const g0 = T.at(T.wrap(pSlot.s), pSlot.off); veh.place(g0.x, g0.z, g0.h); v.current = veh; window.__yb = { veh, car: player, scene }
    const ais = []
    let si = 0
    for (let k = 0; k < nAI; k++) {
      if (slots[si] === pSlot) si++
      const sl = slots[si++], cd = CARS[(k + 1 + index) % CARS.length]
      const o = buildCar({ body: cd.body, paint: AI_COL[k % AI_COL.length], finish: k % 3 === 2 ? 'pearl' : 'metallic', rim: ['ten', 'mesh', 'five', 'dish'][k % 4], rimColor: k % 2 ? '#2a2b2e' : '#c9ccd1', mode: 'ai' }); scene.add(o)
      const skill = R.skill[0] + (R.skill[1] - R.skill[0]) * (k / Math.max(1, nAI - 1)) * (.8 + r() * .4)
      ais.push({ o, s: T.wrap(sl.s), lap: R.kind === 'sprint' ? 0 : -1, off: sl.off, offT: sl.off, v: 0, top: t.top * skill, aLat: t.grip * 1.45 * (.92 + skill * .12), name: NAMES[k], color: AI_COL[k % AI_COL.length], hw: o.userData.hw, hl: o.userData.hl, done: false, finishT: 0, h: 0 })
    }
    // traffic
    const traffic = []
    const tcols = ['#f4f4f2', '#c3c8ce', '#16181c', '#2a2f6b', '#7d8288', '#8b1e3f', '#0d8f7a']
    for (let k = 0; k < (location.search.includes('notraffic') ? 0 : R.traffic || 0); k++) {
      const both = R.trafficDir === 'both', dir = both && k % 2 ? -1 : 1
      const laneOffs = R.id === 'highway' ? [-6.9, -2.3, 2.3, 6.9] : dir > 0 ? [2.5, 7] : [-2.5, -7]
      const off = laneOffs[k % laneOffs.length], s = T.wrap(60 + (T.len - 120) * (k + r() * .6) / R.traffic)
      const o = buildCar({ body: ['suv', 'hatch', 'coupe', 'suv'][k % 4], paint: tcols[k % tcols.length], mode: 'traffic' }); scene.add(o)
      traffic.push({ o, s, off, dir, v: 14 + r() * 8, hw: o.userData.hw, hl: o.userData.hl, passed: false })
    }
    S.current = { fx, ais, traffic, veh, t: 0, cd: 3.6, started: false, lap: R.kind === 'sprint' ? 0 : -1, lastS: 0, half: false, laps: R.laps, lapT: 0, best: 1e9, done: false, endT: 0, hudT: 0, hint: -1, stuck: 0, drift: { pts: 0, bank: 0, combo: 1, comboT: 0, off: 0 }, score: 0, near: 0, wrong: 0, lights: [] }
    const st = S.current
    { const n = T.nearest(veh.x, veh.z); st.hint = n.i; st.lastS = n.s }
    if (night) for (const sd of [-1, 1]) { const sp = new THREE.SpotLight(0xfff1d6, 500, 70, .45, .5, 1.3); sp.position.set(sd * .6, .8, 2.2); sp.target.position.set(sd * .9, 0, 20); player.add(sp, sp.target); st.lights.push(sp) }
    // minimap
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i <= T.n; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]) }
    mapState.bounds = { x0: x0 - 30, x1: x1 + 30, z0: z0 - 30, z1: z1 + 30 }; mapState.follow = R.id === 'highway'; mapState.target = null
    mapState.drawStatic = (g, X, Z, s) => {
      g.fillStyle = night ? '#0d0e14' : R.id === 'harbour' ? '#3c4046' : '#2c4a22'; g.fillRect(0, 0, 4000, 4000)
      g.lineJoin = g.lineCap = 'round'; g.strokeStyle = night ? '#3a3d48' : '#55585f'; g.lineWidth = Math.max(3, T.width * s); g.beginPath()
      for (let i = 0; i <= T.n; i++) { const xx = X(T.x[i]), zz = Z(T.z[i]); i ? g.lineTo(xx, zz) : g.moveTo(xx, zz) } if (T.closed) g.closePath(); g.stroke()
      for (const [a, b] of R.zones || []) { g.strokeStyle = 'rgba(255,43,214,.7)'; g.lineWidth = Math.max(2, T.width * s * .5); g.beginPath(); for (let ss = a * T.len; ss < b * T.len; ss += 4) { const p = T.at(ss); ss === a * T.len ? g.moveTo(X(p.x), Z(p.z)) : g.lineTo(X(p.x), Z(p.z)) } g.stroke() }
      const f = T.at(R.kind === 'sprint' ? T.len - 8 : 0); g.fillStyle = '#ffcf33'; g.beginPath(); g.arc(X(f.x), Z(f.z), Math.max(3, 4 * s), 0, 7); g.fill()
    }
    mapState.version++
    setCmd({ toggleGear: () => { }, cycleCam: () => { camIdx.current = (camIdx.current + 1) % CAMS.race.length; camState.current.mode = CAMS.race[camIdx.current]; hudMsg(CAM_NAMES[camState.current.mode] + ' camera') } })
    useHud.setState({ laps: R.kind === 'sprint' ? 0 : R.laps, lap: 1, total: nAI + 1, pos: 1, countdown: 3, objective: R.name, strikes: 0, drift: 0, driftCombo: 1, nitro: 1 })
    return () => { fx.dispose(); ais.forEach(a => scene.remove(a.o)); traffic.forEach(t => scene.remove(t.o)); st.lights.forEach(l => l.parent && l.parent.remove(l)); S.current = null }
  }, [runKey, index])

  useFrame((state, rawDt) => {
    const st = S.current; if (!st) return
    const dt = Math.min(rawDt, 1 / 20), veh = st.veh, paused = useGame.getState().paused
    if (paused) { audioFrame(dt, { live: false }); return }
    // countdown
    if (!st.started) {
      const prev = Math.ceil(st.cd); st.cd -= dt; const now = Math.ceil(st.cd)
      if (now !== prev && now > 0 && now <= 3) { sfx.beep(660, .12, .18); useHud.setState({ countdown: now }) }
      if (st.cd <= 0) { st.started = true; sfx.go(); useHud.setState({ countdown: 0 }); setTimeout(() => useHud.setState({ countdown: -1 }), 800) }
    }
    const live = st.started && !st.done
    const ctl = live ? { steer: steerInput(), gas: gasInput(), brake: brakeInput(), hand: input.hand, nitro: input.nitro } : { steer: !st.started ? steerInput() : 0, gas: 0, brake: 1, hand: st.done ? 1 : 0 }
    const wasBoost = veh.boosting
    // slipstream
    let draft = false
    if (live) for (const o of [...st.ais, ...st.traffic]) {
      const p = T.at(o.s, o.off), dx = p.x - veh.x, dz = p.z - veh.z, fwd = dx * Math.sin(veh.h) + dz * Math.cos(veh.h), lat = dx * Math.cos(veh.h) - dz * Math.sin(veh.h)
      if (fwd > 4 && fwd < 24 && Math.abs(lat) < 1.6 && veh.vf > 18) { draft = true; break }
    }
    veh.step(dt, ctl, { drag: draft ? -2.4 : 0 })
    if (!st.started) { veh.vx = veh.vz = 0 }
    if (veh.boosting && !wasBoost) sfx.nitroOn()
    // track walls
    const n = T.nearest(veh.x, veh.z, st.hint); st.hint = n.i
    const lim = T.width / 2 - veh.hw * .9
    if (Math.abs(n.lat) > lim) {
      const sgn = Math.sign(n.lat), nx = -Math.cos(n.h) * sgn, nz = Math.sin(n.h) * sgn
      const imp = veh.bounce(nx, nz, Math.abs(n.lat) - lim, .2)
      if (imp > 2) { veh.shake = Math.min(.8, imp * .05); const px = veh.x - nx * veh.hw, pz = veh.z - nz * veh.hw; st.fx.crash(px, .5, pz, Math.min(1, imp / 18), false); sfx.crash(Math.min(1, imp / 20), 'wall'); if (imp > 6) { st.drift.pts = 0; st.drift.combo = 1 } }
      else if (Math.hypot(veh.vx, veh.vz) > 6) { if (Math.random() < .5) st.fx.spark.spawn(veh.x - nx * veh.hw, .3, veh.z - nz * veh.hw, -veh.vx * .3 + (Math.random() - .5) * 2, 1 + Math.random() * 2, -veh.vz * .3 + (Math.random() - .5) * 2, .3, .1, 0, 3, 1.8, .5, 1, 10, .5) }
    }
    if (!T.closed && (n.s < 2 && n.i === 0)) veh.bounce(Math.sin(T.h[0]), Math.cos(T.h[0]), .05, .2)
    // progress & laps
    if (live) {
      st.t += dt; st.lapT += dt
      if (T.closed) {
        if (n.s > T.len * .4 && n.s < T.len * .6) st.half = true
        if (st.lastS > T.len - 40 && n.s < 40) { // crossed the line forward
          if (st.lap >= 0 && st.half) { st.best = Math.min(st.best, st.lapT); hudMsg(`Lap ${st.lap + 1}: ${st.lapT.toFixed(2)}s`) }
          if (st.half || st.lap < 0) { st.lap++; st.lapT = 0; st.half = false }
          if (st.lap >= st.laps) finish()
        } else if (st.lastS < 40 && n.s > T.len - 40 && st.lap >= 0) { st.lap--; st.half = true }
      } else { st.lap = 0; if (n.s >= T.len - 10) finish() }
      st.lastS = n.s
      // wrong way & stuck reset
      const along = Math.cos(veh.h - n.h)
      st.wrong = along < -.3 && Math.abs(veh.vf) > 5 ? st.wrong + dt : 0
      if (st.wrong > .8 && st.wrong - dt <= .8) hudMsg('Wrong way!')
      st.stuck = Math.abs(veh.vf) < 1.2 && ctl.gas > .5 ? st.stuck + dt : 0
      if (st.stuck > 2.5) { const p = T.at(n.s, 0); veh.place(p.x, p.z, p.h); st.stuck = 0; hudMsg('Back on track') }
      // passive nitro
      veh.nitro = Math.min(1, veh.nitro + dt * (.012 + (draft ? .07 : 0) + (veh.drifting ? .09 : 0)))
    }
    const progress = (st.lap) * T.len + n.s
    // AI
    for (const a of st.ais) {
      if (!st.started) { place(a); continue }
      if (a.done) { a.v = Math.max(0, a.v - 8 * dt); a.s = T.wrap(a.s + a.v * dt); place(a); continue }
      const curv = T.maxCurv(a.s, 30 + a.v * 1.6), vmax = Math.min(a.top, Math.sqrt(a.aLat / Math.max(curv, 1e-4)))
      const aProg = a.lap * T.len + a.s, gap = progress - aProg
      const band = gap > 40 ? 1.12 : gap < -80 ? .9 : 1
      const target = vmax * band
      a.v += Math.max(-18 * dt, Math.min((a.v < 20 ? 9 : 6) * dt, target - a.v))
      // avoid player & each other
      const near = [...st.ais.filter(b => b !== a).map(b => ({ s: b.s, off: b.off })), { s: n.s, off: n.lat }]
      let blocked = false
      for (const o of near) { let ds = o.s - a.s; if (T.closed) ds = ((ds + T.len * 1.5) % T.len) - T.len / 2; if (ds > 0 && ds < 10 && Math.abs(o.off - a.off) < 2.3) { blocked = true; a.offT = o.off > 0 ? o.off - 3.2 : o.off + 3.2 } }
      for (const t of st.traffic) { let ds = t.s - a.s; if (T.closed) ds = ((ds + T.len * 1.5) % T.len) - T.len / 2; if (ds > 0 && ds < 22 && Math.abs(t.off - a.off) < 2.4) { a.offT = t.off > 0 ? t.off - 3.4 : t.off + 3.4; blocked = true } }
      if (!blocked && Math.random() < dt * .4) a.offT = (Math.random() - .5) * T.width * .5
      a.offT = Math.max(-T.width / 2 + 1.6, Math.min(T.width / 2 - 1.6, a.offT))
      a.off += (a.offT - a.off) * Math.min(1, dt * 1.2)
      const before = a.s; a.s = T.wrap(a.s + a.v * dt)
      if (T.closed && before > T.len - 30 && a.s < 30) { a.lap++; if (a.lap >= st.laps) { a.done = true; a.finishT = st.t } }
      if (!T.closed && a.s >= T.len - 10 && !a.done) { a.done = true; a.finishT = st.t }
      place(a)
      // collision with player
      const r = sat(veh.obb(), { x: a.x, z: a.z, h: a.h, hw: a.hw, hd: a.hl })
      if (r) { const imp = veh.bounce(r.nx, r.nz, r.depth + .02, .3); a.v *= .97; a.off -= r.nx * .3; if (imp > 2) { sfx.crash(Math.min(1, imp / 15), 'car'); st.fx.crash((veh.x + a.x) / 2, .6, (veh.z + a.z) / 2, Math.min(1, imp / 12), false); veh.shake = .3 } }
    }
    function place(a) { const p = T.at(a.s, a.off); a.x = p.x; a.z = p.z; a.h = p.h + (a.off - (a.lastOff ?? a.off)) * .8; a.lastOff = a.off; a.o.position.set(p.x, 0, p.z); a.o.rotation.y = a.h; animateCar(a.o, { spin: a.v * dt, steer: (a.offT - a.off) * .05 }) }
    // traffic
    for (const t of st.traffic) {
      let gap = 1e9
      for (const o of st.traffic) { if (o === t || o.dir !== t.dir || Math.abs(o.off - t.off) > 1) continue; let ds = (o.s - t.s) * t.dir; if (T.closed) ds = ((ds + T.len * 1.5) % T.len) - T.len / 2; if (ds > 0 && ds < gap) gap = ds }
      const want = gap < 12 ? Math.max(0, gap - 8) : 18; t.v += Math.max(-8 * dt, Math.min(2 * dt, want - t.v))
      t.s = T.closed ? T.wrap(t.s + t.v * t.dir * dt) : t.s + t.v * dt
      if (!T.closed && t.s > T.len - 5) t.s = 20
      const p = T.at(t.s, t.off); t.x = p.x; t.z = p.z; t.h = p.h + (t.dir < 0 ? PI : 0)
      t.o.position.set(p.x, 0, p.z); t.o.rotation.y = t.h; animateCar(t.o, { spin: t.v * dt, brake: t.v < 10 })
      if (live) {
        const r = sat(veh.obb(), { x: t.x, z: t.z, h: t.h, hw: t.hw, hd: t.hl })
        if (r) { const imp = veh.bounce(r.nx, r.nz, r.depth + .02, .35); if (imp > 1.5) { sfx.crash(Math.min(1, imp / 14), 'car'); st.fx.crash((veh.x + t.x) / 2, .6, (veh.z + t.z) / 2, Math.min(1, imp / 10), true); veh.shake = .5; t.v *= .5; st.drift.pts = 0 } }
        // near miss
        const dx = t.x - veh.x, dz = t.z - veh.z, d = Math.hypot(dx, dz)
        if (d < 4.2 && !t.passed && veh.speed > 20 && !r) { t.passed = true; veh.nitro = Math.min(1, veh.nitro + .12); hudMsg('Near miss  +NOS'); sfx.whoosh(1); st.score += 250 }
        if (d > 25) t.passed = false
      }
    }
    // drift scoring
    const dr = st.drift, slipDeg = Math.abs(veh.slip) * 180 / PI
    if (live && veh.drifting && veh.speed > 8 && slipDeg > 10) {
      const zm = (R.zones || []).some(([a, b]) => n.s > a * T.len && n.s < b * T.len) ? 2 : 1
      dr.pts += slipDeg * veh.speed * dt * .9 * dr.combo * zm; dr.comboT += dt; dr.off = 0
      if (dr.comboT > 2 && dr.combo < 5) { dr.combo++; dr.comboT = 0 }
    } else if (dr.pts > 0) { dr.off += dt; if (dr.off > .7) { dr.bank += Math.round(dr.pts); if (dr.pts > 1000) hudMsg(`+${Math.round(dr.pts).toLocaleString()} drift`); dr.pts = 0; dr.combo = 1; dr.comboT = 0 } }
    // visuals
    player.position.set(veh.x, 0, veh.z); player.rotation.set(0, veh.h, 0)
    const braking = ctl.brake > .1 && veh.vf > .5 || ctl.hand
    animateCar(player, { steer: veh.steer, roll: veh.roll, pitch: veh.pitch, spin: veh.vf * dt, brake: braking, reverse: veh.vf < -.3 })
    const skid = Math.min(1, Math.max(veh.drifting ? Math.min(1, Math.abs(veh.slip) * 2.4) : 0, ctl.hand && veh.speed > 6 ? .7 : 0, ctl.brake > .8 && veh.vf > 15 ? .4 : 0))
    carEffects(st.fx, veh, dt, { skid, gas: veh.gasA, boost: veh.boosting, exhaust: player.userData.exhaust, smokeColor: night ? [.55, .55, .62] : [.86, .86, .88] })
    for (const a of st.ais) if (st.started && a.v > 10 && Math.random() < .3) carEffects(st.fx, { x: a.x, y: 0, z: a.z, h: a.h, vx: 0, vz: 0 }, dt, { skid: 0, gas: .5, exhaust: null })
    st.fx.update(dt, state.camera, state.size.height * state.viewport.dpr)
    // positions
    const aiProg = st.ais.map(a => a.done ? 1e9 - a.finishT : a.lap * T.len + a.s)
    const pos = 1 + aiProg.filter(p => p > (st.done ? 1e9 - st.t : progress)).length
    // audio
    let near = 1e9, closing = 0
    for (const o of [...st.ais, ...st.traffic]) { const d = Math.hypot(o.x - veh.x, o.z - veh.z); if (d < near) { near = d; closing = Math.abs(veh.vf - o.v * (o.dir || 1)) } }
    audioFrame(dt, { live: st.started && !st.done || !st.started, rpm: !st.started ? 900 + gasInput() * 6000 : veh.rpm, gas: !st.started ? gasInput() : veh.gasA, gear: veh.gear, speed: veh.speed, skid, boost: veh.boosting, near, closing: closing * .3, horn: input.horn, ambience: night ? .08 : .12 })
    // minimap & HUD
    mapState.player = { x: veh.x, z: veh.z, h: veh.h }
    mapState.others = [...st.ais.map(a => ({ x: a.x, z: a.z, h: a.h, hw: a.hw, hd: a.hl, color: a.color })), ...st.traffic.map(t => ({ x: t.x, z: t.z, h: t.h, hw: t.hw, hd: t.hl, color: '#9aa0a8' }))]
    mapState.path = []
    st.hudT -= dt
    if (st.hudT <= 0) {
      st.hudT = .05
      useHud.setState({ speed: veh.speed * 3.6, rpm: veh.rpm, gear: veh.vf < -.5 ? 'R' : veh.speed < .5 && veh.gasA < .05 ? 'N' : String(veh.gear), nitro: veh.nitro, boost: veh.boosting, steer: veh.steer, time: st.t, lap: Math.min(st.laps, Math.max(1, st.lap + 1)), pos, total: st.ais.length + 1, drift: Math.round(dr.bank + dr.pts), driftLive: Math.round(dr.pts), driftCombo: dr.combo, draft, camName: CAM_NAMES[camState.current.mode], progress: T.closed ? null : n.s / T.len })
    }
    function finish() {
      if (st.done) return; st.done = true
      const pr = useProfile.getState(), placePos = 1 + st.ais.filter(a => a.done).length
      let cash = 0, rep = 0, win = true, extra = {}
      if (R.kind === 'drift') {
        const total = Math.round(dr.bank + dr.pts), tier = R.target.filter(tg => total >= tg).length
        cash = tier ? R.prize[tier - 1] : 0; rep = tier ? R.rep[tier - 1] : 5; win = tier > 0; extra = { score: total, tier }
      } else { cash = R.prize[placePos - 1] || 0; rep = R.rep[placePos - 1] || 5; win = placePos <= 3; extra = { pos: placePos, total: st.ais.length + 1, best: st.best < 1e8 ? st.best : null }; pr.setRaceBest(R.id, placePos) }
      cash += Math.round(st.score); pr.earn(cash, rep)
      if (win) sfx.win(); else sfx.lose()
      hudMsg(R.kind === 'drift' ? 'Event complete' : `Finished P${placePos}`)
      setTimeout(() => useGame.getState().finish({ mode: 'race', index, win, time: st.t, cash, rep, bonus: Math.round(st.score), ...extra }), 1800)
    }
  })

  return (<>
    <Atmosphere mood={location.search.includes('moodday') ? 'day' : R.mood} target={v} />
    <primitive object={world} />
    <primitive object={player} />
    <mesh rotation-x={-PI / 2} position={[center[0], -.02, center[1]]} receiveShadow>
      <planeGeometry args={[groundSize, groundSize]} />
      {R.wet && reflections
        ? <MeshReflectorMaterial map={groundTex} roughnessMap={roughTex} blur={[300, 90]} resolution={512} mixBlur={1} mixStrength={3.2} roughness={.9} depthScale={1.1} minDepthThreshold={.4} maxDepthThreshold={1.3} color="#3a3c44" metalness={.4} mirror={0} />
        : <meshStandardMaterial map={groundTex} color={night ? '#2a2c32' : '#ffffff'} roughness={.95} />}
    </mesh>
    <RaceCam v={v} camState={camState} />
    <Effects bloom={night ? .8 : .45} night={night} />
  </>)
}

function RaceCam({ v, camState }) {
  const [mode, setMode] = useState(camState.current.mode)
  useFrame(() => { if (camState.current.mode !== mode) setMode(camState.current.mode) })
  return <CameraRig v={v} mode={mode} speedFov baseFov={58} />
}
