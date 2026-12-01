// Spline track: sampled centreline with tangents, curvature, nearest-point queries and wall collisions.
import * as THREE from 'three'

export class Track {
  constructor(pts, { closed = true, width = 16, step = 2 } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal', .5)
    const L = curve.getLength(), n = Math.max(20, Math.round(L / step))
    this.closed = closed; this.width = width; this.n = n; this.len = L; this.ds = L / n
    this.x = new Float32Array(n + 1); this.z = new Float32Array(n + 1); this.h = new Float32Array(n + 1); this.k = new Float32Array(n + 1)
    const pt = curve.getSpacedPoints(n)
    for (let i = 0; i <= n; i++) { this.x[i] = pt[i].x; this.z[i] = pt[i].z }
    for (let i = 0; i <= n; i++) {
      const a = this.idx(i - 1), b = this.idx(i + 1)
      this.h[i] = Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a])
    }
    for (let i = 0; i <= n; i++) { const a = this.idx(i - 2), b = this.idx(i + 2); let d = this.h[b] - this.h[a]; d = Math.atan2(Math.sin(d), Math.cos(d)); this.k[i] = Math.abs(d) / (this.ds * 4) }
  }
  idx(i) { const n = this.n; return this.closed ? ((i % n) + n) % n : Math.max(0, Math.min(n, i)) }
  // point at distance s with lateral offset (positive = left)
  at(s, off = 0) {
    const f = s / this.ds, i0 = Math.floor(f), t = f - i0, a = this.idx(i0), b = this.idx(i0 + 1)
    const x = this.x[a] + (this.x[b] - this.x[a]) * t, z = this.z[a] + (this.z[b] - this.z[a]) * t
    let dh = this.h[b] - this.h[a]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = this.h[a] + dh * t
    return { x: x + Math.cos(h) * off, z: z - Math.sin(h) * off, h }
  }
  wrap(s) { return this.closed ? ((s % this.len) + this.len) % this.len : Math.max(0, Math.min(this.len, s)) }
  // nearest sample near a hint index
  nearest(x, z, hint = -1, win = 40) {
    let best = 1e18, bi = 0
    const scan = (i0, i1) => { for (let k = i0; k <= i1; k++) { const i = this.idx(k), d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < best) { best = d; bi = i } } }
    if (hint < 0) scan(0, this.n); else scan(hint - win, hint + win)
    const i = bi, h = this.h[i], dx = x - this.x[i], dz = z - this.z[i]
    const along = dx * Math.sin(h) + dz * Math.cos(h), lat = dx * Math.cos(h) - dz * Math.sin(h)
    return { i, s: this.wrap(i * this.ds + along), lat, h }
  }
  maxCurv(s, ahead) { let m = 0; for (let d = 0; d < ahead; d += this.ds * 2) { const i = this.idx(Math.round((s + d) / this.ds)); if (this.k[i] > m) m = this.k[i] } return m }
}

// Road + barrier meshes
export function trackMeshes(T, { roadMat, wallMat, stripMat, lineTex, wallH = 1.1 }) {
  const g = new THREE.Group(), n = T.closed ? T.n + 1 : T.n + 1, w = T.width / 2
  const rp = [], ru = [], ri = []
  for (let i = 0; i < n; i++) {
    const j = T.idx(i), h = T.h[j], lx = Math.cos(h), lz = -Math.sin(h), v = i * T.ds / 8
    rp.push(T.x[j] + lx * w, .02, T.z[j] + lz * w, T.x[j] - lx * w, .02, T.z[j] - lz * w); ru.push(0, v, 1, v)
    if (i < n - 1) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  }
  const road = new THREE.BufferGeometry(); road.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); road.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2)); road.setIndex(ri); road.computeVertexNormals()
  const rm = new THREE.Mesh(road, roadMat); rm.receiveShadow = true; g.add(rm)
  // barriers: inner faces + top for each side
  for (const side of [1, -1]) {
    const p = [], idx = [], sp = []
    for (let i = 0; i < n; i++) {
      const j = T.idx(i), h = T.h[j], lx = Math.cos(h) * side, lz = -Math.sin(h) * side, x = T.x[j] + lx * (w + .3), z = T.z[j] + lz * (w + .3)
      p.push(x, 0, z, x, wallH, z, x + lx * .5, wallH, z + lz * .5, x + lx * .5, 0, z + lz * .5)
      sp.push(x - lx * .02, wallH - .12, z - lz * .02, x - lx * .02, wallH - .02, z - lz * .02)
      if (i < n - 1) {
        const a = i * 4, b = a + 4
        const q = (p0, p1, p2, p3) => side > 0 ? idx.push(p0, p1, p2, p0, p2, p3) : idx.push(p0, p2, p1, p0, p3, p2)
        q(a, b, b + 1, a + 1); q(a + 1, b + 1, b + 2, a + 2); q(a + 2, b + 2, b + 3, a + 3)
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setIndex(idx); geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, wallMat); m.castShadow = m.receiveShadow = true; g.add(m)
    if (stripMat) {
      const si = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; side > 0 ? si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals(); g.add(new THREE.Mesh(sg, stripMat))
    }
  }
  return g
}
