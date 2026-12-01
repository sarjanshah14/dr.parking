// Arcade-sim vehicle: bicycle-model yaw, world-space velocity, lateral grip with drift hysteresis,
// automatic gearbox, nitro, and a manual/auto forward-reverse selector for parking.
// Heading h: forward = (sin h, cos h). Positive steer / yaw = turn left.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export class Vehicle {
  constructor(t, { parking = false, wheelBase = 2.7, halfW = 0.95, halfL = 2.25 } = {}) {
    this.t = t; this.parking = parking
    this.wb = wheelBase; this.hw = halfW; this.hl = halfL
    this.x = 0; this.y = 0; this.z = 0; this.h = 0
    this.vx = 0; this.vz = 0; this.r = 0; this.steer = 0
    this.gasA = 0; this.brkA = 0; this.dir = 1; this.manual = false
    this.gear = 1; this.rpm = 900; this.nitro = 1; this.boosting = false
    this.drifting = false; this.slip = 0; this.vf = 0; this.vl = 0
    this.pitch = 0; this.roll = 0; this.pv = 0; this.rv = 0; this.accel = 0; this.latAcc = 0
    this.stopT = 0; this.shiftT = 0; this.lastGear = 1
    this.top = parking ? 9.5 : t.top
  }
  place(x, z, h, y = 0) { this.x = x; this.z = z; this.h = h; this.y = y; this.vx = this.vz = this.r = this.steer = 0; this.dir = 1; this.gear = 1 }
  get speed() { return Math.hypot(this.vx, this.vz) }
  toggleDir() { if (Math.abs(this.vf) < 1.2) { this.dir = -this.dir; this.manual = true; return true } return false }

  step(dt, c, env) {
    c = { steer: c.steer || 0, gas: c.gas || 0, brake: c.brake || 0, hand: c.hand || 0, nitro: c.nitro || 0, _touch: c._touch }
    const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n
    for (let i = 0; i < n; i++) this._sub(h, c, env)
    // gear + rpm (cosmetic + audio)
    const sp = Math.abs(this.vf)
    if (this.parking) { this.gear = 1; this.rpm = 900 + (sp / this.top) * 3800 + this.gasA * 600 }
    else if (this.vf < -0.5) { this.gear = 0; this.rpm = 900 + sp / 8 * 4000 }
    else {
      const top = this.top * (this.boosting ? 1.22 : 1), edges = [0, .17, .31, .46, .62, .79, 1.02].map(e => e * top)
      let g = this.gear < 1 ? 1 : this.gear
      if (g < 6 && sp > edges[g] * 0.97) g++
      else if (g > 1 && sp < edges[g - 1] * 0.85) g--
      if (g !== this.gear) { this.lastGear = this.gear; this.shiftT = 0.18 }
      this.gear = g
      const lo = edges[g - 1], hi = edges[g]
      const target = 1100 + clamp((sp - lo) / (hi - lo), 0, 1.05) * 6600 + (sp < 3 ? this.gasA * 2400 : 0)
      this.rpm += (target - this.rpm) * Math.min(1, dt * (this.shiftT > 0 ? 14 : 9))
    }
    this.shiftT = Math.max(0, this.shiftT - dt)
    // body motion springs
    const tp = clamp(-this.accel * 0.006, -0.06, 0.06), tr = clamp(this.latAcc * 0.0045, -0.07, 0.07)
    this.pv += ((tp - this.pitch) * 70 - this.pv * 10) * dt; this.pitch += this.pv * dt
    this.rv += ((tr - this.roll) * 70 - this.rv * 10) * dt; this.roll += this.rv * dt
  }

  _sub(dt, c, env) {
    const t = this.t, P = this.parking
    this.gasA += ((c.gas || 0) - this.gasA) * Math.min(1, dt * 20)
    this.brkA += ((c.brake || 0) - this.brkA) * Math.min(1, dt * 20)
    const sin = Math.sin(this.h), cos = Math.cos(this.h)
    let vf = this.vx * sin + this.vz * cos, vl = this.vx * cos - this.vz * sin
    const prevVf = vf
    const sp = Math.abs(vf)

    // forward/reverse selection
    let throttle = 0, braking = 0
    if (this.manual) {
      throttle = this.gasA; braking = this.brkA
      if (c.brake > 0 && sp < 0.3 && c.gas === 0 && this.dir === 1) { /* stay manual: brake just holds */ }
    } else {
      if (this.dir === 1) {
        throttle = this.gasA; braking = this.brkA
        if (c.brake > 0 && c.gas === 0 && vf < 0.4) { this.stopT += dt; if (this.stopT > (P ? 0.12 : 0.18)) this.dir = -1 } else this.stopT = 0
      } else {
        throttle = this.brkA; braking = this.gasA
        if (c.gas > 0 && c.brake === 0 && vf > -0.4) { this.stopT += dt; if (this.stopT > 0.1) this.dir = 1 } else this.stopT = 0
      }
    }
    if (c.gas > 0 || c.brake > 0) { if (this.manual && !c._touch) this.manual = false }

    // nitro
    this.boosting = !P && c.nitro && this.nitro > 0.02 && this.dir === 1 && throttle > 0.3
    if (this.boosting) this.nitro = Math.max(0, this.nitro - dt * 0.32)
    const top = this.top * (this.boosting ? 1.22 : 1) * (env.topMul || 1)
    const rtop = P ? 4.8 : 9

    // longitudinal
    let a = 0
    if (this.dir === 1) {
      if (throttle > 0.01 && vf > -0.3) { const k = Math.max(0, 1 - Math.pow(Math.max(vf, 0) / top, 2)); a += (P ? 7.2 : t.accel) * throttle * (0.35 + 0.65 * k) * (sp < 6 && !P ? 1.15 : 1) + (this.boosting ? 9 : 0) * k }
      if (throttle > 0.01 && vf < -0.3) a += t.brake * throttle
    } else {
      if (throttle > 0.01 && vf < 0.3) { const k = Math.max(0, 1 - Math.pow(Math.max(-vf, 0) / rtop, 2)); a -= (P ? 6 : 7) * throttle * (0.3 + 0.7 * k) }
      if (throttle > 0.01 && vf > 0.3) a -= t.brake * throttle
    }
    if (braking > 0.01) a -= Math.sign(vf) * Math.min(sp / dt, (P ? 24 : t.brake) * braking)
    const coasting = throttle < 0.02 && braking < 0.02
    a -= Math.sign(vf) * Math.min(sp / dt, (coasting ? (P ? 3.4 : 1.6) : 0.4) + 0.0016 * vf * vf + (env.drag || 0))
    if (c.hand) a -= Math.sign(vf) * Math.min(sp / dt, P ? 26 : 7)
    vf += a * dt
    if (P && coasting && Math.abs(vf) < 0.05) vf = 0

    // steering (speed sensitive)
    const maxS = (P ? 0.62 : t.steer) / (1 + (P ? 0 : sp / 15))
    const sIn = clamp(c.steer || 0, -1, 1) * maxS
    const rate = (c.steer ? 4.6 : 6.5)
    this.steer += clamp(sIn - this.steer, -rate * dt, rate * dt)

    // lateral grip & drift
    const slip = Math.atan2(vl, Math.max(Math.abs(vf), 1.5))
    this.slip = slip
    if (!P) {
      const spd = Math.hypot(vf, vl)
      if (!this.drifting && (c.hand && spd > 9 || Math.abs(slip) > 0.25 && spd > 10)) this.drifting = true
      if (this.drifting && (Math.abs(slip) < 0.08 || spd < 5)) this.drifting = false
    } else this.drifting = false
    let grip = P ? 30 : t.grip
    if (this.drifting) grip *= c.hand ? 0.2 : 0.2 + 0.35 * (1 - throttle) + (Math.abs(slip) > 1 ? 0.5 : 0)
    else if (c.hand && !P) grip *= 0.2
    const vl0 = vl; vl *= Math.exp(-grip * dt)
    if (this.drifting) { vf += Math.sign(vf || 1) * Math.abs(vl0 - vl) * 0.3; if (Math.hypot(vf, vl) > top) { const k = top / Math.hypot(vf, vl); vf *= k; vl *= k } }

    // yaw
    const rGeo = vf * Math.tan(this.steer) / this.wb
    const latMax = P ? 99 : t.grip * 1.45
    let rTarget = Math.max(-latMax / Math.max(sp, 1), Math.min(latMax / Math.max(sp, 1), rGeo))
    if (this.drifting) rTarget = rTarget * 1.3 + (c.steer || 0) * Math.sign(vf || 1) * 0.75 * (0.45 + 0.55 * throttle) - slip * 0.9
    if (c.hand && !P && sp > 6) rTarget += (c.steer || 0) * 0.5
    this.r += (rTarget - this.r) * Math.min(1, dt * (P ? 30 : this.drifting ? 5 : 12))
    const newH = this.h + this.r * dt

    // integrate in world space with old axes, then rotate heading (slip emerges naturally)
    this.vx = sin * vf + cos * vl; this.vz = cos * vf - sin * vl
    this.x += this.vx * dt; this.z += this.vz * dt; this.h = newH
    this.vf = vf; this.vl = vl
    this.accel = (vf - prevVf) / dt * 0.15 + this.accel * 0.85
    this.latAcc = vf * this.r * 0.2 + this.latAcc * 0.8

    if (env.height) {
      const y0 = env.height(this.x, this.z, this.y)
      this.y += (y0 - this.y) * Math.min(1, dt * 30)
      const fy = env.height(this.x + sin * 1.4, this.z + cos * 1.4, this.y), by = env.height(this.x - sin * 1.4, this.z - cos * 1.4, this.y)
      this.slope = Math.atan2(fy - by, 2.8)
      // gravity on slopes
      const g = Math.sin(this.slope) * 9.8 * dt
      this.vx -= sin * g; this.vz -= cos * g
    } else this.slope = 0
  }

  // Push out along normal n by depth; returns impact speed
  bounce(nx, nz, depth, e = 0.25) {
    this.x += nx * depth; this.z += nz * depth
    const vn = this.vx * nx + this.vz * nz
    if (vn < 0) {
      this.vx -= (1 + e) * vn * nx; this.vz -= (1 + e) * vn * nz
      this.vx *= 0.85; this.vz *= 0.85
      this.r *= 0.6
      return -vn
    }
    return 0
  }
  corners(pad = 0) {
    const s = Math.sin(this.h), c = Math.cos(this.h), out = []
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push([this.x + c * (this.hw + pad) * a + s * (this.hl + pad) * b, this.z - s * (this.hw + pad) * a + c * (this.hl + pad) * b])
    return out
  }
  obb() { return { x: this.x, z: this.z, h: this.h, hw: this.hw, hd: this.hl } }
}

