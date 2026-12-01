import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { OrbitControls, MeshReflectorMaterial, Environment, Lightformer, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { carById } from '../data/cars'
import { useProfile, customFor } from '../store'
import { buildCar } from '../three/carGeometry'
import { Effects } from '../three/common'
import { audioFrame } from '../game/audio'

// Showroom: turntable, reflective floor, studio light strips. Used behind every menu.
export default function GarageScene({ carId, preview, orbit = true }) {
  const sel = useProfile(s => s.selected), custom = useProfile(s => s.custom)
  const id = carId || sel, def = carById(id), c = preview || customFor({ custom }, id)
  const car = useMemo(() => buildCar({ body: def.body, paint: c.paint, finish: c.finish, rim: c.rim, rimColor: c.rimColor, mode: 'show', shadow: false }), [id, c.paint, c.finish, c.rim, c.rimColor])
  const turn = useRef(), { camera } = useThree(), t0 = useRef(0)
  useEffect(() => { camera.fov = 42; camera.position.set(6.5, 2.6, 7.5); camera.lookAt(0, .7, 0); camera.updateProjectionMatrix() }, [orbit])
  useFrame((st, dt) => {
    if (turn.current) turn.current.rotation.y += dt * (orbit ? .1 : .18)
    if (!orbit) { t0.current += dt; const a = .75 + Math.sin(t0.current * .1) * .3, wide = st.size.width > st.size.height; camera.position.set(Math.sin(a) * 8.5, 2.3, Math.cos(a) * 8.5); camera.lookAt(wide ? -1.6 : 0, .8, 0); if (camera.fov !== (wide ? 38 : 55)) { camera.fov = wide ? 38 : 55; camera.updateProjectionMatrix() } }
    car.userData.spins.forEach(s => s.rotation.x += dt * .0)
    audioFrame(dt, { live: false, garage: false })
  })
  return (<>
    <color attach="background" args={['#07070b']} />
    <fog attach="fog" args={['#07070b', 14, 34]} />
    <ambientLight intensity={.15} />
    <spotLight position={[0, 9, 0]} angle={.55} penumbra={.8} intensity={420} castShadow shadow-mapSize={[2048, 2048]} color="#fff4e6" />
    <spotLight position={[-7, 4, 5]} angle={.5} penumbra={1} intensity={160} color="#35e0ff" />
    <spotLight position={[7, 4, -5]} angle={.5} penumbra={1} intensity={160} color="#ff2bd6" />
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#050508']} />
      <Lightformer intensity={2.2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
      <Lightformer intensity={2.5} position={[-6, 2, 0]} rotation-y={Math.PI / 2} scale={[10, 1.2, 1]} color="#bfefff" />
      <Lightformer intensity={2.5} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[10, 1.2, 1]} color="#ffd6f6" />
      <Lightformer form="ring" intensity={3} position={[0, 2, -8]} scale={5} color="#ffcf33" />
    </Environment>
    <group ref={turn}><primitive object={car} /></group>
    <ContactShadows position={[0, .01, 0]} opacity={.85} scale={10} blur={2.4} far={3} />
    <mesh rotation-x={-Math.PI / 2} position-y={0}>
      <circleGeometry args={[18, 64]} />
      <MeshReflectorMaterial blur={[400, 100]} resolution={512} mixBlur={1} mixStrength={2.4} roughness={.85} depthScale={1} minDepthThreshold={.4} maxDepthThreshold={1.4} color="#101014" metalness={.6} mirror={0} />
    </mesh>
    <mesh rotation-x={-Math.PI / 2} position-y={.006}>
      <ringGeometry args={[3.6, 3.7, 96]} />
      <meshBasicMaterial color={new THREE.Color('#ffcf33').multiplyScalar(3)} toneMapped={false} />
    </mesh>
    {orbit && <OrbitControls enablePan={false} minDistance={5} maxDistance={12} minPolarAngle={.35} maxPolarAngle={1.45} target={[0, .7, 0]} />}
    <Effects bloom={.7} night />
  </>)
}
