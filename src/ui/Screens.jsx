import { useState } from 'react'
import { useProfile, useGame, customFor } from '../store'
import { CARS, carById, PAINTS, FINISHES, RIMS, RIM_COLORS, STAT_NAMES, upgradeCost } from '../data/cars'
import { PARKING } from '../data/parking'
import { RACES } from '../data/races'
import { sfx, initAudio } from '../game/audio'
import RadioButton from './Radio'

const Money = ({ v }) => <span className="tabnum">${v.toLocaleString()}</span>
export function Wallet() {
  const cash = useProfile(s => s.cash), rep = useProfile(s => s.rep)
  return (<div className="flex gap-2">
    <div className="chip flex items-center gap-1.5"><span className="text-ok">$</span><span className="tabnum">{cash.toLocaleString()}</span></div>
    <div className="chip flex items-center gap-1.5"><span className="text-bay">REP</span><span className="tabnum">{rep.toLocaleString()}</span></div>
  </div>)
}
const Stars = ({ n, size = 'text-base' }) => <span className={`${size} tracking-[2px]`}>{[0, 1, 2].map(i => <span key={i} className={i < n ? 'text-bay' : 'text-white/20'}>★</span>)}</span>
const Back = ({ to = 'menu' }) => <button className="btn-sec !min-h-[44px]" onClick={() => useGame.getState().go(to)}>← Back</button>

export function Menu() {
  const go = useGame(s => s.go), car = carById(useProfile(s => s.selected))
  return (
    <div className="absolute inset-0 z-20 safe-t safe-b safe-x flex flex-col pointer-events-none overflow-y-auto">
      <div className="flex justify-between items-start pointer-events-auto"><Wallet /><RadioButton wide /></div>
      <div className="mt-auto mb-[4vh] max-w-[560px] pointer-events-auto">
        <div className="flex items-center gap-3 mb-3 [@media(max-height:520px)]:hidden">
          <span className="w-12 h-12 rounded-md border-4 border-bay grid place-items-center display text-3xl text-bay shadow-[0_0_24px_rgba(255,207,51,.4)]">P</span>
          <span className="text-mute font-semibold text-sm">Street racing × precision parking</span>
        </div>
        <h1 className="display text-[clamp(44px,min(13vh,12vw),96px)] leading-[.9]">YELLOW BAY</h1>
        <p className="text-mute text-lg mt-3 max-w-[44ch] [@media(max-height:520px)]:text-sm [@media(max-height:520px)]:mt-1">Race the neon city for cash and REP, then prove you can put it neatly between the lines. Your garage: <b className="text-ink">{car.name}</b>.</p>
        <div className="flex flex-wrap gap-3 mt-6 [@media(max-height:520px)]:mt-3">
          <button className="btn-pri text-lg px-8" onClick={() => { initAudio(); sfx.click(); go('career') }}>Play career</button>
          <button className="btn-sec text-lg px-8" onClick={() => { initAudio(); sfx.click(); go('garage') }}>Garage</button>
          <button className="btn-sec" onClick={() => { initAudio(); go('settings') }}>Settings</button>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 mt-6 text-mute text-[13px] [@media(max-height:620px)]:hidden">
          <span><span className="kbd">W</span> <span className="kbd">S</span> drive / brake</span><span><span className="kbd">A</span> <span className="kbd">D</span> steer</span>
          <span><span className="kbd">Space</span> handbrake</span><span><span className="kbd">Shift</span> nitro</span><span><span className="kbd">E</span> gear</span><span><span className="kbd">C</span> camera</span><span><span className="kbd">T</span> radio</span>
        </div>
      </div>
    </div>)
}

