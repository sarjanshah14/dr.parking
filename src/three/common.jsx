import { useRef, useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sky, Stars } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping, BrightnessContrast, HueSaturation } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useProfile } from '../store'

// Lighting presets: day, dusk, night (neon)
export const MOODS = {
  day: { sun: [60, 70, 40], sunColor: '#fff1dc', sunI: 2.6, hemi: ['#cfe3ff', '#5a5246', .55], fog: ['#b9d3ea', 140, 420], env: 1, sky: { turbidity: 6, rayleigh: 1.2, mie: .004 } },
  dusk: { sun: [-80, 12, 50], sunColor: '#ff9a5c', sunI: 1.5, hemi: ['#6a77b8', '#2a1f1a', .35], fog: ['#d58a6a', 90, 380], env: .7, sky: { turbidity: 9, rayleigh: 3, mie: .01 } },
  night: { sun: [40, 60, -30], sunColor: '#8fa6ff', sunI: .35, hemi: ['#3a4a8a', '#0b0b12', .22], fog: ['#0b0b16', 60, 300], env: .45, night: true }
}

export function Atmosphere({ mood = 'day', target }) {
  const m = MOODS[mood], sun = useRef(), { scene } = useThree()
  const q = useProfile(s => s.settings.quality)
  useEffect(() => { scene.fog = new THREE.Fog(m.fog[0], m.fog[1], m.fog[2]); scene.background = new THREE.Color(m.night ? '#06060c' : m.fog[0]); return () => { scene.fog = null } }, [mood])
  useFrame(() => {
    if (!sun.current) return
    const t = target?.current || { x: 0, z: 0 }
    sun.current.position.set(t.x + m.sun[0], m.sun[1], t.z + m.sun[2]); sun.current.target.position.set(t.x, 0, t.z); sun.current.target.updateMatrixWorld()
  })
  const sm = q === 'high' ? 4096 : 2048
  return (<>
    {!m.night && <Sky distance={4500} sunPosition={m.sun} {...m.sky} />}
    {m.night && <Stars radius={300} depth={60} count={2500} factor={4} fade speed={0.3} />}
    <hemisphereLight args={m.hemi} />
    <directionalLight ref={sun} color={m.sunColor} intensity={m.sunI} castShadow
      shadow-mapSize={[sm, sm]} shadow-bias={-0.0004} shadow-normalBias={0.03}
      shadow-camera-left={-45} shadow-camera-right={45} shadow-camera-top={45} shadow-camera-bottom={-45} shadow-camera-near={1} shadow-camera-far={300} />
    <Environment resolution={256} frames={1} environmentIntensity={m.env}>
      <color attach="background" args={[m.night ? '#05050a' : '#8fb3d9']} />
      <Lightformer intensity={m.night ? 1.2 : 3} position={[0, 6, -9]} scale={[14, 1.4, 1]} color={m.night ? '#ff4fd8' : '#ffffff'} />
      <Lightformer intensity={m.night ? 1.2 : 2} position={[-8, 3, 4]} rotation-y={Math.PI / 2} scale={[12, 1, 1]} color={m.night ? '#35e0ff' : '#fff6e8'} />
      <Lightformer intensity={m.night ? .8 : 2} position={[8, 3, 4]} rotation-y={-Math.PI / 2} scale={[12, 1, 1]} color={m.night ? '#7a5cff' : '#e8f1ff'} />
      <Lightformer intensity={m.night ? .5 : 4} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} color={m.night ? '#1a2040' : '#dfeeff'} />
      <Lightformer form="ring" intensity={m.night ? 2 : 1} position={[0, 2, 10]} scale={4} color={m.night ? '#ffb040' : '#ffffff'} />
      <mesh position={[0, -2, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[60, 60]} /><meshBasicMaterial color={m.night ? '#08080c' : '#4a4a48'} /></mesh>
    </Environment>
  </>)
}

export function Effects({ bloom = .6, night = false }) {
  const q = useProfile(s => s.settings.quality)
  return (
    <EffectComposer multisampling={q === 'high' ? 4 : 0} disableNormalPass>
      <Bloom mipmapBlur intensity={night ? bloom * 1.6 : bloom} luminanceThreshold={1} luminanceSmoothing={0.2} radius={0.7} />
      <HueSaturation saturation={night ? .12 : .1} />
      <BrightnessContrast contrast={.06} />
      <Vignette eskil={false} offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

// Camera rig: follows a vehicle-like ref {x,y,z,h,speed}. modes: angled | chase | top | orbit
export function CameraRig({ v, mode = 'chase', speedFov = true, baseFov = 55, intro }) {
  const { camera, size } = useThree()
  const st = useRef({ h: 0, pos: new THREE.Vector3(0, 30, 30), look: new THREE.Vector3(), t: 0, init: false })
  useFrame((_, dt) => {
    const car = v.current; if (!car) return
    const s = st.current; dt = Math.min(dt, 1 / 20); s.t += dt
    if (!s.init) { s.h = car.h; s.init = true; s.pos.set(car.x - Math.sin(car.h) * 30, 40, car.z - Math.cos(car.h) * 30 + 20); s.look.set(car.x, car.y || 0, car.z) }
    s.h += Math.atan2(Math.sin(car.h - s.h), Math.cos(car.h - s.h)) * Math.min(1, dt * (mode === 'chase' ? 3.5 : 2))
    const fx = Math.sin(s.h), fz = Math.cos(s.h), y = car.y || 0, sp = Math.hypot(car.vx || 0, car.vz || 0)
    const tp = new THREE.Vector3(), tl = new THREE.Vector3()
    if (mode === 'chase') { const back = 6.8 + sp * .03; tp.set(car.x - fx * back, y + 2.6 + sp * .012, car.z - fz * back); tl.set(car.x + fx * 4, y + 1.1, car.z + fz * 4) }
    else if (mode === 'angled') { const la = (car.vf || 0) * .3; tp.set(car.x + Math.sin(car.h) * la, y + 14, car.z + 10 + Math.cos(car.h) * la); tl.set(car.x + Math.sin(car.h) * la, y, car.z + Math.cos(car.h) * la) }
    else if (mode === 'top') { tp.set(car.x, y + 24, car.z + .01); tl.set(car.x, y, car.z) }
    else { const a = s.t * .25; tp.set(car.x + Math.sin(a) * 11, y + 6, car.z + Math.cos(a) * 11); tl.set(car.x, y + .8, car.z) }
    if (intro && intro.current > 0) { const it = intro.current; tp.lerp(new THREE.Vector3(car.x + 18, y + 22, car.z - 18), Math.min(1, it)) }
    const k = 1 - Math.exp(-dt * (mode === 'chase' ? 9 : 5)), k2 = 1 - Math.exp(-dt * 12)
    s.pos.lerp(tp, k); s.look.lerp(tl, k2)
    camera.position.copy(s.pos)
    if (car.shake > 0) { camera.position.x += (Math.random() - .5) * car.shake; camera.position.y += (Math.random() - .5) * car.shake; car.shake = Math.max(0, car.shake - dt * 1.4) }
    camera.lookAt(s.look)
    const portrait = size.height > size.width
    const fov = (portrait ? baseFov + 14 : baseFov) + (speedFov && mode === 'chase' ? Math.min(22, sp * .28) + (car.boosting ? 8 : 0) : 0)
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix()
  })
  return null
}

// Merged static boxes for walls etc.
export function useBoxes(list, make) { return useMemo(() => list.map(make), [list]) }
