import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CARS, carById } from './data/cars'

const defaultCustom = id => {
  const c = carById(id)
  return { paint: c.paint, finish: 'metallic', rim: c.rim, rimColor: '#c9ccd1', ownedRims: [c.rim], up: { speed: 0, accel: 0, handling: 0, braking: 0 } }
}

// Persistent player profile
export const useProfile = create(persist((set, get) => ({
  cash: 5000,
  rep: 0,
  owned: ['sketch'],
  selected: 'sketch',
  custom: { sketch: defaultCustom('sketch') },
  parkStars: {},   // levelId -> stars
  raceBest: {},    // raceId -> best position
  settings: { sound: true, radio: false, station: 0, reflections: true, quality: 'high' },
  earn: (cash, rep) => set(s => ({ cash: s.cash + cash, rep: s.rep + rep })),
  buy: id => {
    const c = carById(id), s = get()
    if (s.owned.includes(id) || s.cash < c.price) return false
    set({ cash: s.cash - c.price, owned: [...s.owned, id], selected: id, custom: { ...s.custom, [id]: defaultCustom(id) } })
    return true
  },
  select: id => set({ selected: id }),
  setCustom: (id, patch) => set(s => ({ custom: { ...s.custom, [id]: { ...(s.custom[id] || defaultCustom(id)), ...patch } } })),
  spend: amt => { const s = get(); if (s.cash < amt) return false; set({ cash: s.cash - amt }); return true },
  setStars: (lv, n) => set(s => ({ parkStars: { ...s.parkStars, [lv]: Math.max(s.parkStars[lv] || 0, n) } })),
  setRaceBest: (id, pos) => set(s => ({ raceBest: { ...s.raceBest, [id]: Math.min(s.raceBest[id] || 99, pos) } })),
  setSetting: (k, v) => set(s => ({ settings: { ...s.settings, [k]: v } })),
  reset: () => set({ cash: 5000, rep: 0, owned: ['sketch'], selected: 'sketch', custom: { sketch: defaultCustom('sketch') }, parkStars: {}, raceBest: {} })
}), { name: 'yellowbay-profile-v2' }))

export const customFor = (s, id) => s.custom[id] || defaultCustom(id)

// Session / UI state (not persisted)
export const useGame = create(set => ({
  screen: 'menu',     // menu | career | garage | play | results
  mode: null,         // 'park' | 'race'
  eventId: null,
  paused: false,
  result: null,
  runKey: 0,
  go: (screen, extra = {}) => set({ screen, paused: false, ...extra }),
  start: (mode, eventId) => set(s => ({ screen: 'play', mode, eventId, paused: false, result: null, runKey: s.runKey + 1 })),
  finish: result => set({ screen: 'results', result }),
  setPaused: p => set({ paused: p })
}))

// HUD data pushed from the game loop ~20x/s
export const useHud = create(() => ({
  speed: 0, rpm: 0, gear: 'N', nitro: 1, steer: 0, strikes: 0, time: 0, timeLeft: 0,
  lap: 1, laps: 1, pos: 1, total: 1, drift: 0, driftCombo: 1, msg: '', msgKey: 0, park: -1, parkHint: '', countdown: -1, slip: false, dir: 1, objective: ''
}))
export const hudMsg = msg => useHud.setState(s => ({ msg, msgKey: s.msgKey + 1 }))

export { CARS }
