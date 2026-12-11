import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { collectObjects, mergeStatic } from '../../src/scene/merge'

const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, ...o })
const cube = (m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m)
  mesh.position.set(x, y, z)
  return mesh
}
const meshes = (root: THREE.Object3D) => {
  const out: THREE.Mesh[] = []
  root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh))
  return out
}
const worldBox = (o: THREE.Object3D) => {
  o.updateMatrixWorld(true)
  return new THREE.Box3().setFromObject(o)
}

describe('la fusion du décor', () => {
  it('fusionne le décor inerte qui partage un matériau, sans le déplacer', () => {
    const root = new THREE.Group()
    const wood = mat('#c8a982', { map: new THREE.Texture() })
    const shelf = new THREE.Group()
    shelf.position.set(2, 0, 1)
    shelf.rotation.y = 0.7
    shelf.add(cube(wood, 0, 1, 0), cube(wood, 0, 2, 0))
    root.add(shelf, cube(wood, -3, 0, 0))
    const before = worldBox(root)
    const stats = mergeStatic([root], new Set())
    expect(stats).toEqual({ before: 3, after: 1 })
    const after = worldBox(root)
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-6)
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-6)
    expect(shelf.parent).toBeNull() // groupe vidé, retiré
  })

  it('met les couleurs des matériaux simples dans les sommets, sans changer la teinte', () => {
    const root = new THREE.Group()
    const red = mat('#ff0000', { roughness: 0.5 })
    const blue = mat('#0000ff', { roughness: 0.5 })
    root.add(cube(red), cube(blue, 2))
    mergeStatic([root], new Set())
    const [m] = meshes(root)
    expect(meshes(root)).toHaveLength(1)
    const material = m.material as THREE.MeshStandardMaterial
    expect(material.vertexColors).toBe(true)
    expect(material.roughness).toBe(0.5)
    const col = m.geometry.getAttribute('color')
    expect([col.getX(0), col.getY(0), col.getZ(0)]).toEqual([red.color.r, red.color.g, red.color.b])
    const last = col.count - 1
    expect([col.getX(last), col.getY(last), col.getZ(last)]).toEqual([blue.color.r, blue.color.g, blue.color.b])
  })

  it('ne fusionne pas des réglages différents (rugosité, émission, ombres)', () => {
    const root = new THREE.Group()
    const shadowless = cube(mat('#fff'), 4)
    shadowless.castShadow = false
    const caster = cube(mat('#fff'), 6)
    caster.castShadow = true
    root.add(cube(mat('#fff', { roughness: 0.2 })), cube(mat('#fff', { roughness: 0.9 }), 2), shadowless, caster)
    root.add(cube(mat('#f0f', { emissive: '#f0f' }), 8), cube(mat('#f0f', { emissive: '#f0f' }), 10))
    mergeStatic([root], new Set())
    expect(meshes(root)).toHaveLength(6)
  })

  it('ne touche jamais aux objets épinglés ni à ce qui porte des userData', () => {
    const root = new THREE.Group()
    const m = mat('#888')
    const pinned = cube(m)
    const clickable = cube(m, 2)
    clickable.userData = { kind: 'gameboy' }
    root.add(pinned, clickable, cube(m, 4))
    mergeStatic([root], new Set([pinned]))
    expect(pinned.parent).toBe(root)
    expect(clickable.parent).toBe(root)
    expect(meshes(root)).toHaveLength(3)
  })

  it('dans un objet vivant, fusionne seulement à l’intérieur de son groupe : il bouge toujours d’un bloc', () => {
    const root = new THREE.Group()
    const m = mat('#888')
    const guitar = new THREE.Group()
    guitar.userData = { kind: 'guitar' }
    const tilt = new THREE.Group() // main.ts fait trembler ce groupe
    tilt.add(cube(m, 0, 1, 0), cube(m, 0, 2, 0))
    guitar.add(tilt, cube(m, 1, 0, 0))
    root.add(guitar, cube(m, 5, 0, 0))
    mergeStatic([root], new Set())
    expect(tilt.parent).toBe(guitar)
    expect(meshes(tilt)).toHaveLength(1)
    expect(tilt.children).toHaveLength(1)
    // le clic remonte toujours jusqu'au kind
    let o: THREE.Object3D | null = tilt.children[0]
    while (o && !o.userData.kind) o = o.parent
    expect(o).toBe(guitar)
  })

  it('le décor d’un mur reste dans son mur (il suit quand le mur se baisse)', () => {
    const root = new THREE.Group()
    const wall = new THREE.Group()
    wall.position.set(0, 0, -4)
    root.add(wall)
    const m = mat('#888', { map: new THREE.Texture() })
    const slab = cube(m)
    wall.add(slab, cube(m, 1, 2, 0), cube(m, -1, 2, 0))
    root.add(cube(m, 0, 0, 3))
    mergeStatic([root, wall], new Set([slab]))
    expect(wall.children[0]).toBe(slab) // le muret garde son rang (stage.ts compte les enfants)
    expect(meshes(wall)).toHaveLength(2)
    expect(meshes(root)).toHaveLength(3)
  })

  it('retrouve les objets d’une structure (tableaux, Map, objets) sans les matériaux', () => {
    const a = new THREE.Group()
    const b = new THREE.Mesh()
    const c = new THREE.PointLight()
    const found = collectObjects({ a, list: [b], map: new Map([['c', c]]), m: mat('#fff') })
    expect([...found]).toEqual([a, b, c])
  })
})
