import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { PARKING } from '../data/parking'
import { carById, tune } from '../data/cars'
import { useProfile, useGame, useHud, hudMsg, customFor } from '../store'
import { Vehicle, sat } from '../game/vehicle'
import { input, steerInput, gasInput, brakeInput } from '../game/input'
import { audioFrame, sfx } from '../game/audio'
import { buildCar, animateCar, place, merge } from '../three/carGeometry'
import { makeFX, carEffects, carToWorld } from '../three/fx'
import { asphalt, concrete, grass, tiled, beam, pSign } from '../three/textures'
import { Atmosphere, Effects, CameraRig } from '../three/common'
import { mapState } from '../game/mapState'
import { makeGrid, astar } from '../game/nav'
import { setCmd, CAMS, CAM_NAMES } from '../game/commands'

const PI = Math.PI
const Bx = (w, h, l) => new THREE.BoxGeometry(w, h, l)

function buildWorld(L) {
  const g = new THREE.Group()
  const asp = asphalt(), con = concrete()
  const grassM = new THREE.MeshStandardMaterial({ map: tiled(grass(), 120, 120), roughness: 1 })
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), grassM); gp.rotation.x = -PI / 2; gp.position.y = -.05; gp.receiveShadow = true; g.add(gp)
  for (const a of L.ground) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.d), new THREE.MeshStandardMaterial({ map: tiled(asp, a.w / 9, a.d / 9), bumpMap: tiled(asp, a.w / 9, a.d / 9), bumpScale: .03, color: L.indoor ? 0xa8a49c : 0xa9a9a9, roughness: .92 }))
    m.rotation.x = -PI / 2; m.position.set(a.x, 0, a.z); m.receiveShadow = true; g.add(m)
  }
  for (const a of L.pavement || []) { const m = new THREE.Mesh(Bx(a.w, .16, a.d), new THREE.MeshStandardMaterial({ map: tiled(con, a.w / 2, a.d / 2), roughness: .9 })); m.position.set(a.x, .08, a.z); m.receiveShadow = true; g.add(m) }
  // walls, pillars, kerbs
  const wallM = new THREE.MeshStandardMaterial({ map: tiled(con, 4, 1), color: 0xcdc7bd, roughness: .85 })
  const pillarM = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: .8 }), stripeM = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: .6 })
  const W = [], Pl = [], St = []
  for (const w of L.walls) {
    const h = w.kind === 'kerb' ? .22 : w.h
    if (w.kind === 'pillar') { Pl.push(place(Bx(w.w, h, w.d), w.x, (w.y || 0) + h / 2, w.z)); St.push(place(Bx(w.w + .02, .5, w.d + .02), w.x, (w.y || 0) + .35, w.z)) }
    else W.push(place(Bx(w.w, h, w.d), w.x, (w.y || 0) + h / 2, w.z))
  }
  const add = (geos, mat) => { if (!geos.length) return; const m = new THREE.Mesh(merge(geos), mat); m.castShadow = m.receiveShadow = true; g.add(m) }
  add(W, wallM); add(Pl, pillarM); add(St, stripeM)
  // decks and ramps
  const deckM = new THREE.MeshStandardMaterial({ map: tiled(asp, 2, 2), color: 0xb9b5ad, roughness: .9 })
  for (const f of L.floors || []) { const m = new THREE.Mesh(Bx(f.w, .35, f.d), deckM); m.position.set(f.x, f.y - .175, f.z); m.castShadow = m.receiveShadow = true; g.add(m) }
  for (const r of L.ramps || []) {
    const len = r.axis === 'x' ? r.w : r.d, dy = r.y1 - r.y0, a = Math.atan2(dy, len), hyp = Math.hypot(len, dy)
    const m = new THREE.Mesh(r.axis === 'x' ? Bx(hyp, .35, r.d) : Bx(r.w, .35, hyp), deckM)
    m.position.set(r.x, (r.y0 + r.y1) / 2 - .17, r.z)
    if (r.axis === 'x') m.rotation.z = a * r.dirSign; else m.rotation.x = -a * r.dirSign
    m.castShadow = m.receiveShadow = true; g.add(m)
  }
  // paint
  const P = [], Y = []
  for (const b of L.bays || []) {
    const c = Math.cos(b.h), s = Math.sin(b.h), y = (b.y || 0) + .012
    const line = (lx, lz, w, l) => { const geo = place(Bx(w, .006, l), 0, 0, 0); geo.applyMatrix4(new THREE.Matrix4().makeRotationY(b.h)); geo.translate(b.x + c * lx + s * lz, y, b.z - s * lx + c * lz); return geo }
    P.push(line(b.w / 2, 0, .12, b.l), line(-b.w / 2, 0, .12, b.l), line(0, -b.l / 2, b.w + .12, .12))
  }
  if (L.road) { Y.push(place(Bx(96, .006, .12), 0, .012, .16), place(Bx(96, .006, .12), 0, .012, -.16)); P.push(place(Bx(96, .006, .14), 0, .012, 4.75), place(Bx(96, .006, .14), 0, .012, -4.75)); for (let x = -46; x < 46; x += 6.4) P.push(place(Bx(.12, .006, 1.8), x, .012, -3.9)) }
  const paintW = new THREE.MeshStandardMaterial({ color: 0xf2f0e8, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })
  const paintY = new THREE.MeshStandardMaterial({ color: 0xf2b705, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })
  if (P.length) { const m = new THREE.Mesh(merge(P), paintW); m.receiveShadow = true; g.add(m) }
  if (Y.length) { const m = new THREE.Mesh(merge(Y), paintY); m.receiveShadow = true; g.add(m) }
  // parked cars
  for (const p of L.parked || []) { const c = buildCar({ body: p.body, paint: p.color, finish: 'metallic', rim: 'five', mode: 'parked' }); c.position.set(p.x, p.y || 0, p.z); c.rotation.y = p.h; g.add(c) }
  // cones
  const coneG = merge([place(new THREE.ConeGeometry(.2, .62, 18), 0, .35, 0), place(Bx(.42, .04, .42), 0, .02, 0)]), coneM = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: .45 })
  const bandM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3, emissive: 0x666666 })
  for (const [x, z] of L.cones || []) { const c = new THREE.Mesh(coneG, coneM); c.position.set(x, 0, z); c.castShadow = true; g.add(c); const b = new THREE.Mesh(new THREE.CylinderGeometry(.125, .155, .1, 16), bandM); b.position.set(x, .4, z); g.add(b) }
  // trees & lamps around the outside
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x4a3627, roughness: 1 }), leafM = new THREE.MeshStandardMaterial({ color: 0x2f5d22, roughness: .85 })
  const bb = bounds(L), lampM = new THREE.MeshStandardMaterial({ color: 0x3b3e43, metalness: .6, roughness: .5 }), headM = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd9a0, emissiveIntensity: L.night ? 6 : 0, toneMapped: false })
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * PI * 2, rx = (bb.x1 - bb.x0) / 2 + 7, rz = (bb.z1 - bb.z0) / 2 + 7, x = (bb.x0 + bb.x1) / 2 + Math.cos(a) * rx, z = (bb.z0 + bb.z1) / 2 + Math.sin(a) * rz
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.12, .18, 2.4, 7), trunkM); t.position.set(x, 1.2, z); t.castShadow = true; g.add(t)
    const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + (i % 3) * .3, 2), leafM); cr.position.set(x, 3.3, z); cr.scale.y = 1.15; cr.castShadow = true; g.add(cr)
  }
  const lampPts = L.road ? [-30, -15, 0, 15, 30].flatMap(x => [[x, 6.2], [x + 7.5, -6.2]]) : [[bb.x0 + 1, bb.z0 + 1], [bb.x1 - 1, bb.z0 + 1], [bb.x0 + 1, bb.z1 - 1], [bb.x1 - 1, bb.z1 - 1]]
  for (const [x, z] of lampPts) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 6.5, 8), lampM); p.position.set(x, 3.25, z); p.castShadow = true; g.add(p)
    const h = new THREE.Mesh(Bx(.5, .12, .5), headM); h.position.set(x, 6.5, z); g.add(h)
  }
  if (!L.road) { const sg = new THREE.Mesh(Bx(.8, .8, .05), new THREE.MeshStandardMaterial({ map: pSign() })); sg.position.set(L.start.x + 2.5, 2.6, L.start.z - 2); g.add(sg) }
  return { group: g, lampPts }
}
function bounds(L) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
  for (const a of [...L.ground, ...(L.pavement || [])]) { x0 = Math.min(x0, a.x - a.w / 2); x1 = Math.max(x1, a.x + a.w / 2); z0 = Math.min(z0, a.z - a.d / 2); z1 = Math.max(z1, a.z + a.d / 2) }
  return { x0, x1, z0, z1 }
}

