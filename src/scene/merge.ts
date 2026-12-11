import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Fusion du décor : la pièce compte ~600 objets. Dessiner chacun séparément coûte un appel de dessin
// par objet (et autant par passe d'ombre). On regroupe ici tout ce qui partage le même matériau
// et les mêmes réglages d'ombre, sans rien changer à ce qui bouge, s'allume ou se clique.
//
// Deux zones :
//  - le décor inerte : fusionné par conteneur (la racine, chaque mur qui se baisse), à travers ses groupes ;
//  - les objets vivants (tout ce que `pinned` désigne, et tout ce qui porte des `userData`) : on n'y fusionne
//    que des pièces sœurs, à l'intérieur de leur propre groupe. Un groupe animé bouge donc toujours d'un bloc,
//    et le clic retrouve toujours son objet (on remonte les parents jusqu'au `userData.kind`).
//
// Les matériaux « simples » (standard, opaques, sans texture ni émission : ceux qu'on n'anime jamais) qui ne
// diffèrent que par leur couleur sont fusionnés ensemble : la couleur passe dans les sommets (vertex colors),
// le rendu est identique.
//
// On ne touche jamais aux objets épinglés eux-mêmes ni aux maillages spéciaux (instanciés, multi-matériaux,
// morphs, miroirs, invisibles, avec enfants).

export interface MergeStats {
  before: number
  after: number
}

const MERGED = 'décor fusionné'

const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'lightMap', 'bumpMap', 'displacementMap', 'envMap'] as const

/** Matériau standard, opaque, sans texture ni émission : seule sa couleur compte, on peut la mettre dans les sommets. */
function isPlain(m: THREE.Material): m is THREE.MeshStandardMaterial {
  if (m.type !== 'MeshStandardMaterial') return false
  const s = m as THREE.MeshStandardMaterial
  if (MAPS.some((k) => s[k])) return false
  if (s.emissive.r + s.emissive.g + s.emissive.b > 0 || s.transparent || s.opacity < 1 || s.alphaTest > 0) return false
  return !s.vertexColors && Object.keys(s.userData).length === 0
}

function plainKey(m: THREE.MeshStandardMaterial) {
  return ['plain', m.roughness, m.metalness, m.side, m.flatShading, m.wireframe, m.depthWrite, m.depthTest, m.polygonOffset, m.envMapIntensity, m.toneMapped, m.fog].join(':')
}

const plainMats = new Map<string, THREE.MeshStandardMaterial>()
function sharedPlain(m: THREE.MeshStandardMaterial) {
  const key = plainKey(m)
  let out = plainMats.get(key)
  if (!out) {
    out = m.clone()
    out.color.set(1, 1, 1)
    out.vertexColors = true
    out.name = 'couleurs par sommet'
    plainMats.set(key, out)
  }
  return out
}

