import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGame, useProfile } from './store'
import { bindKeyboard, onKey, input } from './game/input'
import { cmd, setCmd } from './game/commands'
import { initAudio, setSound } from './game/audio'
import ParkingScene from './scenes/ParkingScene'
import RaceScene from './scenes/RaceScene'
import GarageScene from './scenes/GarageScene'
import HUD from './ui/HUD'
import { Menu, Career, Garage, Settings, Pause, Results } from './ui/Screens'
import { cycleRadio } from './ui/Radio'

function World() {
  const screen = useGame(s => s.screen), mode = useGame(s => s.mode), id = useGame(s => s.eventId), runKey = useGame(s => s.runKey)
  if (screen === 'play' || screen === 'results') return mode === 'park' ? <ParkingScene key={runKey} index={id} /> : <RaceScene key={runKey} index={id} />
  return <GarageScene orbit={screen === 'garage'} />
}

export default function App() {
  const screen = useGame(s => s.screen), paused = useGame(s => s.paused), quality = useProfile(s => s.settings.quality)
  useEffect(() => {
    bindKeyboard(); setSound(useProfile.getState().settings.sound)
    setCmd({ restart: () => { const g = useGame.getState(); if (g.mode) g.start(g.mode, g.eventId) } })
    const off = onKey(code => {
      initAudio()
      const g = useGame.getState()
      if (code === 'KeyT') cycleRadio()
      if (code === 'KeyM') { const p = useProfile.getState(), on = !p.settings.sound; p.setSetting('sound', on); setSound(on) }
      if (g.screen === 'play') {
        if (code === 'KeyC') cmd.cycleCam()
        if (code === 'KeyE') cmd.toggleGear()
        if (code === 'KeyR') cmd.restart()
        if (code === 'KeyP' || code === 'Escape') g.setPaused(!g.paused)
      } else if (g.screen === 'results') {
        if (code === 'KeyR') g.start(g.result.mode, g.result.index)
        if (code === 'Enter') g.go('career')
      }
    })
    const unlock = () => initAudio()
    addEventListener('pointerdown', unlock)
    const blur = () => { const g = useGame.getState(); if (g.screen === 'play') g.setPaused(true) }
    addEventListener('blur', blur)
    return () => { off(); removeEventListener('pointerdown', unlock); removeEventListener('blur', blur) }
  }, [])
  useEffect(() => { if (screen !== 'play') for (const k of ['up', 'down', 'left', 'right', 'hand', 'nitro']) input[k] = 0 }, [screen])
  return (
    <div className="fixed inset-0">
      <Canvas shadows flat dpr={quality === 'high' ? [1, 1.75] : [1, 1.2]} gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }} camera={{ position: [6, 3, 8], fov: 50, near: .5, far: 3000 }}>
        <Suspense fallback={null}><World /></Suspense>
      </Canvas>
      {screen === 'menu' && <Menu />}
      {screen === 'career' && <Career />}
      {screen === 'garage' && <Garage />}
      {screen === 'settings' && <Settings />}
      {(screen === 'play') && <HUD />}
      {screen === 'play' && paused && <Pause />}
      {screen === 'results' && <Results />}
    </div>
  )
}