export default function ParkingScene({ index }) {
  const def = PARKING[index], runKey = useGame(s => s.runKey)
  const L = useMemo(() => def.build(), [index, runKey])
  const { scene } = useThree()
  const prof = useProfile.getState(), carDef = carById(prof.selected), cust = customFor(prof, prof.selected)
  const v = useRef(null), camMode = useRef(0), intro = useRef(1.6), modeRef = useRef('angled')
  const world = useMemo(() => buildWorld(L), [L])
  const car = useMemo(() => buildCar({ body: carDef.body, paint: cust.paint, finish: cust.finish, rim: cust.rim, rimColor: cust.rimColor, mode: 'player' }), [L])
  const camState = useRef({ mode: 'angled' })
  const S = useRef(null)

  // colliders, height function, traffic
  const level = useMemo(() => {
    const cols = []
    for (const w of L.walls) cols.push({ x: w.x, z: w.z, h: 0, hw: w.w / 2, hd: w.d / 2, base: w.y || 0, top: (w.y || 0) + Math.max(w.kind === 'kerb' ? .3 : w.h, .6), kind: w.kind || 'wall' })
    for (const p of L.parked || []) cols.push({ x: p.x, z: p.z, h: p.h, hw: .93, hd: 2.3, base: p.y || 0, top: (p.y || 0) + 1.6, kind: 'car' })
    for (const [x, z] of L.cones || []) cols.push({ x, z, h: 0, hw: .22, hd: .22, base: 0, top: .8, kind: 'cone' })
    const surfaces = [...(L.floors || []).map(f => ({ ...f, flat: true })), ...(L.ramps || [])]
    const height = (x, z, cy) => {
      let best = 0
      for (const s of surfaces) {
        if (Math.abs(x - s.x) > s.w / 2 || Math.abs(z - s.z) > s.d / 2) continue
        let y = s.y
        if (!s.flat) { let t = s.axis === 'x' ? (x - (s.x - s.w / 2)) / s.w : (z - (s.z - s.d / 2)) / s.d; if (s.dirSign < 0) t = 1 - t; y = s.y0 + t * (s.y1 - s.y0) }
        if (y <= cy + .8 && y > best) best = y
      }
      return best
    }
    const b = bounds(L)
    return { cols, height: surfaces.length ? height : null, b }
  }, [L])

  useEffect(() => {
    const t = tune(carDef, cust.up)
    const veh = new Vehicle(t, { parking: true, halfW: car.userData.hw, halfL: car.userData.hl })
    veh.place(L.start.x, L.start.z, L.start.h); v.current = veh; if (import.meta.env.VITE_QA) window.__yb = { veh, L }
    const fx = makeFX(scene)
    const traffic = []
    const r = (k => () => (k = k * 16807 % 2147483647) / 2147483647)(index * 977 + 13)
    for (const ln of L.traffic || []) for (let k = 0; k < ln.n; k++) {
      let x = -44 + 88 / ln.n * (k + r() * .4); if (Math.abs(ln.z - L.start.z) < 2.5 && Math.abs(x - L.start.x) < 14) x += 30
      const bodies = ['hatch', 'coupe', 'suv', 'muscle'], cols = ['#f4f4f2', '#1546b8', '#16181c', '#e8601c', '#0d8f7a', '#c3c8ce']
      const o = buildCar({ body: bodies[(r() * 4) | 0], paint: cols[(r() * 6) | 0], mode: 'traffic' }); scene.add(o)
      traffic.push({ o, x, z: ln.z, dir: ln.dir, cruise: ln.speed * (.9 + r() * .2), v: ln.speed, hw: o.userData.hw, hl: o.userData.hl })
    }
    // night lights
    const lights = []
    if (L.night) {
      for (const [x, z] of world.lampPts.slice(0, 8)) { const l = new THREE.PointLight(0xffd29a, 160, 24, 1.6); l.position.set(x, 6.2, z); scene.add(l); lights.push(l) }
      for (const s of [-1, 1]) { const sp = new THREE.SpotLight(0xfff1d6, 260, 34, .5, .55, 1.4); sp.position.set(s * .6, .8, 2.2); sp.target.position.set(s * .9, 0, 14); car.add(sp, sp.target); lights.push(sp) }
    }
    // navigation grid for the minimap route
    const ground = level.cols.filter(c => c.base < 1)
    const grid = !L.garage ? makeGrid({ x0: level.b.x0, x1: level.b.x1, z0: level.b.z0, z1: level.b.z1 }, .5, ground, 1.05, { x: L.target.x, z: L.target.z, h: L.target.h, hw: L.target.w / 2, hd: L.target.l / 2 }) : null
    const tg = L.target, stage = tg.stage || [tg.x + Math.sin(tg.h) * (tg.l / 2 + 3), tg.z + Math.cos(tg.h) * (tg.l / 2 + 3)]
    S.current = { fx, traffic, lights, time: 0, strikes: 0, inv: 0, hold: 0, done: false, hudT: 0, navT: 0, wp: 0, grid, stage, smoke: 0, endT: 0 }
    // minimap static layer
    mapState.bounds = { x0: level.b.x0 - 2, x1: level.b.x1 + 2, z0: level.b.z0 - 2, z1: level.b.z1 + 2 }
    mapState.follow = false; mapState.target = tg; mapState.path = []; mapState.others = []
    mapState.drawStatic = (g, X, Z, s) => {
      g.fillStyle = '#24461d'; g.fillRect(0, 0, 4000, 4000)
      g.fillStyle = '#4a4c52'; for (const a of L.ground) g.fillRect(X(a.x - a.w / 2), Z(a.z - a.d / 2), a.w * s, a.d * s)
      g.fillStyle = '#9b978f'; for (const a of L.pavement || []) g.fillRect(X(a.x - a.w / 2), Z(a.z - a.d / 2), a.w * s, a.d * s)
      g.fillStyle = 'rgba(120,130,150,.55)'; for (const f of [...(L.floors || []), ...(L.ramps || [])]) g.fillRect(X(f.x - f.w / 2), Z(f.z - f.d / 2), f.w * s, f.d * s)
      for (const c of level.cols) { g.save(); g.translate(X(c.x), Z(c.z)); g.rotate(-c.h); g.fillStyle = c.kind === 'car' ? '#8d939c' : c.kind === 'cone' ? '#ff6a1f' : c.kind === 'kerb' ? '#b8b4ac' : '#d8d2c6'; g.fillRect(-c.hw * s, -c.hd * s, c.hw * 2 * s, c.hd * 2 * s); g.restore() }
    }
    mapState.version++
    setCmd({ toggleGear: () => { if (veh.toggleDir()) sfx.click() }, cycleCam: () => { camMode.current = (camMode.current + 1) % CAMS.park.length; camState.current.mode = CAMS.park[camMode.current]; hudMsg(CAM_NAMES[camState.current.mode] + ' camera') } })
    useHud.setState({ strikes: 0, laps: 0, objective: def.name, dir: 1, countdown: -1 })
    sfx.start(); hudMsg(L.target.dir === 'match' ? 'Reverse in: nose to the aisle' : 'Park in the yellow bay')
    intro.current = 1.6
    return () => { fx.dispose(); traffic.forEach(t => scene.remove(t.o)); lights.forEach(l => { l.parent && l.parent.remove(l) }); S.current = null }
  }, [L])

  useFrame((state, rawDt) => {
    const st = S.current, veh = v.current; if (!st || !veh) return
    const dt = Math.min(rawDt, 1 / 20), paused = useGame.getState().paused
    if (paused) { audioFrame(dt, { live: false }); return }
    if (intro.current > 0) intro.current -= dt * 1.1
    const live = !st.done
    const ctl = live ? { steer: steerInput(), gas: gasInput(), brake: brakeInput(), hand: input.hand, _touch: input.gasAxis !== null || input.brakeAxis !== null } : { steer: 0, gas: 0, brake: 1, hand: 1 }
    veh.step(dt, ctl, { height: level.height })
    // traffic
    for (const t of st.traffic) {
      let gap = 1e9
      for (const o of st.traffic) { if (o === t || o.z !== t.z) continue; const d = (o.x - t.x) * t.dir; if (d > 0 && d < gap) gap = d }
      if (Math.abs(veh.z - t.z) < 2.3) { const d = (veh.x - t.x) * t.dir; if (d > 0 && d < gap) gap = d }
      const want = gap < 7 + t.v * .9 ? 0 : t.cruise; t.v += Math.max(-10 * dt, Math.min(3 * dt, want - t.v)); if (gap < 5.4) t.v = Math.min(t.v, Math.max(0, gap - 4.8))
      t.x += t.v * t.dir * dt; if (t.x * t.dir > 48) t.x -= t.dir * 96
      t.o.position.set(t.x, 0, t.z); t.o.rotation.y = t.dir > 0 ? PI / 2 : -PI / 2; animateCar(t.o, { spin: t.v * dt, brake: t.v < t.cruise * .5 })
      t.wait = Math.abs(veh.z - t.z) < 2.3 && (veh.x - t.x) * t.dir > 0 && (veh.x - t.x) * t.dir < 9 && t.v < .5 ? (t.wait || 0) + dt : 0
      t.cd = Math.max(0, (t.cd || 0) - dt); if (t.wait > 1.8 && t.cd <= 0) { sfx.honk(.12); t.cd = 3 + Math.random() * 3 }
    }
    // collisions
    st.inv = Math.max(0, st.inv - dt)
    const me = veh.obb()
    const hit = (o, kind) => {
      const r = sat(me, o); if (!r) return
      const imp = veh.bounce(r.nx, r.nz, r.depth + .01, kind === 'cone' ? .1 : .3)
      if (st.inv <= 0 && live && (imp > .25 || kind === 'traffic')) {
        st.strikes++; st.inv = 1.1; veh.shake = .5 + Math.min(.6, imp * .1)
        const [cx, cy, cz] = [veh.x - r.nx * veh.hw, veh.y + .5, veh.z - r.nz * veh.hw]
        st.fx.crash(cx, cy, cz, Math.min(1.2, .4 + imp * .15), kind === 'car' || kind === 'traffic'); sfx.crash(Math.min(1, .4 + imp * .12), kind === 'cone' ? 'cone' : kind === 'car' || kind === 'traffic' ? 'car' : 'wall'); sfx.strike()
        useHud.setState({ strikes: st.strikes }); hudMsg(st.strikes >= 3 ? 'Wrecked' : `Strike ${st.strikes} of 3`)
        if (st.strikes >= 3) end(false, 'Three strikes. The car is too damaged to continue.')
      }
    }
    for (const c of level.cols) { if (veh.y > c.top - .3 || veh.y < c.base - .6) continue; hit(c, c.kind) }
    for (const t of st.traffic) hit({ x: t.x, z: t.z, h: t.dir > 0 ? PI / 2 : -PI / 2, hw: t.hw, hd: t.hl }, 'traffic')
    const b = level.b; if (veh.x < b.x0 - 1 || veh.x > b.x1 + 1 || veh.z < b.z0 - 1 || veh.z > b.z1 + 1) { const nx = veh.x < b.x0 ? 1 : veh.x > b.x1 ? -1 : 0, nz = veh.z < b.z0 ? 1 : veh.z > b.z1 ? -1 : 0; veh.bounce(nx, nz, .1, .2) }
    if (st.strikes >= 2 && live) { st.smoke -= dt; if (st.smoke <= 0) { st.smoke = .12; const [x, y, z] = carToWorld(veh, 0, 1.1, 1.6); st.fx.smoke.spawn(x, y, z, (Math.random() - .5) * .5, 1.2, (Math.random() - .5) * .5, 1.6, .5, 1.4, .3, .3, .32, .35, -.2, .8) } }

    // parking check
    if (live) {
      st.time += dt
      const tg = L.target, c = Math.cos(tg.h), s = Math.sin(tg.h)
      let inside = Math.abs(veh.y - (tg.y || 0)) < .6
      for (const [px, pz] of veh.corners(-.04)) { const dx = px - tg.x, dz = pz - tg.z; if (Math.abs(dx * c - dz * s) > tg.w / 2 || Math.abs(dx * s + dz * c) > tg.l / 2) { inside = false; break } }
      const d = Math.abs(((veh.h - tg.h) % (2 * PI) + 3 * PI) % (2 * PI) - PI)
      const ang = tg.dir === 'match' ? d : Math.min(d, PI - d), aligned = ang < .26
      const ok = inside && aligned
      world.fill && (world.fill.material.color.set(ok ? '#3ddc84' : '#ffcf33'))
      if (ok && Math.abs(veh.vf) < .3) st.hold += dt; else st.hold = 0
      st.parkInfo = { inside, ok, hint: !inside ? '' : !aligned ? (tg.dir === 'match' && d > PI / 2 ? 'Wrong way round: reverse in' : 'Straighten up') : Math.abs(veh.vf) >= .3 ? 'Stop the car' : 'Hold still…' }
      if (st.hold >= 1) {
        const off = Math.hypot(veh.x - tg.x, veh.z - tg.z), prec = Math.max(0, Math.min(100, Math.round(100 - off * 55 - ang * 180 / PI * 3.2)))
        const stars = 1 + (st.time <= def.par ? 1 : 0) + (prec >= 75 && st.strikes === 0 ? 1 : 0)
        st.fx.confetti(tg.x, tg.z); sfx.win(); end(true, '', { stars, prec })
      }
      if (st.time >= def.time) end(false, 'The clock ran out before you parked.')
    } else st.endT += dt

    // visuals
    car.position.set(veh.x, veh.y, veh.z); car.rotation.set(0, veh.h, 0)
    const reversing = veh.vf < -.1 || veh.dir < 0, braking = (ctl.brake > .1 && veh.dir > 0 && veh.vf > .3) || (ctl.gas > .1 && veh.dir < 0 && veh.vf < -.3) || ctl.hand
    animateCar(car, { steer: veh.steer, roll: veh.roll, pitch: veh.pitch - (veh.slope || 0), spin: veh.vf * dt, brake: braking, reverse: reversing })
    const skid = ctl.hand && Math.abs(veh.vf) > 2 ? Math.min(1, Math.abs(veh.vf) / 7) : 0
    carEffects(st.fx, veh, dt, { skid, gas: veh.gasA, exhaust: car.userData.exhaust })
    st.fx.update(dt, state.camera, state.size.height * state.viewport.dpr)
    if (world.gem) { world.gem.position.y = (L.target.y || 0) + 3.4 + Math.sin(state.clock.elapsedTime * 2.6) * .25; world.gem.rotation.y += dt * 1.6; world.fill.material.opacity = .18 + Math.sin(state.clock.elapsedTime * 4) * .07 }
    // audio
    let near = 1e9, closing = 0; for (const t of st.traffic) { const d = Math.hypot(t.x - veh.x, t.z - veh.z); if (d < near) { near = d; closing = -((t.x - veh.x) * t.dir * t.v) / (d + .1) } }
    audioFrame(dt, { live, parking: true, rpm: veh.rpm, gas: Math.max(veh.gasA, veh.dir < 0 ? veh.brkA : 0), gear: 1, speed: Math.abs(veh.vf), skid, near, closing, horn: input.horn })
    // nav
    st.navT -= dt
    if (st.navT <= 0 && live) {
      st.navT = .35
      if (st.grid) { const p = astar(st.grid, veh.x, veh.z, st.stage[0], st.stage[1]); mapState.path = p ? [[veh.x, veh.z], ...p.slice(1), [L.target.x, L.target.z]] : [[veh.x, veh.z], [L.target.x, L.target.z]] }
      else { const R = L.route || []; while (st.wp < R.length && Math.hypot(R[st.wp][0] - veh.x, R[st.wp][1] - veh.z) < 4.5) st.wp++; mapState.path = [[veh.x, veh.z], ...R.slice(st.wp), st.stage, [L.target.x, L.target.z]] }
    }
    mapState.player = { x: veh.x, z: veh.z, h: veh.h }
    mapState.others = st.traffic.map(t => ({ x: t.x, z: t.z, h: t.dir > 0 ? PI / 2 : -PI / 2, hw: t.hw, hd: t.hl, color: '#ff5a4e' }))
    // HUD
    st.hudT -= dt
    if (st.hudT <= 0) {
      st.hudT = .05; const pi = st.parkInfo || {}
      useHud.setState({ speed: Math.abs(veh.vf) * 3.6, rpm: veh.rpm, gear: Math.abs(veh.vf) < .1 && veh.gasA < .05 && veh.brkA < .05 ? (veh.dir < 0 ? 'R' : 'N') : veh.dir < 0 ? 'R' : 'D', dir: veh.dir, steer: veh.steer, timeLeft: Math.max(0, def.time - st.time), time: st.time, park: pi.inside ? Math.min(1, st.hold) : -1, parkOk: pi.ok, parkHint: pi.hint || '', camName: CAM_NAMES[camState.current.mode] })
    }
    function end(win, reason, extra = {}) {
      if (st.done) return; st.done = true
      const pr = useProfile.getState()
      let cash = 0, rep = 0
      if (win) { cash = Math.round(def.reward * (.6 + .2 * extra.stars)); rep = def.rep * extra.stars; pr.earn(cash, rep); pr.setStars(def.id, extra.stars) } else sfx.lose()
      setTimeout(() => useGame.getState().finish({ mode: 'park', index, win, reason, time: st.time, strikes: st.strikes, cash, rep, ...extra }), win ? 1300 : 1100)
    }
  })

  // target visuals (added to world group once)
  useMemo(() => {
    const tg = L.target, g = new THREE.Group(); g.position.set(tg.x, (tg.y || 0), tg.z); g.rotation.y = tg.h
    const fm = new THREE.MeshStandardMaterial({ color: 0xffcf33, emissive: 0xffb000, emissiveIntensity: 2.2, toneMapped: false })
    g.add(new THREE.Mesh(merge([place(Bx(.18, .012, tg.l), -tg.w / 2, .016, 0), place(Bx(.18, .012, tg.l), tg.w / 2, .016, 0), place(Bx(tg.w + .18, .012, .18), 0, .016, tg.l / 2), place(Bx(tg.w + .18, .012, .18), 0, .016, -tg.l / 2)]), fm))
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(tg.w, tg.l), new THREE.MeshBasicMaterial({ color: '#ffcf33', transparent: true, opacity: .2, depthWrite: false, toneMapped: false })); fill.rotation.x = -PI / 2; fill.position.y = .02; g.add(fill)
    if (tg.dir === 'match') {
      const s = new THREE.Shape(); s.moveTo(0, .9); s.lineTo(.75, 0); s.lineTo(.45, 0); s.lineTo(0, .5); s.lineTo(-.45, 0); s.lineTo(-.75, 0); s.closePath()
      for (const z of [-.2, 1]) { const a = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffcf33', transparent: true, opacity: .85, toneMapped: false })); a.rotation.x = -PI / 2; a.position.set(0, .024, z); g.add(a) }
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.42, 0), new THREE.MeshStandardMaterial({ color: 0xffcf33, emissive: 0xffa800, emissiveIntensity: 3, toneMapped: false })); gem.scale.y = 1.5
    gem.position.set(tg.x, (tg.y || 0) + 3.4, tg.z)
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, 5, 24, 1, true), new THREE.MeshBasicMaterial({ map: beam(), transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); bm.position.set(tg.x, (tg.y || 0) + 2.5, tg.z)
    world.group.add(g, gem, bm); world.fill = fill; world.gem = gem
  }, [world])

  const mood = L.night ? 'night' : 'day'
  return (<>
    <Atmosphere mood={mood} target={v} />
    <primitive object={world.group} />
    <primitive object={car} />
    <ParkCam v={v} camState={camState} intro={intro} />
    <Effects bloom={L.night ? .7 : .45} night={L.night} />
  </>)
}

function ParkCam({ v, camState, intro }) {
  const [mode, setMode] = useState(camState.current.mode)
  useFrame(() => { if (camState.current.mode !== mode) setMode(camState.current.mode) })
  return <CameraRig v={v} mode={mode} speedFov={false} baseFov={50} intro={intro} />
}
