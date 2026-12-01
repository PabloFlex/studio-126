import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// ---------- Matériaux (mis en cache par couleur) ----------
const matCache = new Map<string, THREE.MeshStandardMaterial>()

export interface MatOpts {
  rough?: number
  metal?: number
  emissive?: string
  emissiveIntensity?: number
  map?: THREE.Texture
  transparent?: boolean
  opacity?: number
}

export function mat(color: string, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify({ ...o, map: o.map?.uuid })
  let m = matCache.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.75,
      metalness: o.metal ?? 0,
      emissive: o.emissive ?? '#000000',
      emissiveIntensity: o.emissiveIntensity ?? 1,
      map: o.map ?? null,
      transparent: o.transparent ?? false,
      opacity: o.opacity ?? 1,
    })
    matCache.set(key, m)
  }
  return m
}

/** Matériau unique (non partagé), pour ce qu'on anime (émissifs, couleurs). */
export function ownMat(color: string, o: MatOpts = {}) {
  return mat(color, o).clone()
}

// ---------- Géométries ----------
export function box(w: number, h: number, d: number, material: THREE.Material, r = 0.04) {
  const radius = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)
  const geo = radius > 0.005 ? new RoundedBoxGeometry(w, h, d, 3, radius) : new THREE.BoxGeometry(w, h, d)
  const m = new THREE.Mesh(geo, material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function cyl(rt: number, rb: number, h: number, material: THREE.Material, seg = 32) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

export function plane(w: number, h: number, material: THREE.Material) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
  m.receiveShadow = true
  return m
}

/** Place un objet et renvoie l'objet (pour chaîner dans les constructions). */
export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T {
  o.position.set(x, y, z)
  o.rotation.y = ry
  return o
}

/** Ombre de contact douce, posée au sol sous un objet. */
let blobTex: THREE.Texture | null = null
export function blob(w: number, d: number, opacity = 0.45) {
  if (!blobTex) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    grd.addColorStop(0, 'rgba(10,4,18,1)')
    grd.addColorStop(1, 'rgba(10,4,18,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
    blobTex = new THREE.CanvasTexture(c)
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.005
  m.renderOrder = 1
  return m
}

// ---------- Tweens ----------
export const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  // cubic-bezier(.2,.8,.2,1) approché
  studio: (t: number) => 1 - Math.pow(1 - t, 4),
  back: (t: number) => {
    const c1 = 1.70158
    const c3 = c1 + 1
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2)
  },
}

interface Tween {
  t0: number
  dur: number
  fn: (k: number) => void
  ease: (t: number) => number
  resolve: () => void
}
const tweens = new Set<Tween>()

export function tween(dur: number, fn: (k: number) => void, e = ease.studio): Promise<void> {
  return new Promise((resolve) => {
    tweens.add({ t0: performance.now(), dur: dur * 1000, fn, ease: e, resolve })
  })
}

export function updateTweens(now: number) {
  for (const tw of tweens) {
    const t = Math.min(1, (now - tw.t0) / tw.dur)
    tw.fn(tw.ease(t))
    if (t >= 1) {
      tweens.delete(tw)
      tw.resolve()
    }
  }
}

export const wait = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000))
export const lerp = THREE.MathUtils.lerp