export function mergeStatic(containers: THREE.Object3D[], pinned: Set<THREE.Object3D>): MergeStats {
  const root = containers[0]
  root.updateMatrixWorld(true)
  const isContainer = new Set(containers)

  const pin = new Set(pinned)
  root.traverse((o) => {
    if (!isContainer.has(o) && Object.keys(o.userData).length > 0) pin.add(o)
  })
  // zone vivante : les objets épinglés et tous leurs descendants
  const alive = new Set<THREE.Object3D>()
  for (const o of pin) o.traverse((c) => alive.add(c))

  const count = () => {
    let n = 0
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) n++
    })
    return n
  }
  const before = count()

  // conteneur où fusionner un maillage, ou null s'il ne faut pas y toucher
  const containerOf = (m: THREE.Mesh): THREE.Object3D | null => {
    const parent = m.parent
    if (!parent || (parent as THREE.Mesh).isMesh) return null
    if (alive.has(m)) return parent // zone vivante : on reste dans le groupe
    let p: THREE.Object3D | null = parent
    while (p) {
      if (isContainer.has(p)) return p
      if (!p.visible) return null
      p = p.parent
    }
    return null
  }

  const buckets = new Map<string, { container: THREE.Object3D; meshes: THREE.Mesh[]; plain: boolean }>()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || pin.has(m) || isContainer.has(m) || m.name === MERGED) return
    if ((m as unknown as THREE.InstancedMesh).isInstancedMesh || (m as unknown as THREE.SkinnedMesh).isSkinnedMesh) return
    if (Array.isArray(m.material) || !m.visible || m.children.length > 0) return
    const g = m.geometry
    if (Object.keys(g.morphAttributes).length > 0) return
    if (m.matrixWorld.determinant() < 0) return // un miroir inverserait les faces
    const container = containerOf(m)
    if (!container) return
    const attrs = Object.entries(g.attributes)
      .map(([k, a]) => `${k}${a.itemSize}`)
      .sort()
      .join(',')
    const plain = isPlain(m.material) && !g.attributes.color
    const matKey = plain ? plainKey(m.material as THREE.MeshStandardMaterial) : m.material.uuid
    const key = [container.uuid, matKey, m.castShadow, m.receiveShadow, m.renderOrder, m.layers.mask, m.frustumCulled, attrs].join('|')
    let b = buckets.get(key)
    if (!b) buckets.set(key, (b = { container, meshes: [], plain }))
    b.meshes.push(m)
  })

  const inv = new THREE.Matrix4()
  const rel = new THREE.Matrix4()
  for (const { container, meshes, plain } of buckets.values()) {
    if (meshes.length < 2) continue
    inv.copy(container.matrixWorld).invert()
    const mixed = new Set(meshes.map((m) => m.geometry.index !== null)).size > 1
    const geos = meshes.map((m) => {
      rel.multiplyMatrices(inv, m.matrixWorld)
      let g = m.geometry.clone()
      if (mixed && g.index) {
        const flat = g.toNonIndexed()
        g.dispose()
        g = flat
      }
      g.clearGroups()
      g.applyMatrix4(rel)
      if (plain) {
        const c = (m.material as THREE.MeshStandardMaterial).color // déjà en linéaire, comme les vertex colors
        const n = g.attributes.position.count
        const col = new Float32Array(n * 3)
        for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      }
      return g
    })
    const merged = mergeGeometries(geos, false)
    geos.forEach((g) => g.dispose())
    if (!merged) continue // attributs incompatibles : on laisse tel quel
    merged.computeBoundingSphere()
    const first = meshes[0]
    const out = new THREE.Mesh(merged, plain ? sharedPlain(first.material as THREE.MeshStandardMaterial) : first.material)
    out.name = MERGED
    out.castShadow = first.castShadow
    out.receiveShadow = first.receiveShadow
    out.renderOrder = first.renderOrder
    out.layers.mask = first.layers.mask
    out.frustumCulled = first.frustumCulled
    for (const m of meshes) {
      m.removeFromParent()
      m.geometry.dispose()
    }
    container.add(out)
    out.updateMatrixWorld(true)
  }

  // les groupes du décor vidés par la fusion ne servent plus à rien
  const empty: THREE.Object3D[] = []
  root.traverse((o) => {
    if (o.type === 'Group' && o.children.length === 0 && !alive.has(o) && !isContainer.has(o)) empty.push(o)
  })
  for (const o of empty) o.removeFromParent()

  return { before, after: count() }
}

/** Tous les objets 3D référencés dans une structure (objets, tableaux, Map), sans descendre dans leurs enfants. */
export function collectObjects(value: unknown, out = new Set<THREE.Object3D>(), seen = new Set<unknown>()): Set<THREE.Object3D> {
  if (!value || typeof value !== 'object' || seen.has(value)) return out
  seen.add(value)
  if (value instanceof THREE.Object3D) {
    out.add(value)
    return out
  }
  if (value instanceof THREE.Material || value instanceof THREE.Texture || value instanceof THREE.BufferGeometry) return out
  const items = value instanceof Map ? [...value.values()] : Array.isArray(value) ? value : Object.values(value)
  for (const v of items) collectObjects(v, out, seen)
  return out
}
