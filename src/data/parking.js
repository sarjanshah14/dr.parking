// Parking levels. Units are metres. Heading h: 0 = +z (north), PI/2 = +x (east).
// target.dir: null = either nose direction, 'match' = car nose must face target.h
const PI = Math.PI
const BODIES = ['suv', 'hatch', 'coupe', 'muscle']
const COLORS = ['#f4f4f2', '#c3c8ce', '#16181c', '#1546b8', '#0d8f7a', '#f2b705', '#e8601c', '#2a2f6b', '#7d8288', '#5fa8d3', '#8b1e3f', '#3a7d2c']
const pick = (a, i) => a[(i * 7 + 3) % a.length]

// row of bays: x0 first centre, step, count, z centre, nose heading toward aisle
function bayRow({ x0, z, n, step = 2.8, h = 0, w = 2.6, l = 5.4, y = 0, axis = 'x' }) {
  const out = []
  for (let k = 0; k < n; k++) out.push(axis === 'x' ? { x: x0 + k * step, z, h, w, l, y } : { x: z, z: x0 + k * step, h, w, l, y })
  return out
}
// fill bays with parked cars except listed indices
function fill(bays, free, seed = 1) {
  return bays.map((b, i) => free.includes(i) ? null : { x: b.x + ((i * 37 % 7) - 3) * .03, z: b.z + ((i * 53 % 7) - 3) * .03, y: b.y || 0, h: b.h + ((i * 13 + seed) % 4 < 3 ? PI : 0) + ((i * 29 % 5) - 2) * .015, body: pick(BODIES, i + seed), color: pick(COLORS, i * 3 + seed) }).filter(Boolean)
}
const perimeter = (x0, x1, z0, z1, h = 1.1, y = 0, t = .4) => [
  { x: (x0 + x1) / 2, z: z1 + t / 2, w: x1 - x0 + t * 2, d: t, h, y }, { x: (x0 + x1) / 2, z: z0 - t / 2, w: x1 - x0 + t * 2, d: t, h, y },
  { x: x0 - t / 2, z: (z0 + z1) / 2, w: t, d: z1 - z0, h, y }, { x: x1 + t / 2, z: (z0 + z1) / 2, w: t, d: z1 - z0, h, y }]

