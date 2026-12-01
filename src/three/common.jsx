import { useRef, useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Stars } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, ToneMapping, BrightnessContrast, HueSaturation } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { useProfile } from '../store'

// Lighting presets: day, dusk, night (neon)
export const MOODS = {
  day: { top: '#2a6fd0', hor: '#cfe2f2', bot: '#4a4c50', sunC: '#fff2d8', sun: [60, 70, 40], sunColor: '#fff1dc', sunI: 3.2, hemi: ['#cfe3ff', '#5a5246', .35], fog: ['#b9d3ea', 140, 420], env: 1, sky: { turbidity: 6, rayleigh: 1.2, mie: .004 } },
  dusk: { top: '#24306a', hor: '#f08a5d', bot: '#2a2224', sunC: '#ffb070', sun: [-80, 12, 50], sunColor: '#ff9a5c', sunI: 1.5, hemi: ['#6a77b8', '#2a1f1a', .35], fog: ['#d58a6a', 90, 380], env: .7, sky: { turbidity: 9, rayleigh: 3, mie: .01 } },
  night: { top: '#05060d', hor: '#1b1530', bot: '#05050a', sunC: '#000000', sun: [40, 60, -30], sunColor: '#8fa6ff', sunI: .35, hemi: ['#3a4a8a', '#0b0b12', .22], fog: ['#0b0b16', 60, 300], env: .45, night: true }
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
    {!flag('nosky') && <SkyDome m={m} />}
    {m.night && <Stars radius={300} depth={60} count={2500} factor={4} fade speed={0.3} />}
    <hemisphereLight args={m.hemi} />
    <directionalLight ref={sun} color={m.sunColor} intensity={m.sunI} castShadow
      shadow-mapSize={[sm, sm]} shadow-bias={-0.0004} shadow-normalBias={0.03}
      shadow-camera-left={-45} shadow-camera-right={45} shadow-camera-top={45} shadow-camera-bottom={-45} shadow-camera-near={1} shadow-camera-far={300} />
    <Environment resolution={256} frames={1} environmentIntensity={m.env}>
      <color attach="background" args={[m.night ? '#05050a' : '#5f7d9e']} />
      <Lightformer intensity={m.night ? 1.2 : 1.3} position={[0, 6, -9]} scale={[14, 1.4, 1]} color={m.night ? '#ff4fd8' : '#ffffff'} />
      <Lightformer intensity={m.night ? 1.2 : .9} position={[-8, 3, 4]} rotation-y={Math.PI / 2} scale={[12, 1, 1]} color={m.night ? '#35e0ff' : '#fff6e8'} />
      <Lightformer intensity={m.night ? .8 : .9} position={[8, 3, 4]} rotation-y={-Math.PI / 2} scale={[12, 1, 1]} color={m.night ? '#7a5cff' : '#e8f1ff'} />
      <Lightformer intensity={m.night ? .5 : 1.5} position={[0, 10, 0]} rotation-x={Math.PI / 2} scale={[20, 20, 1]} color={m.night ? '#1a2040' : '#dfeeff'} />
      <Lightformer form="ring" intensity={m.night ? 2 : .6} position={[0, 2, 10]} scale={4} color={m.night ? '#ffb040' : '#ffffff'} />
      <mesh position={[0, -2, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[60, 60]} /><meshBasicMaterial color={m.night ? '#08080c' : '#4a4a48'} /></mesh>
    </Environment>
  </>)
}

// Gradient sky with sun glow and drifting fbm clouds; follows the camera, never fogged
const skyVert = 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const skyFrag = `uniform vec3 top,hor,bot,sunC,sunD;uniform float time,clouds;varying vec3 vD;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,v=0.;for(int i=0;i<5;i++){v+=a*vn(p);p*=2.03;a*=.5;}return v;}
void main(){float h=vD.y;vec3 c=h>0.?mix(hor,top,pow(h,.5)):mix(hor,bot,pow(-h,.35));float s=max(dot(vD,normalize(sunD)),0.);
c+=sunC*(pow(s,900.)*8.+pow(s,10.)*.3);
if(h>0.&&clouds>0.){vec2 uv=vD.xz/(h+.12)*1.3+vec2(time*.004,time*.002);float n=fbm(uv);float cl=smoothstep(.52,.8,n)*smoothstep(0.,.25,h);vec3 cc=mix(hor*1.05,vec3(1.)*(.8+sunC*.25),smoothstep(.5,.9,n))+sunC*pow(s,4.)*.35;c=mix(c,cc,cl*.85*clouds);}
gl_FragColor=vec4(min(c,vec3(8.)),1.);}`
function SkyDome({ m }) {
  const mesh = useRef()
  const uni = useMemo(() => ({ top: { value: new THREE.Color(m.top) }, hor: { value: new THREE.Color(m.hor) }, bot: { value: new THREE.Color(m.bot) }, sunC: { value: new THREE.Color(m.sunC) }, sunD: { value: new THREE.Vector3(...m.sun).normalize() }, time: { value: 0 }, clouds: { value: m.night ? 0 : 1 } }), [m])
  useFrame((st, dt) => { uni.time.value += dt; if (mesh.current) mesh.current.position.copy(st.camera.position) })
  return <mesh ref={mesh} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[1400, 32, 16]} /><shaderMaterial uniforms={uni} vertexShader={skyVert} fragmentShader={skyFrag} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>
}

const flag = k => typeof location !== 'undefined' && location.search.includes(k)
export function Effects({ bloom = .6, night = false }) {
  const q = useProfile(s => s.settings.quality)
  if (typeof location !== 'undefined' && location.search.includes('nofx')) return null
  return (
    <EffectComposer multisampling={q === 'high' ? 4 : 0} disableNormalPass>
      {!flag('nobloom') ? <Bloom mipmapBlur intensity={night ? bloom * 1.6 : bloom} luminanceThreshold={1} luminanceSmoothing={0.2} radius={0.7} /> : <></>}
      {!flag('nohue') ? <HueSaturation saturation={night ? .12 : .1} /> : <></>}
      {!flag('nobc') ? <BrightnessContrast contrast={.06} /> : <></>}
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
    const car = v.current; if (!car) return; window.__cam = camera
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
