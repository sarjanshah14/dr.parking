import { useEffect, useState } from 'react'
import { useProfile } from '../store'
import { radioPlay, radioStop, STATIONS } from '../game/radio'

// Cycles: off -> Neon FM -> Drift Phonk -> off
export function cycleRadio() {
  const { settings, setSetting } = useProfile.getState()
  if (!settings.radio) { setSetting('radio', true); setSetting('station', 0); radioPlay(0) }
  else if (settings.station === 0) { setSetting('station', 1); radioPlay(1) }
  else { setSetting('radio', false); radioStop() }
}

export default function RadioButton({ wide }) {
  const on = useProfile(s => s.settings.radio), st = useProfile(s => s.settings.station)
  const [, force] = useState(0)
  useEffect(() => { if (on) radioPlay(st); return () => {} }, [])
  const label = on ? STATIONS[st].name : 'Radio off'
  if (wide) return (
    <button onClick={() => { cycleRadio(); force(x => x + 1) }} className="glass rounded-xl px-3 h-11 flex items-center gap-2.5 hover:bg-white/10" aria-label="Radio (T)">
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="8" width="18" height="12" rx="2" /><path d="M7 8l10-5" /><circle cx="15" cy="14" r="3" /><path d="M6 12h3M6 16h3" /></svg>
      <span className="text-left leading-tight"><span className="block text-[10px] text-mute font-semibold">Radio · T</span><span className={`block text-sm font-bold ${on ? (st ? 'text-neon' : 'text-cyan') : 'text-mute'}`}>{label}</span></span>
      {on && <span className="flex gap-0.5 items-end h-4">{[0, 1, 2].map(i => <span key={i} className="w-1 bg-current rounded animate-pulse" style={{ height: 6 + i * 4, animationDelay: i * .15 + 's' }} />)}</span>}
    </button>)
  return (
    <button onClick={() => { cycleRadio(); force(x => x + 1) }} title={`Radio: ${label} (T)`} aria-label="Radio" className={`pointer-events-auto w-11 h-11 rounded-xl glass grid place-items-center hover:bg-white/10 ${on ? (st ? 'text-neon' : 'text-cyan') : 'text-mute'}`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="8" width="18" height="12" rx="2" /><path d="M7 8l10-5" /><circle cx="15" cy="14" r="3" /><path d="M6 12h3M6 16h3" /></svg>
    </button>)
}