export function Career() {
  const [tab, setTab] = useState('race'), stars = useProfile(s => s.parkStars), rep = useProfile(s => s.rep), best = useProfile(s => s.raceBest)
  const start = useGame(s => s.start)
  return (
    <div className="absolute inset-0 z-20 safe-t safe-b safe-x flex flex-col bg-gradient-to-r from-black/85 via-black/60 to-transparent overflow-y-auto">
      <div className="flex justify-between items-center gap-3 flex-wrap"><Back /><Wallet /></div>
      <h2 className="display text-6xl mt-5">Career</h2>
      <div className="flex gap-2 mt-4">
        {[['race', 'Street racing'], ['park', 'Dr. Parking challenges']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`btn !min-h-[42px] ${tab === k ? 'bg-bay text-[#17140a]' : 'bg-white/10'}`}>{l}</button>)}
      </div>
      {tab === 'race' ? (
        <div className="grid sm:grid-cols-2 gap-3 mt-5 max-w-[860px]">
          {RACES.map((r, i) => {
            const locked = rep < r.minRep
            return (<button key={r.id} disabled={locked} onClick={() => { initAudio(); start('race', i) }} className="glass rounded-2xl p-4 text-left hover:border-bay disabled:opacity-50 transition">
              <div className="flex justify-between text-xs font-bold"><span className={r.mood === 'night' ? 'text-neon' : 'text-bay'}>{r.kind === 'drift' ? 'Drift zone' : r.kind === 'sprint' ? 'Highway sprint' : `Circuit · ${r.laps} laps`} · {r.mood}</span><span className="text-mute">{locked ? `🔒 ${r.minRep} REP` : best[r.id] ? `Best P${best[r.id]}` : r.ai ? `${r.ai} rivals` : 'Solo'}</span></div>
              <div className="display text-3xl mt-1">{r.name}</div>
              <p className="text-mute text-sm mt-1">{r.brief}</p>
              <div className="text-sm mt-2 font-semibold">Top prize <span className="text-ok"><Money v={r.prize[r.kind === 'drift' ? r.prize.length - 1 : 0]} /></span></div>
            </button>)
          })}
        </div>) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 max-w-[980px]">
          {PARKING.map((p, i) => {
            const locked = i > 0 && !stars[PARKING[i - 1].id]
            return (<button key={p.id} disabled={locked} onClick={() => { initAudio(); start('park', i) }} className="glass rounded-2xl p-4 text-left min-h-[150px] flex flex-col hover:border-bay disabled:opacity-50">
              <div className="text-xs font-bold text-mute">Level {i + 1}{locked ? ' · 🔒' : ''}</div>
              <div className="display text-2xl mt-1">{p.name}</div>
              <p className="text-mute text-xs mt-1 line-clamp-3">{p.brief}</p>
              <div className="mt-auto pt-2 flex justify-between items-center"><Stars n={stars[p.id] || 0} /><span className="text-xs text-ok font-bold"><Money v={p.reward} /></span></div>
            </button>)
          })}
        </div>)}
    </div>)
}

