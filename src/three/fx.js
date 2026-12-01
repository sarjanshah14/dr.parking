// GPU point-sprite particle systems: tyre smoke, exhaust, nitro flames, sparks, confetti.
import * as THREE from 'three'

export class Particles {
  constructor(scene, n, { additive = false, soft = true } = {}) {
    const geo = new THREE.BufferGeometry()
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n)
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3))
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1))
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 }, uSoft: { value: soft ? 1 : 0 } }, vertexColors: true, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute float size;attribute float alpha;varying vec3 vC;varying float vA;uniform float uScale;void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/max(-mv.z,.1);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uSoft;varying vec3 vC;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float a=uSoft>.5?smoothstep(.5,.02,length(c)):step(abs(c.x),.5)*step(abs(c.y),.28);if(a*vA<.01)discard;gl_FragColor=vec4(vC,a*vA);}'
    })
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts)
    this.n = n; this.geo = geo; this.i = 0
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.vel = new Float32Array(n * 3); this.grow = new Float32Array(n)
    this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.a0 = new Float32Array(n); this.floor = 0
  }
  spawn(x, y, z, vx, vy, vz, life, sz, grow, r, g, b, a, grav = 0, drag = 0) {
    const i = this.i; this.i = (i + 1) % this.n
    this.pos.set([x, y, z], i * 3); this.vel.set([vx, vy, vz], i * 3); this.col.set([r, g, b], i * 3)
    this.size[i] = sz; this.grow[i] = grow; this.life[i] = this.max[i] = life; this.a0[i] = a; this.alpha[i] = a; this.grav[i] = grav; this.drag[i] = drag
  }
  update(dt, camera, height) {
    if (camera) this.mat.uniforms.uScale.value = height / (2 * Math.tan(camera.fov * Math.PI / 360))
    const { pos, vel, life, max, size, alpha } = this
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) { alpha[i] = 0; continue }
      life[i] -= dt; const f = Math.max(0, life[i] / max[i]), d = Math.exp(-this.drag[i] * dt)
      vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d - this.grav[i] * dt
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt
      if (pos[i * 3 + 1] < .03) { pos[i * 3 + 1] = .03; vel[i * 3 + 1] *= -.3; vel[i * 3] *= .6; vel[i * 3 + 2] *= .6 }
      size[i] += this.grow[i] * dt; alpha[i] = this.a0[i] * Math.min(1, f * 1.6)
    }
    const a = this.geo.attributes; a.position.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = a.color.needsUpdate = true
  }
  dispose(scene) { scene.remove(this.pts); this.geo.dispose(); this.mat.dispose() }
}

