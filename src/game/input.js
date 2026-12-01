// Shared input state. Keyboard writes digital values, touch UI writes analog ones.
export const input = {
  up: 0, down: 0, left: 0, right: 0, hand: 0, nitro: 0, horn: 0,
  steerAxis: null,   // analog steering from the touch wheel (-1..1, +1 = left), overrides keys
  gasAxis: null, brakeAxis: null
}
const listeners = new Set()
export const onKey = fn => { listeners.add(fn); return () => listeners.delete(fn) }

const MAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  Space: 'hand', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyH: 'horn'
}
let bound = false
export function bindKeyboard() {
  if (bound) return; bound = true
  addEventListener('keydown', e => {
    const k = MAP[e.code]
    if (k) { input[k] = 1; e.preventDefault() }
    if (!e.repeat) listeners.forEach(fn => fn(e.code))
  })
  addEventListener('keyup', e => { const k = MAP[e.code]; if (k) input[k] = 0 })
  addEventListener('blur', () => { for (const k in MAP) input[MAP[k]] = 0 })
}

export const steerInput = () => input.steerAxis ?? ((input.left ? 1 : 0) - (input.right ? 1 : 0))
export const gasInput = () => Math.max(input.up, input.gasAxis || 0)
export const brakeInput = () => Math.max(input.down, input.brakeAxis || 0)
export const isTouch = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches
