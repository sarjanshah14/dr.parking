// Grid A* with line-of-sight smoothing, used for the parking route on the minimap.
export function makeGrid(b, cs, obstacles, pad, clear) {
  const W = Math.ceil((b.x1 - b.x0) / cs), H = Math.ceil((b.z1 - b.z0) / cs), g = new Uint8Array(W * H)
  const idx = (x, z) => [Math.floor((x - b.x0) / cs), Math.floor((z - b.z0) / cs)]
  const mark = (o, val, p) => {
    const R = Math.hypot(o.hw, o.hd) + p, [i0, j0] = idx(o.x - R, o.z - R), [i1, j1] = idx(o.x + R, o.z + R), c = Math.cos(o.h || 0), s = Math.sin(o.h || 0)
    for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) {
      const x = b.x0 + (i + .5) * cs - o.x, z = b.z0 + (j + .5) * cs - o.z
      if (Math.abs(x * c - z * s) <= o.hw + p && Math.abs(x * s + z * c) <= o.hd + p) g[j * W + i] = val
    }
  }
  obstacles.forEach(o => mark(o, 1, pad)); if (clear) mark(clear, 0, .2)
  return { g, W, H, cs, b, idx }
}
export function astar(G, sx, sz, gx, gz) {
  const { g, W, H, cs, b, idx } = G
  const free = (i, j) => { for (let r = 0; r < 14; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const a = i + di, c = j + dj; if (a >= 0 && c >= 0 && a < W && c < H && !g[c * W + a]) return [a, c] } return [i, j] }
  const [si, sj] = free(...idx(sx, sz)), [gi, gj] = free(...idx(gx, gz)), S = sj * W + si, Gl = gj * W + gi
  const gs = new Float32Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H), heap = []
  const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break;[heap[m], heap[i]] = [heap[i], heap[m]]; i = m } } return top[1] }
  const hh = n => { const dx = Math.abs(n % W - gi), dy = Math.abs((n / W | 0) - gj); return dx + dy - .586 * Math.min(dx, dy) }
  gs[S] = 0; push(S, hh(S)); let it = 0
  while (heap.length && it++ < 60000) {
    const n = pop(); if (n === Gl) break; if (closed[n]) continue; closed[n] = 1; const x = n % W, y = n / W | 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const a = x + dx, c = y + dy; if (a < 0 || c < 0 || a >= W || c >= H) continue
      const m = c * W + a; if (g[m] || closed[m]) continue; if (dx && dy && (g[y * W + a] || g[c * W + x])) continue
      const cost = gs[n] + (dx && dy ? 1.414 : 1); if (cost < gs[m]) { gs[m] = cost; from[m] = n; push(m, cost + hh(m)) }
    }
  }
  if (from[Gl] < 0 && Gl !== S) return null
  const cells = []; for (let n = Gl; n >= 0; n = from[n]) { cells.push(n); if (n === S) break } cells.reverse()
  const pts = cells.map(n => [b.x0 + (n % W + .5) * cs, b.z0 + ((n / W | 0) + .5) * cs])
  const los = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), st = Math.ceil(d / (cs * .5)); for (let k = 1; k < st; k++) { const [i, j] = idx(p[0] + (q[0] - p[0]) * k / st, p[1] + (q[1] - p[1]) * k / st); if (g[j * W + i]) return false } return true }
  const out = [pts[0]]; let k = 0
  while (k < pts.length - 1) { let j = pts.length - 1; while (j > k + 1 && !los(pts[k], pts[j])) j--; out.push(pts[j]); k = j }
  return out
}