export function makeFX(scene) {
  const fx = {
    smoke: new Particles(scene, 400),
    spark: new Particles(scene, 260, { additive: true }),
    flame: new Particles(scene, 220, { additive: true }),
    conf: new Particles(scene, 240, { soft: false })
  }
  const SKN = 900, skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(.24, .5), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), SKN)
  skid.instanceMatrix.setUsage(THREE.DynamicDrawUsage); skid.frustumCulled = false
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1)
  for (let i = 0; i < SKN; i++) skid.setMatrixAt(i, zero); scene.add(skid); let si = 0
  fx.skid = (x, y, z, h) => { q.setFromEuler(e.set(-Math.PI / 2, 0, -h, 'YXZ')); e.set(-Math.PI / 2, 0, 0); q.setFromEuler(new THREE.Euler(0, h, 0)).multiply(new THREE.Quaternion().setFromEuler(e)); m.compose(p.set(x, y + .02, z), q, one); skid.setMatrixAt(si, m); si = (si + 1) % SKN; skid.instanceMatrix.needsUpdate = true }
  fx.update = (dt, cam, h) => { for (const k of ['smoke', 'spark', 'flame', 'conf']) fx[k].update(dt, cam, h) }
  fx.dispose = () => { for (const k of ['smoke', 'spark', 'flame', 'conf']) fx[k].dispose(scene); scene.remove(skid); skid.geometry.dispose() }
  fx.crash = (x, y, z, power = 1, glass = true) => {
    const n = Math.round(30 + 50 * power)
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 7 * power; fx.spark.spawn(x, y + Math.random() * .5, z, Math.cos(a) * s, 2 + Math.random() * 5, Math.sin(a) * s, .35 + Math.random() * .6, .12 + Math.random() * .1, -.1, 3, 1.6 + Math.random(), .5, 1, 13, .6) }
    if (glass) for (let i = 0; i < 25 * power; i++) { const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 4; fx.spark.spawn(x, y + .3, z, Math.cos(a) * s, 1 + Math.random() * 3, Math.sin(a) * s, .8 + Math.random() * .8, .07, 0, .8, .95, 1.1, .9, 11, 1) }
    for (let i = 0; i < 20 * power + 6; i++) fx.smoke.spawn(x + (Math.random() - .5), .4, z + (Math.random() - .5), (Math.random() - .5) * 2, .6 + Math.random(), (Math.random() - .5) * 2, 1.4 + Math.random(), .8, 1.8, .5, .48, .45, .45, 0, 1.5)
  }
  fx.confetti = (x, z) => {
    const pal = [[1, .81, .2], [.24, .86, .52], [.2, .55, 1], [1, .35, .3], [1, 1, 1], [.85, .4, 1]]
    for (let i = 0; i < 200; i++) { const a = Math.random() * Math.PI * 2, r = Math.random() * 2.2, c = pal[i % pal.length]; fx.conf.spawn(x + Math.cos(a) * .6, .6, z + Math.sin(a) * .6, Math.cos(a) * r, 7 + Math.random() * 6, Math.sin(a) * r, 2.4 + Math.random() * 1.4, .2, 0, c[0], c[1], c[2], 1, 8.5, 1.1) }
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2; fx.spark.spawn(x, .3, z, Math.cos(a) * 6, .5, Math.sin(a) * 6, .7, .25, .6, 2, 1.6, .5, .9, 0, 2.2) }
  }
  return fx
}

// world point from car-local (lx = left, lz = forward)
export const carToWorld = (v, lx, ly, lz) => { const c = Math.cos(v.h), s = Math.sin(v.h); return [v.x + c * lx + s * lz, (v.y || 0) + ly, v.z - s * lx + c * lz] }

// Emits per-frame car effects: tyre smoke, skid marks, exhaust and nitro flames
export function carEffects(fx, v, dt, { skid = 0, gas = 0, boost = false, exhaust, smokeColor = [.86, .86, .88] }) {
  if (skid > .15) for (const sx of [-1, 1]) { const [x, y, z] = carToWorld(v, sx * .8, 0, -1.4); fx.skid(x, y, z, v.h) }
  if (skid > .2) for (const sx of [-1, 1]) {
    const [x, y, z] = carToWorld(v, sx * .8, 0, -1.4)
    fx.smoke.spawn(x + (Math.random() - .5) * .3, y + .25, z + (Math.random() - .5) * .3, (Math.random() - .5) * .8 - v.vx * .1, .4 + Math.random() * .6, (Math.random() - .5) * .8 - v.vz * .1, 1.3 + Math.random() * .9, .7, 2.2, smokeColor[0], smokeColor[1], smokeColor[2], .28 * skid + .08, 0, 1.2)
  }
  v._exT = (v._exT || 0) - dt
  if (v._exT <= 0 && exhaust) {
    v._exT = boost ? .012 : gas > .3 ? .05 : .2
    for (const e of exhaust) {
      const [x, y, z] = carToWorld(v, e[0], e[1], e[2]), s = Math.sin(v.h), c = Math.cos(v.h)
      if (boost) {
        for (let k = 0; k < 2; k++) fx.flame.spawn(x, y, z, -s * (6 + Math.random() * 4) + v.vx * .8, Math.random() * .4, -c * (6 + Math.random() * 4) + v.vz * .8, .14 + Math.random() * .08, .32, -1.2, .5 + Math.random() * .4, .8, 4, 1, 0, 3)
        fx.flame.spawn(x, y, z, -s * 3 + v.vx * .9, 0, -c * 3 + v.vz * .9, .08, .22, -1.5, 4, 2.2, .6, 1, 0, 3)
      } else fx.smoke.spawn(x, y, z, -s * .4 + (Math.random() - .5) * .3, .25, -c * .4 + (Math.random() - .5) * .3, .8, .2, 1, .42, .42, .44, gas > .3 ? .2 : .08, -.3, 1.5)
    }
  }
}