// ---------- level builders ----------
function lvl1() {
  const north = bayRow({ x0: -14, z: 11, n: 11, h: PI }), south = bayRow({ x0: -14, z: -11, n: 11, h: 0 })
  const target = { ...north[6] }
  return { ground: [{ x: 0, z: 0, w: 40, d: 32 }], walls: perimeter(-20, 20, -16, 16), bays: [...north, ...south],
    parked: [...fill(north, [5, 6, 7, 2], 1), ...fill(south, [1, 4, 5, 8, 9], 2)], target, start: { x: -12, z: 0, h: PI / 2 } }
}
function lvl2() {
  const north = bayRow({ x0: -14, z: 11, n: 11, h: PI }), south = bayRow({ x0: -14, z: -11, n: 11, h: 0 })
  const target = { ...north[4], dir: 'match', h: PI }
  return { ground: [{ x: 0, z: 0, w: 40, d: 32 }], walls: perimeter(-20, 20, -16, 16), bays: [...north, ...south],
    parked: [...fill(north, [4], 3), ...fill(south, [2, 7], 4)], target, start: { x: 12, z: 0, h: -PI / 2 } }
}
function lvl3() {
  const kerbS = [-10.6, -4.4, 8.2, 14.4, 20.6, -16.8, -23]
  return { ground: [{ x: 0, z: 0, w: 96, d: 10 }], walls: [{ x: 0, z: -5.3, w: 96, d: .6, h: .22, kind: 'kerb' }, { x: 0, z: 5.3, w: 96, d: .6, h: .22, kind: 'kerb' }],
    pavement: [{ x: 0, z: -9, w: 96, d: 7.4 }, { x: 0, z: 9, w: 96, d: 7.4 }], road: { lanes: 2, w: 10 },
    parked: kerbS.map((x, i) => ({ x, z: -3.6, h: PI / 2, body: pick(BODIES, i + 2), color: pick(COLORS, i + 5) })),
    target: { x: 1.9, z: -3.6, h: PI / 2, w: 2.5, l: 6.6, stage: [6, -1.4] }, start: { x: -36, z: -1.4, h: PI / 2 },
    traffic: [{ z: 2.4, dir: -1, n: 3, speed: 7 }], bounds: { x0: -46, x1: 46, z0: -6, z1: 6 } }
}
function lvl4() {
  const cones = [], cx = z => 4.2 * Math.sin(z / 6.5)
  for (let z = -18; z <= 16; z += 2.2) for (const s of [-1, 1]) cones.push([cx(z) + s * 1.9, z])
  const tz = 23, tx = cx(17)
  for (let z = tz - 3.1; z <= tz + 3.1; z += 1.55) for (const s of [-1, 1]) cones.push([tx + s * 1.75, z])
  for (let x = tx - 1.5; x <= tx + 1.5; x += 1) cones.push([x, tz + 3.15])
  return { ground: [{ x: 0, z: 2, w: 30, d: 60 }], walls: perimeter(-15, 15, -28, 32), cones,
    target: { x: tx, z: tz, h: 0, w: 2.6, l: 5.4, stage: [tx, tz - 6.5] }, start: { x: 0, z: -24, h: 0 } }
}
function lvl5() {
  const walls = [...perimeter(-18, 18, -14, 14, 2.6), { x: 0, z: 0, w: 20, d: 6, h: 2.6 }]
  const north = bayRow({ x0: -13, z: 11.3, n: 11, step: 2.6, w: 2.45, l: 5, h: PI })
  const pillars = []; for (let k = 0; k <= 11; k += 2) pillars.push({ x: -13 - 1.3 + k * 2.6, z: 8.65, w: .5, d: .5, h: 2.6, kind: 'pillar' })
  for (const x of [-14, 14]) for (const z of [-8, 0, 8]) if (Math.abs(z) > 1) pillars.push({ x, z, w: .6, d: .6, h: 2.6, kind: 'pillar' })
  const target = { ...north[6], dir: 'match', h: PI }
  return { ground: [{ x: 0, z: 0, w: 36, d: 28 }], walls: [...walls, ...pillars], bays: north, parked: fill(north, [6], 5), target, start: { x: -14, z: -10, h: PI / 2 }, indoor: true }
}
function deckLevel(two) {
  const y1 = 3.2, y2 = 6.4
  const floors = [{ x: 11, z: 11, w: 18, d: 18, y: y1 }], ramps = [{ x: -6, z: 16, w: 16, d: 4.2, y0: 0, y1, axis: 'x', dirSign: 1 }]
  const walls = [...perimeter(-22, 22, -16, 24, 1.2)]
  // deck 1 parapets; ramp 1 joins on the west edge at z 14..18
  walls.push({ x: 1.8, z: 19.1, w: .4, d: 1.8, h: 1, y: y1 }, { x: 20.2, z: 11, w: .4, d: 18, h: 1, y: y1 }, { x: 11, z: 1.8, w: 18.4, d: .4, h: 1, y: y1 }, { x: 11, z: 20.2, w: 18.4, d: .4, h: 1, y: y1 })
  if (two) walls.push({ x: 1.8, z: 10.7, w: .4, d: 6.2, h: 1, y: y1 }, { x: 1.8, z: 2.5, w: .4, d: 1, h: 1, y: y1 })
  else walls.push({ x: 1.8, z: 7.9, w: .4, d: 11.8, h: 1, y: y1 })
  walls.push({ x: -6, z: 13.7, w: 16, d: .4, h: y1 + 1, y: 0, kind: 'ramp' }, { x: -6, z: 18.3, w: 16, d: .4, h: y1 + 1, y: 0, kind: 'ramp' })
  for (const x of [3, 11, 19]) for (const z of [3, 11, 19]) walls.push({ x, z, w: .6, d: .6, h: y1, y: 0, kind: 'pillar' })
  let bays, parked, target, route
  if (!two) {
    bays = bayRow({ x0: 4.6, z: 17.3, n: 5, axis: 'z', h: -PI / 2, y: y1 })
    target = { ...bays[2] }
    parked = fill(bays, [2], 6)
    route = [[-17, 15.5], [-12, 16], [4, 16]]
  } else {
    // ramp 2 on deck 1, climbing west from x=13 to x=2, then deck 2 over the ground lot
    ramps.push({ x: 7.5, z: 5.3, w: 11, d: 4.2, y0: y1, y1: y2, axis: 'x', dirSign: -1 })
    walls.push({ x: 7.5, z: 7.6, w: 11, d: .4, h: 4, y: y1, kind: 'ramp' }, { x: 7.5, z: 3.0, w: 11, d: .4, h: 4, y: y1, kind: 'ramp' })
    floors.push({ x: -6, z: 5, w: 16, d: 14, y: y2 })
    walls.push({ x: -14.2, z: 5, w: .4, d: 14, h: 1, y: y2 }, { x: -6, z: -2.2, w: 16.4, d: .4, h: 1, y: y2 }, { x: -6, z: 12.2, w: 16.4, d: .4, h: 1, y: y2 },
      { x: 2.2, z: .5, w: .4, d: 5, h: 1, y: y2 }, { x: 2.2, z: 9.8, w: .4, d: 4.4, h: 1, y: y2 })
    for (const x of [-13, -6, 1]) for (const z of [-1, 11]) walls.push({ x, z, w: .6, d: .6, h: y2, y: 0, kind: 'pillar' })
    bays = bayRow({ x0: -11.6, z: 9.3, n: 5, h: PI, y: y2 })
    target = { ...bays[2], dir: 'match', h: PI }
    parked = fill(bays, [2], 7)
    route = [[-17, 15.5], [-12, 16], [5, 16], [15, 15], [17, 9], [14, 5.3], [1, 5.3]]
  }
  return { ground: [{ x: 0, z: 4, w: 44, d: 40 }], walls, floors, ramps, bays, parked, target, route, start: { x: -17, z: -8, h: 0 }, garage: true }
}
function lvl8() {
  const L = lvl3()
  L.parked = [-8.9, -15.2, 6.5, 12.8, 19.1, -21.5].map((x, i) => ({ x, z: -3.6, h: PI / 2, body: pick(BODIES, i + 4), color: pick(COLORS, i + 1) }))
  L.target = { x: -1.2, z: -3.6, h: PI / 2, w: 2.4, l: 6.1, stage: [3, -1.1] }
  L.cones = [[-4.9, -2.65], [2.5, -2.65]]
  L.traffic = [{ z: 2.4, dir: -1, n: 4, speed: 8 }, { z: -1.1, dir: 1, n: 2, speed: 6 }]
  L.start = { x: -38, z: -1.1, h: PI / 2 }
  L.night = true
  return L
}

