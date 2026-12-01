# Yellow Bay: Street & Park

A 3D browser car game built with **React Three Fiber** (three.js), mixing neon street racing with Dr. Parking-style precision parking.

**Live:** https://drparking.vercel.app

## Modes
- **Street racing**: four events. Neon Circuit (wet night circuit, 5 AI), Sunset Highway (2.5 km sprint through traffic), Harbour Drift Zone (scored drifting), and Downtown Rush (two-way traffic). Includes arcade-sim physics, handbrake drifts, slipstream drafting, near-miss bonuses and rechargeable nitro.
- **Parking challenges**: eight levels. Forward bay, reverse bay, kerbside parallel with traffic, cone snake, tight garage with pillars, ramp to a deck, a two-storey car park and a night valet. Includes a 3-strike damage limit, a steering wheel and D/R shifter on screen, and 1-3 stars for time and accuracy. The minimap draws the route to the bay.

## Garage and progression
An orbitable showroom where you can buy five cars, change the paint (metallic, matte or pearl), swap and colour the rims, and upgrade top speed, acceleration, handling and braking. Cash, REP, cars and stars are saved in the browser.

## Controls
| Key | Action |
| --- | --- |
| W / ↑ | Accelerate (drive) |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Handbrake |
| Shift | Nitro |
| E | Toggle D / R (parking) |
| C | Camera |
| H | Horn |
| T | Radio (Neon FM synthwave / Drift Phonk) |
| M | Sound |
| R | Restart |
| P / Esc | Pause |

On phones and tablets you get a draggable steering wheel, pedals, a handbrake button, plus nitro (races) or the gear shifter (parking).

## Tech
- Vite + React 18, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` (bloom, ACES tone mapping, vignette)
- Procedural car models, textures, particles (tyre smoke, nitro flames, sparks, confetti) and skid marks. No asset downloads.
- Web Audio engine synth driven by RPM, with turbo spool and blow-off, tyre screech, impacts and a procedural step-sequencer radio.
- Zustand for state, with `persist` for save data.

```bash
npm install
npm run dev     # local dev
npm run build   # production build in dist/
```

Vercel builds this automatically (`vercel.json` sets the Vite preset). The original single-file game is kept in `legacy/`.
