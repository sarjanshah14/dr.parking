import { useEffect, useRef } from 'react'
import { mapState } from '../game/mapState'

// Draws mapState every animation frame. Fits bounds, or follows the player for long tracks.
export default function Minimap({ size = 210 }) {
  const ref = useRef()
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'); let raf, bg = null, bgVer = -1, lastW = 0
    const draw = t => {
      raf = requestAnimationFrame(draw)
      const b = mapState.bounds, wpx = cv.clientWidth, hpx = cv.clientHeight, dpr = Math.min(devicePixelRatio, 2)
      if (cv.width !== wpx * dpr) { cv.width = wpx * dpr; cv.height = hpx * dpr }
      const W = cv.width, H = cv.height, p = mapState.player
      let s, X, Z
      if (mapState.follow && p) { s = W / 260; X = x => W / 2 + (x - p.x) * s; Z = z => H * .62 + (z - p.z) * s }
      else { s = Math.min(W / (b.x1 - b.x0), H / (b.z1 - b.z0)); const ox = (W - (b.x1 - b.x0) * s) / 2, oz = (H - (b.z1 - b.z0) * s) / 2; X = x => ox + (x - b.x0) * s; Z = z => oz + (z - b.z0) * s }
      // static layer cache (fit mode only)
      if (!mapState.follow) {
        if (bgVer !== mapState.version || lastW !== W) { bg = document.createElement('canvas'); bg.width = W; bg.height = H; mapState.drawStatic && mapState.drawStatic(bg.getContext('2d'), X, Z, s); bgVer = mapState.version; lastW = W }
        g.drawImage(bg, 0, 0)
      } else { g.clearRect(0, 0, W, H); mapState.drawStatic && mapState.drawStatic(g, X, Z, s) }
      const obb = (o, fill) => { g.save(); g.translate(X(o.x), Z(o.z)); g.rotate(-(o.h || 0)); g.fillStyle = fill; g.fillRect(-o.hw * s, -o.hd * s, o.hw * 2 * s, o.hd * 2 * s); g.restore() }
      const tg = mapState.target, tt = t / 1000
      if (tg) { g.save(); g.translate(X(tg.x), Z(tg.z)); g.rotate(-tg.h); g.fillStyle = `rgba(255,207,51,${.35 + .25 * Math.sin(tt * 5)})`; g.strokeStyle = '#ffcf33'; g.lineWidth = Math.max(1.5, s * .2); g.fillRect(-tg.w / 2 * s, -tg.l / 2 * s, tg.w * s, tg.l * s); g.strokeRect(-tg.w / 2 * s, -tg.l / 2 * s, tg.w * s, tg.l * s); g.restore() }
      for (const o of mapState.others) { const r = Math.max(o.hd * s, 3 * dpr); if (mapState.follow || r > o.hd * s) { g.fillStyle = o.color; g.beginPath(); g.arc(X(o.x), Z(o.z), Math.max(2.5 * dpr, o.hw * s), 0, 7); g.fill() } else obb(o, o.color) }
      const path = mapState.path
      if (path.length > 1) {
        g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(53,208,255,.28)'; g.lineWidth = Math.max(4, s * 1.6); g.beginPath(); path.forEach((q, i) => i ? g.lineTo(X(q[0]), Z(q[1])) : g.moveTo(X(q[0]), Z(q[1]))); g.stroke()
        g.strokeStyle = '#5fe0ff'; g.lineWidth = Math.max(2, s * .55); g.setLineDash([Math.max(4, s * 1.4), Math.max(3, s)]); g.lineDashOffset = -tt * Math.max(10, s * 6); g.stroke(); g.setLineDash([])
      }
      if (p) { g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(-p.h); const a = Math.max(5 * dpr, s * 1.3); g.fillStyle = '#fff'; g.strokeStyle = '#ff3b2f'; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(0, a * 1.5); g.lineTo(a, -a); g.lineTo(0, -a * .45); g.lineTo(-a, -a); g.closePath(); g.fill(); g.stroke(); g.restore() }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className="rounded-2xl glass block" style={{ width: size, height: Math.round(size * .7) }} aria-label="Minimap" />
}