export function Garage() {
  const s = useProfile(), [view, setView] = useState(s.selected), [tab, setTab] = useState('paint')
  const car = carById(view), owned = s.owned.includes(view), c = customFor(s, view)
  const set = patch => { s.setCustom(view, patch); sfx.click() }
  return (
    <div className="absolute inset-0 z-20 safe-t safe-b safe-x flex flex-col pointer-events-none">
      <div className="flex justify-between items-center gap-3 flex-wrap pointer-events-auto"><Back /><Wallet /></div>
      <div className="mt-3 flex gap-2 overflow-x-auto pointer-events-auto pb-1">
        {CARS.map(k => <button key={k.id} onClick={() => setView(k.id)} className={`glass rounded-xl px-3 py-2 text-left shrink-0 ${view === k.id ? 'border-bay' : ''}`}>
          <div className="text-sm font-bold">{k.name}</div><div className="text-xs text-mute">{s.owned.includes(k.id) ? (s.selected === k.id ? 'Driving' : 'Owned') : <Money v={k.price} />}</div></button>)}
      </div>
      <div className="mt-auto ml-auto w-full max-w-[420px] glass-strong rounded-3xl p-5 pointer-events-auto max-h-[62vh] overflow-y-auto">
        <div className="display text-4xl">{car.name}</div>
        <div className="text-mute text-sm">{car.tag}</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-3">
          {Object.keys(STAT_NAMES).map(k => { const v = car.stats[k] + (c.up[k] || 0); return (<div key={k}><div className="flex justify-between text-xs"><span className="text-mute">{STAT_NAMES[k]}</span><span className="font-bold tabnum">{v}</span></div><div className="h-1.5 rounded bg-white/10 mt-1"><div className="h-full rounded bg-cyan" style={{ width: `${v / 15 * 100}%` }} /></div></div>) })}
        </div>
        {!owned ? (
          <button className="btn-pri w-full mt-4" disabled={s.cash < car.price} onClick={() => { if (s.buy(view)) sfx.cash() }}>Buy for ${car.price.toLocaleString()}{s.cash < car.price ? ' · not enough cash' : ''}</button>
        ) : (<>
          {s.selected !== view ? <button className="btn-pri w-full mt-4" onClick={() => { s.select(view); sfx.click() }}>Drive this car</button> : <div className="mt-4 text-sm text-ok font-bold">Currently driving</div>}
          <div className="flex gap-1.5 mt-4">{[['paint', 'Paint'], ['rims', 'Rims'], ['perf', 'Performance']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-lg py-2 text-sm font-bold ${tab === k ? 'bg-white/20' : 'bg-white/5'}`}>{l}</button>)}</div>
          {tab === 'paint' && <div className="mt-3">
            <div className="grid grid-cols-6 gap-2">{PAINTS.map(p => <button key={p} aria-label={p} onClick={() => set({ paint: p })} className={`aspect-square rounded-full border-2 ${c.paint === p ? 'border-bay scale-110' : 'border-white/20'}`} style={{ background: p }} />)}</div>
            <div className="flex gap-2 mt-3">{FINISHES.map(f => <button key={f.id} onClick={() => set({ finish: f.id })} className={`flex-1 rounded-lg py-2 text-sm font-bold ${c.finish === f.id ? 'bg-bay text-black' : 'bg-white/10'}`}>{f.name}</button>)}</div>
          </div>}
          {tab === 'rims' && <div className="mt-3">
            <div className="grid grid-cols-2 gap-2">{RIMS.map(r => { const has = (c.ownedRims || []).includes(r.id) || r.price === 0; return (
              <button key={r.id} onClick={() => { if (has) set({ rim: r.id }); else if (s.spend(r.price)) { s.setCustom(view, { rim: r.id, ownedRims: [...(c.ownedRims || []), r.id] }); sfx.cash() } }} className={`rounded-xl p-2.5 text-left ${c.rim === r.id ? 'bg-bay text-black' : 'bg-white/10'}`}>
                <div className="font-bold text-sm">{r.name}</div><div className="text-xs opacity-75">{has ? (c.rim === r.id ? 'Fitted' : 'Owned') : `$${r.price.toLocaleString()}`}</div></button>) })}</div>
            <div className="flex gap-2 mt-3 items-center"><span className="text-xs text-mute">Rim colour</span>{RIM_COLORS.map(rc => <button key={rc} aria-label={rc} onClick={() => set({ rimColor: rc })} className={`w-8 h-8 rounded-full border-2 ${c.rimColor === rc ? 'border-bay' : 'border-white/20'}`} style={{ background: rc }} />)}</div>
          </div>}
          {tab === 'perf' && <div className="mt-3 flex flex-col gap-2">{Object.keys(STAT_NAMES).map(k => { const lv = c.up[k] || 0, cost = upgradeCost(car, lv), max = lv >= 5; return (
            <div key={k} className="flex items-center gap-3 bg-white/5 rounded-xl p-2.5">
              <div className="flex-1"><div className="text-sm font-bold">{STAT_NAMES[k]}</div><div className="flex gap-1 mt-1">{[0, 1, 2, 3, 4].map(i => <span key={i} className={`h-1.5 flex-1 rounded ${i < lv ? 'bg-ok' : 'bg-white/15'}`} />)}</div></div>
              <button disabled={max || s.cash < cost} onClick={() => { if (s.spend(cost)) { s.setCustom(view, { up: { ...c.up, [k]: lv + 1 } }); sfx.cash() } }} className="btn-sec !min-h-[40px] !px-3 text-sm">{max ? 'Max' : `$${cost.toLocaleString()}`}</button>
            </div>) })}</div>}
        </>)}
      </div>
    </div>)
}

export function Settings() {
  const st = useProfile(s => s.settings), set = useProfile(s => s.setSetting), reset = useProfile(s => s.reset), [sure, setSure] = useState(false)
  const Row = ({ label, children }) => <div className="flex justify-between items-center py-3 border-b border-white/10 gap-4"><span className="font-semibold">{label}</span><div className="flex gap-2">{children}</div></div>
  const Opt = ({ k, v, l }) => <button onClick={() => set(k, v)} className={`rounded-lg px-3 py-1.5 text-sm font-bold ${st[k] === v ? 'bg-bay text-black' : 'bg-white/10'}`}>{l}</button>
  return (<div className="absolute inset-0 z-20 grid place-items-center p-4 bg-black/50"><div className="glass-strong rounded-3xl p-6 w-full max-w-[460px]">
    <div className="display text-4xl mb-2">Settings</div>
    <Row label="Graphics"><Opt k="quality" v="high" l="High" /><Opt k="quality" v="low" l="Fast" /></Row>
    <Row label="Wet road reflections"><Opt k="reflections" v={true} l="On" /><Opt k="reflections" v={false} l="Off" /></Row>
    <Row label="Sound"><Opt k="sound" v={true} l="On" /><Opt k="sound" v={false} l="Off" /></Row>
    <Row label="Save data">{sure ? <><button className="rounded-lg px-3 py-1.5 text-sm font-bold bg-danger" onClick={() => { reset(); setSure(false) }}>Erase</button><button className="rounded-lg px-3 py-1.5 text-sm font-bold bg-white/10" onClick={() => setSure(false)}>Keep</button></> : <button className="rounded-lg px-3 py-1.5 text-sm font-bold bg-white/10" onClick={() => setSure(true)}>Reset progress</button>}</Row>
    <p className="text-xs text-mute mt-3">Progress (cash, REP, cars, stars) is saved in this browser.</p>
    <button className="btn-pri w-full mt-4" onClick={() => useGame.getState().go('menu')}>Done</button>
  </div></div>)
}

export function Pause() {
  const g = useGame()
  return (<div className="absolute inset-0 z-30 grid place-items-center p-4 bg-black/45"><div className="glass-strong rounded-3xl p-6 w-full max-w-[420px] pop">
    <div className="text-bay font-bold text-sm">Paused</div><div className="display text-5xl mt-1">Take a breath</div>
    <div className="grid grid-cols-3 gap-2 mt-5"><button className="btn-sec" onClick={() => g.go('career')}>Quit</button><button className="btn-sec" onClick={() => g.start(g.mode, g.eventId)}>Restart</button><button className="btn-pri" onClick={() => g.setPaused(false)}>Resume</button></div>
  </div></div>)
}

export function Results() {
  const g = useGame(), r = g.result || {}
  const ev = r.mode === 'park' ? PARKING[r.index] : RACES[r.index]
  const rep = useProfile(st => st.rep)
  const hasNext = r.mode === 'park' ? r.index < PARKING.length - 1 : r.index < RACES.length - 1 && rep >= RACES[r.index + 1].minRep
  let title = r.win ? 'Parked.' : 'Scratched.', sub = r.reason || ''
  if (r.mode === 'race') { if (r.score !== undefined) { title = r.tier ? `Tier ${r.tier} drift` : 'Not enough angle'; sub = `Score ${r.score.toLocaleString()}` } else { title = r.pos === 1 ? 'Victory.' : `Finished P${r.pos}`; sub = `Position ${r.pos} of ${r.total}${r.best ? ` · best lap ${r.best.toFixed(2)}s` : ''}` } }
  else if (r.win) { title = r.stars === 3 ? 'Perfect park.' : 'Parked.'; sub = r.stars === 3 ? 'Inside the lines, straight, quick and clean.' : r.time > ev.par ? `Beat ${ev.par}s for another star.` : 'No damage and a straighter line earns the third star.' }
  return (<div className="absolute inset-0 z-30 grid place-items-center p-4 bg-black/40"><div className="glass-strong rounded-3xl p-6 w-full max-w-[480px] pop">
    <div className="text-sm font-bold text-bay">{ev?.name}</div>
    <div className={`display text-6xl mt-1 ${r.win ? 'text-bay' : 'text-danger'}`}>{title}</div>
    <p className="text-mute mt-2">{sub}</p>
    {r.mode === 'park' && r.win && <div className="text-center text-6xl my-3"><Stars n={r.stars} size="text-6xl" /></div>}
    <div className="grid grid-cols-3 gap-2 mt-4">
      <div className="bg-white/5 rounded-xl p-3"><div className="text-xs text-mute">Time</div><div className="display text-2xl tabnum">{(r.time || 0).toFixed(1)}s</div></div>
      <div className="bg-white/5 rounded-xl p-3"><div className="text-xs text-mute">Cash</div><div className="display text-2xl text-ok tabnum">+${(r.cash || 0).toLocaleString()}</div></div>
      <div className="bg-white/5 rounded-xl p-3"><div className="text-xs text-mute">REP</div><div className="display text-2xl text-bay tabnum">+{r.rep || 0}</div></div>
    </div>
    {r.mode === 'park' && r.win && <div className="text-sm text-mute mt-2">Precision {r.prec}% · damage {r.strikes}/3</div>}
    {r.bonus > 0 && <div className="text-sm text-mute mt-2">Includes ${r.bonus.toLocaleString()} near-miss bonus</div>}
    <div className="grid grid-cols-3 gap-2 mt-5">
      <button className="btn-sec" onClick={() => g.go('career')}>Career</button>
      <button className="btn-sec" onClick={() => g.start(r.mode, r.index)}>Retry</button>
      <button className="btn-pri" disabled={!hasNext || (r.mode === 'park' && !r.win)} onClick={() => g.start(r.mode, r.index + 1)}>Next</button>
    </div>
    <button className="btn-sec w-full mt-2" onClick={() => g.go('garage')}>Spend in garage</button>
  </div></div>)
}