// --- OBB SAT with minimum translation vector ------------------------------
function axesOf(o) { const c = Math.cos(o.h || 0), s = Math.sin(o.h || 0); return [[c, -s], [s, c]] }
function cornersOf(o) {
  const c = Math.cos(o.h || 0), s = Math.sin(o.h || 0), out = []
  for (const a of [-1, 1]) for (const b of [-1, 1]) out.push([o.x + c * o.hw * a + s * o.hd * b, o.z - s * o.hw * a + c * o.hd * b])
  return out
}
export function sat(a, b) {
  const R = a.hw + a.hd + b.hw + b.hd
  if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R) return null
  const ca = cornersOf(a), cb = cornersOf(b)
  let best = 1e9, bn = null
  for (const ax of [...axesOf(a), ...axesOf(b)]) {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9
    for (const p of ca) { const d = p[0] * ax[0] + p[1] * ax[1]; a0 = Math.min(a0, d); a1 = Math.max(a1, d) }
    for (const p of cb) { const d = p[0] * ax[0] + p[1] * ax[1]; b0 = Math.min(b0, d); b1 = Math.max(b1, d) }
    if (a1 < b0 || b1 < a0) return null
    const o = Math.min(a1 - b0, b1 - a0)
    if (o < best) { best = o; bn = ax }
  }
  // normal pointing from b to a
  let nx = bn[0], nz = bn[1]
  if ((a.x - b.x) * nx + (a.z - b.z) * nz < 0) { nx = -nx; nz = -nz }
  return { nx, nz, depth: best }
}
