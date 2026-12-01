import { useEffect, useRef, useState } from 'react'
import { useHud, useGame, useProfile } from '../store'
import { PARKING } from '../data/parking'
import { RACES } from '../data/races'
import { input, isTouch } from '../game/input'
import { cmd } from '../game/commands'
import { setSound, sfx } from '../game/audio'
import Minimap from './Minimap'
import RadioButton from './Radio'

const Icon = ({ d, className = 'w-5 h-5' }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
export const ICONS = {
  cam: 'M3 8h3l2-3h8l2 3h3v11H3zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  restart: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6'
}
export const IconBtn = ({ icon, label, onClick, active = true }) => (
  <button aria-label={label} title={label} onClick={onClick} className={`pointer-events-auto w-11 h-11 rounded-xl glass grid place-items-center hover:bg-white/10 ${active ? '' : 'text-mute'}`}><Icon d={ICONS[icon]} /></button>
)

function Gauge() {
  const speed = useHud(s => s.speed), rpm = useHud(s => s.rpm), gear = useHud(s => s.gear), nitro = useHud(s => s.nitro), boost = useHud(s => s.boost), mode = useGame(s => s.mode)
  const R = 54, C = 2 * Math.PI * R * .75, frac = Math.min(1, rpm / 8000), red = rpm > 7000
  return (
    <div className="glass rounded-3xl p-3 flex items-center gap-3">
      <div className="relative w-[124px] h-[124px] shrink-0">
        <svg viewBox="0 0 124 124" className="absolute inset-0">
          <circle cx="62" cy="62" r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="9" strokeDasharray={`${C} 999`} transform="rotate(135 62 62)" strokeLinecap="round" />
          <circle cx="62" cy="62" r={R} fill="none" stroke="#ff4d4d" strokeWidth="9" strokeDasharray={`${C * .125} 999`} strokeDashoffset={-C * .875} transform="rotate(135 62 62)" opacity=".55" />
          <circle cx="62" cy="62" r={R} fill="none" stroke={red ? '#ff4d4d' : '#35e0ff'} strokeWidth="9" strokeDasharray={`${C * frac} 999`} transform="rotate(135 62 62)" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 6px ${red ? '#ff4d4d' : '#35e0ff'})` }} />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = (135 + i / 8 * 270) * Math.PI / 180; return <text key={i} x={62 + Math.cos(a) * 40} y={62 + Math.sin(a) * 40 + 3} fontSize="8" fill="rgba(255,255,255,.55)" textAnchor="middle" fontWeight="700">{i}</text> })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div><div className="display text-[40px] tabnum">{Math.round(speed)}</div><div className="text-[10px] text-mute font-semibold -mt-0.5">km/h</div></div>
        </div>
      </div>
      <div className="flex flex-col gap-2 pr-1">
        <div className={`w-12 h-12 rounded-xl grid place-items-center display text-3xl ${gear === 'R' ? 'bg-danger text-white' : 'bg-white/10'}`}>{gear}</div>
        {mode === 'race' && <div className="w-12">
          <div className="text-[10px] font-bold text-cyan mb-1">NOS</div>
          <div className="h-16 w-3 mx-auto rounded-full bg-white/10 overflow-hidden flex flex-col-reverse"><div className={`w-full rounded-full ${boost ? 'bg-neon' : 'bg-cyan'}`} style={{ height: `${nitro * 100}%`, boxShadow: '0 0 10px #35e0ff' }} /></div>
        </div>}
        <div className="text-[10px] text-mute tabnum text-center">{Math.round(rpm / 100) * 100} rpm</div>
      </div>
    </div>
  )
}

// Steering wheel: shows steer angle; on touch it is draggable (analog steering)
function Wheel({ interactive }) {
  const steer = useHud(s => s.steer), ref = useRef(), drag = useRef(null), [ang, setAng] = useState(null)
  const shown = ang !== null ? ang : -steer / .62 * 450
  const down = e => { if (!interactive) return; e.preventDefault(); ref.current.setPointerCapture(e.pointerId); const r = ref.current.getBoundingClientRect(); drag.current = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, last: Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)), acc: ang || 0 } }
  const move = e => { const d = drag.current; if (!d) return; const a = Math.atan2(e.clientY - d.cy, e.clientX - d.cx); let da = a - d.last; da = Math.atan2(Math.sin(da), Math.cos(da)); d.last = a; d.acc = Math.max(-450, Math.min(450, d.acc + da * 180 / Math.PI)); setAng(d.acc); input.steerAxis = -d.acc / 450 }
  const up = () => { drag.current = null; setAng(null); input.steerAxis = null }
  return (
    <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} className={`relative ${interactive ? 'w-36 h-36 pointer-events-auto touch-none' : 'w-24 h-24'}`} aria-label="Steering wheel">
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_6px_14px_rgba(0,0,0,.5)]" style={{ transform: `rotate(${shown}deg)`, transition: ang !== null ? 'none' : 'transform .06s linear' }}>
        <circle cx="50" cy="50" r="44" fill="none" stroke="#1b1c20" strokeWidth="11" />
        <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="2" />
        <rect x="47" y="4" width="6" height="8" rx="1.5" fill="#ffcf33" />
        <path d="M14 56 Q50 46 86 56 L80 66 Q50 58 20 66 Z" fill="#26272c" />
        <path d="M44 62 L56 62 L54 90 L46 90 Z" fill="#26272c" />
        <circle cx="50" cy="58" r="12" fill="#17181c" stroke="rgba(255,255,255,.15)" />
        <text x="50" y="62" textAnchor="middle" fontSize="10" fontWeight="800" fill="#ffcf33" fontFamily="Saira Condensed">YB</text>
      </svg>
    </div>
  )
}

function Shifter() {
  const dir = useHud(s => s.dir)
  return (
    <button aria-label="Toggle drive / reverse" onClick={() => cmd.toggleGear()} className="pointer-events-auto glass rounded-2xl p-2 flex flex-col items-center gap-1 w-16">
      <span className={`w-11 h-9 rounded-lg grid place-items-center display text-2xl ${dir > 0 ? 'bg-ok text-[#06210f]' : 'text-mute'}`}>D</span>
      <span className="w-1.5 h-4 rounded bg-white/20" />
      <span className={`w-11 h-9 rounded-lg grid place-items-center display text-2xl ${dir < 0 ? 'bg-danger text-white' : 'text-mute'}`}>R</span>
      <span className="text-[10px] text-mute font-semibold">{isTouch ? 'tap' : 'E key'}</span>
    </button>
  )
}

function Strikes() {
  const n = useHud(s => s.strikes)
  return (<div className="glass rounded-xl px-3 py-2 flex items-center gap-2"><span className="text-xs font-bold text-mute">Damage</span>
    {[0, 1, 2].map(i => <span key={i} className={`w-5 h-5 rounded-md grid place-items-center text-[11px] font-black ${i < n ? 'bg-danger text-white' : 'bg-white/10 text-white/30'}`}>✕</span>)}</div>)
}

function Toast() {
  const msg = useHud(s => s.msg), key = useHud(s => s.msgKey)
  if (!msg) return null
  return <div key={key} className="toast absolute left-1/2 top-[22%] display text-3xl md:text-4xl whitespace-nowrap drop-shadow-[0_2px_12px_rgba(0,0,0,.8)]">{msg}</div>
}

function Countdown() {
  const c = useHud(s => s.countdown)
  if (c < 0) return null
  return <div key={c} className="pop absolute inset-0 grid place-items-center pointer-events-none"><div className={`display text-[140px] md:text-[200px] ${c === 0 ? 'text-ok' : 'text-bay'} drop-shadow-[0_0_40px_rgba(0,0,0,.6)]`}>{c === 0 ? 'GO!' : c}</div></div>
}

function ParkMeter() {
  const park = useHud(s => s.park), ok = useHud(s => s.parkOk), hint = useHud(s => s.parkHint), mode = useGame(s => s.mode)
  if (park < 0 || mode !== 'park') return null
  const C = 100.5
  return (<div className="absolute left-1/2 -translate-x-1/2 bottom-[150px] md:bottom-[120px] glass-strong rounded-full pl-1.5 pr-4 py-1.5 flex items-center gap-2.5 border-bay/40">
    <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90"><circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="5" /><circle cx="20" cy="20" r="16" fill="none" stroke={ok ? '#3ddc84' : '#ffcf33'} strokeWidth="5" strokeDasharray={C} strokeDashoffset={C * (1 - park)} strokeLinecap="round" /></svg>
    <span className="font-bold text-sm">{hint}</span></div>)
}

function DriftPanel() {
  const d = useHud(s => s.drift), live = useHud(s => s.driftLive), combo = useHud(s => s.driftCombo)
  return (<div className="glass rounded-2xl px-4 py-2 text-center">
    <div className="text-[11px] font-bold text-neon">DRIFT SCORE</div>
    <div className="display text-4xl tabnum">{(d || 0).toLocaleString()}</div>
    {live > 0 && <div className="text-sm font-bold text-bay tabnum">+{live.toLocaleString()} <span className="text-neon">x{combo}</span></div>}
  </div>)
}

function TopCenter() {
  const mode = useGame(s => s.mode), idx = useGame(s => s.eventId)
  const timeLeft = useHud(s => s.timeLeft), time = useHud(s => s.time), pos = useHud(s => s.pos), total = useHud(s => s.total), lap = useHud(s => s.lap), laps = useHud(s => s.laps), draft = useHud(s => s.draft), progress = useHud(s => s.progress)
  if (mode === 'park') return (<div className="text-center drop-shadow-[0_2px_14px_rgba(0,0,0,.6)]"><div className={`display text-5xl tabnum ${timeLeft < 10 ? 'text-danger' : ''}`}>{timeLeft.toFixed(1)}</div><div className="text-xs font-semibold text-ink/80">seconds left</div></div>)
  const R = RACES[idx]
  if (R.kind === 'drift') return (<div className="flex flex-col items-center gap-2"><DriftPanel /><div className="chip tabnum">Lap {lap}/{laps} · {time.toFixed(1)}s · targets {R.target.map(t => t / 1000 + 'k').join(' / ')}</div></div>)
  return (<div className="flex flex-col items-center gap-1.5">
    <div className="glass rounded-2xl px-4 py-1.5 flex items-baseline gap-4">
      <div><span className="display text-5xl tabnum">{pos}</span><span className="display text-2xl text-mute">/{total}</span></div>
      {laps > 0 ? <div className="text-sm font-bold tabnum">Lap {lap}/{laps}</div> : <div className="w-28 h-2 rounded-full bg-white/10 overflow-hidden self-center"><div className="h-full bg-bay" style={{ width: `${(progress || 0) * 100}%` }} /></div>}
      <div className="text-sm font-semibold tabnum text-mute">{time.toFixed(1)}s</div>
    </div>
    {draft && <div className="chip text-cyan">Slipstream · NOS charging</div>}
  </div>)
}

function Touch({ mode }) {
  const hold = k => ({
    onPointerDown: e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); input[k] = 1; e.currentTarget.dataset.on = 1 },
    onPointerUp: e => { input[k] = 0; delete e.currentTarget.dataset.on }, onPointerCancel: e => { input[k] = 0; delete e.currentTarget.dataset.on }
  })
  const pedal = k => ({
    onPointerDown: e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); input[k] = 1 },
    onPointerUp: () => { input[k] = 0 }, onPointerCancel: () => { input[k] = 0 }
  })
  const pb = 'pointer-events-auto touch-none select-none grid place-items-center font-black'
  return (
    <div className="absolute inset-x-0 bottom-0 safe-b safe-x flex items-end justify-between pointer-events-none">
      <div className="flex items-end gap-3"><Wheel interactive /></div>
      <div className="flex items-end gap-2.5">
        {mode === 'race' ? <button {...hold('nitro')} className={`${pb} w-16 h-16 rounded-full bg-neon/30 border border-neon text-sm`}>NOS</button> : <Shifter />}
        <button {...hold('hand')} className={`${pb} w-14 h-14 rounded-full glass text-xs`}>HB</button>
        <button {...pedal('down')} aria-label="Brake" className={`${pb} w-[68px] h-[96px] rounded-2xl bg-danger/25 border border-danger/60`}><svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor"><path d="M12 20 4 10h16z" /></svg></button>
        <button {...pedal('up')} aria-label="Accelerate" className={`${pb} w-[68px] h-[110px] rounded-2xl bg-ok/25 border border-ok/60`}><svg viewBox="0 0 24 24" className="w-7 h-7" fill="currentColor"><path d="M12 4l8 10H4z" /></svg></button>
      </div>
    </div>
  )
}

export default function HUD() {
  const mode = useGame(s => s.mode), idx = useGame(s => s.eventId), camName = useHud(s => s.camName)
  const sound = useProfile(s => s.settings.sound), setSetting = useProfile(s => s.setSetting)
  const [touch, setTouch] = useState(isTouch)
  useEffect(() => { const f = () => setTouch(true); addEventListener('touchstart', f, { once: true, passive: true }); return () => removeEventListener('touchstart', f) }, [])
  const name = mode === 'park' ? PARKING[idx]?.name : RACES[idx]?.name
  const sub = mode === 'park' ? `Parking · level ${idx + 1}` : RACES[idx]?.kind === 'drift' ? 'Drift event' : RACES[idx]?.kind === 'sprint' ? 'Sprint' : 'Circuit race'
  return (
    <div className="absolute inset-0 pointer-events-none z-10">
      <div className="absolute inset-x-0 top-0 safe-t safe-x flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2 items-start">
          <div className="glass rounded-2xl px-4 py-2"><div className="text-[11px] font-bold text-bay">{sub}</div><div className="display text-2xl">{name}</div></div>
          {mode === 'park' && <Strikes />}
        </div>
        <div className="absolute left-1/2 -translate-x-1/2 safe-t top-0"><TopCenter /></div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            <IconBtn icon="cam" label="Camera (C)" onClick={() => cmd.cycleCam()} />
            <RadioButton />
            <IconBtn icon={sound ? 'sound' : 'mute'} label="Sound (M)" onClick={() => { setSetting('sound', !sound); setSound(!sound) }} active={sound} />
            <IconBtn icon="restart" label="Restart (R)" onClick={() => cmd.restart()} />
            <IconBtn icon="pause" label="Pause (P)" onClick={() => useGame.getState().setPaused(true)} />
          </div>
          <Minimap size={touch ? 160 : 220} />
          {!touch && <div className="chip text-xs text-mute">{camName || ''} camera · C</div>}
        </div>
      </div>
      <Countdown />
      <Toast />
      <ParkMeter />
      {!touch && <div className="absolute left-0 bottom-0 safe-b safe-x flex items-end gap-3"><Gauge />{mode === 'park' && <><Wheel /><Shifter /></>}</div>}
      {touch && <div className="absolute left-1/2 -translate-x-1/2 bottom-1 scale-[.62] origin-bottom safe-b"><Gauge /></div>}
      {touch && <Touch mode={mode} />}
    </div>
  )
}