export const PARKING = [
  { id: 'p1', name: 'Learner bay', brief: 'Pull forward into the yellow bay on the north row. Any direction counts.', time: 60, par: 20, reward: 500, rep: 20, build: lvl1 },
  { id: 'p2', name: 'Reverse bay', brief: 'Back into the bay so the nose faces the aisle. Tight neighbours on both sides.', time: 60, par: 26, reward: 700, rep: 30, build: lvl2 },
  { id: 'p3', name: 'Kerbside', brief: 'Parallel park on the left kerb while oncoming traffic passes.', time: 70, par: 30, reward: 900, rep: 40, build: lvl3 },
  { id: 'p4', name: 'Cone snake', brief: 'Thread the narrow cone corridor, then park inside the coned box.', time: 75, par: 38, reward: 1000, rep: 45, build: lvl4 },
  { id: 'p5', name: 'Tight garage', brief: 'Loop round the concrete block and reverse between pillars into a narrow bay.', time: 80, par: 40, reward: 1200, rep: 55, build: lvl5 },
  { id: 'p6', name: 'Up the ramp', brief: 'Climb the ramp to the first deck and park on the upper level.', time: 80, par: 38, reward: 1400, rep: 65, build: () => deckLevel(false) },
  { id: 'p7', name: 'Two-storey', brief: 'Two ramps up to the roof deck, then reverse into the bay.', time: 100, par: 55, reward: 1800, rep: 80, build: () => deckLevel(true) },
  { id: 'p8', name: 'Night valet', brief: 'After dark: a short parallel gap, cones and traffic in both lanes.', time: 75, par: 36, reward: 2200, rep: 100, build: lvl8 }
]
