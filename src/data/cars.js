// Car catalogue. Stats are 1-10 base values; upgrades add up to +5 each.
// body: procedural profile key in three/carGeometry.js
export const CARS = [
  {
    id: 'sketch', name: 'Sketch SUV', tag: 'Your whiteboard drawing, built for real', price: 0, body: 'suv',
    stats: { speed: 4, accel: 4, handling: 5, braking: 5 }, paint: '#c2271a', rim: 'five'
  },
  {
    id: 'gti', name: 'Volt GTi', tag: 'Light, eager hot hatch', price: 8000, body: 'hatch',
    stats: { speed: 5, accel: 6, handling: 7, braking: 6 }, paint: '#f2f2ee', rim: 'mesh'
  },
  {
    id: 'rs', name: 'Kaze RS Coupe', tag: 'Balanced rear-drive drifter', price: 22000, body: 'coupe',
    stats: { speed: 6, accel: 6, handling: 8, braking: 7 }, paint: '#1546b8', rim: 'ten'
  },
  {
    id: 'v8', name: 'Brute V8', tag: 'Straight-line muscle, loose rear', price: 45000, body: 'muscle',
    stats: { speed: 8, accel: 8, handling: 5, braking: 6 }, paint: '#111214', rim: 'dish'
  },
  {
    id: 'hyper', name: 'Aurora Hyper GT', tag: 'Carbon, wings and silly numbers', price: 95000, body: 'hyper',
    stats: { speed: 10, accel: 9, handling: 9, braking: 9 }, paint: '#ff6a00', rim: 'ten'
  }
]
export const carById = id => CARS.find(c => c.id === id) || CARS[0]

export const PAINTS = ['#c2271a', '#ff6a00', '#f2b705', '#3a7d2c', '#0d8f7a', '#35a7ff', '#1546b8', '#5b2bd6', '#ff2bd6', '#f2f2ee', '#8a8f96', '#111214']
export const FINISHES = [
  { id: 'metallic', name: 'Metallic' },
  { id: 'matte', name: 'Matte' },
  { id: 'pearl', name: 'Pearl' }
]
export const RIMS = [
  { id: 'five', name: '5-spoke', price: 0 },
  { id: 'ten', name: '10-spoke', price: 1200 },
  { id: 'mesh', name: 'Mesh', price: 1800 },
  { id: 'dish', name: 'Deep dish', price: 2500 }
]
export const RIM_COLORS = ['#c9ccd1', '#2a2b2e', '#c8a24a', '#ffffff']

export const STAT_NAMES = { speed: 'Top speed', accel: 'Acceleration', handling: 'Handling', braking: 'Braking' }
export const upgradeCost = (car, level) => Math.round((600 + car.price * 0.04) * Math.pow(1.6, level))

// Turn 1-15 stat points into physics numbers
export function tune(car, up = {}) {
  const s = k => car.stats[k] + (up[k] || 0)
  return {
    top: 34 + s('speed') * 4.6,          // m/s  (~150 - 330 km/h)
    accel: 7 + s('accel') * 1.05,        // m/s^2 at low speed
    grip: 6.5 + s('handling') * 0.55,    // lateral grip
    steer: 0.5 + s('handling') * 0.012,  // max steer (rad)
    brake: 20 + s('braking') * 1.6,      // m/s^2
    body: car.body
  }
}
