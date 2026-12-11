import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PROJECTS, type Project } from '../data/projects'
import { at, blob, box, cyl, mat, ownMat, plane } from './helpers'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import * as T from './textures'
import { collectObjects, mergeStatic } from './merge'
import { WALL_BASE_PARTS } from './walls'

// La pièce du Studio 126, mur par mur (voir le skill directeur-artistique, la-piece.md).
// Repère : sol en y = 0, pièce de 10 × 10, murs N (z−), S (z+), E (x+), W (x−).

export const S = 4 // demi-taille de la pièce (8 × 8 : la vraie pièce est petite)
export const H = 5.2 // hauteur des murs
const TH = 0.2 // épaisseur des murs

export type WallId = 'N' | 'E' | 'S' | 'W'
export interface Wall {
  id: WallId
  group: THREE.Group
  outward: THREE.Vector3
  lowered: number // 0 = debout, 1 = baissé
}

export interface Vinyl {
  project: Project | null
  sleeve: THREE.Mesh
  cover: THREE.Texture
  disc: THREE.Group
  home: THREE.Vector3
  /** Normale du mur vers l'intérieur de la pièce (monde) : le disque sort de la pochette dans ce sens. */
  normal: THREE.Vector3
  /** Orientation du disque quand il est dans sa pochette, à plat contre le mur. */
  tilt: THREE.Euler
}

export type DrumId = 'kick' | 'snare' | 'hihat' | 'tom1' | 'tom2' | 'floortom' | 'crash' | 'ride'

export interface Room {
  root: THREE.Group
  walls: Wall[]
  vinyls: Vinyl[]
  turntable: { platter: THREE.Object3D; arm: THREE.Object3D }
  drums: Map<DrumId, THREE.Object3D>
  guitars: { bass: THREE.Object3D; guitar: THREE.Object3D }
  midi: THREE.Object3D
  screens: { code: T.Screen; daw: T.Screen }
  ufo: THREE.Group
  neon: { mesh: THREE.Mesh; light: THREE.PointLight }
  lamp: { mesh: THREE.Object3D; light: THREE.SpotLight; bulb: THREE.MeshStandardMaterial }
  whiteboard: THREE.Object3D
  gameboy: THREE.Object3D
  plush: THREE.Object3D
  /** La dalle de l'écran du bureau gaming : la porte vers les sites (la plongée). */
  codeScreen: THREE.Mesh
  cat: Cat
  fairy: THREE.InstancedMesh
  lights: {
    violet: THREE.RectAreaLight
    violetPoints: THREE.PointLight[]
    amber: THREE.SpotLight
    amberGlow: THREE.PointLight
    screen: THREE.RectAreaLight
    hemi: THREE.HemisphereLight
    fairyGlow: THREE.PointLight
  }
  keyboardRgb: THREE.MeshStandardMaterial[]
}

// ---------- Couleurs de la pièce ----------
const C = {
  wall: '#efe5f3',
  floor: '#8f879a',
  white: '#f1ebf4',
  black: '#2a2130',
  wood: '#c8a982',
  woodDark: '#9b7d5c',
  metal: '#b9b4c2',
}

export function buildRoom(): Room {
  RectAreaLightUniformsLib.init()
  const root = new THREE.Group()

  // ---------- Sol ----------
  const floor = box(2 * S + 2 * TH, 0.3, 2 * S + 2 * TH, mat(C.floor, { rough: 0.95 }), 0.06)
  floor.position.y = -0.15
  floor.castShadow = false
  root.add(floor)
  const rug = box(3.4, 0.03, 2.6, mat('#2c2433', { rough: 1 }), 0.01)
  root.add(at(rug, 0.6, 0.015, -2.65))
  // grand tapis rond, épais et doux, au centre de la pièce
  {
    const tex = T.rugTexture()
    const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
    const side = mat('#d9c8b4', { rough: 1 })
    const round = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.48, 0.05, 64), [side, top, side])
    round.receiveShadow = true
    round.position.set(-1.0, 0.025, 0.35)
    root.add(round)
  }

  // ---------- Murs ----------
  const walls: Wall[] = []
  const mkWall = (id: WallId, pos: THREE.Vector3, ry: number, outward: THREE.Vector3) => {
    const g = new THREE.Group()
    g.position.copy(pos)
    g.rotation.y = ry
    root.add(g)
    const w: Wall = { id, group: g, outward, lowered: 0 }
    walls.push(w)
    return g
  }
  const N = mkWall('N', new THREE.Vector3(0, 0, -S), 0, new THREE.Vector3(0, 0, -1))
  const E = mkWall('E', new THREE.Vector3(S, 0, 0), -Math.PI / 2, new THREE.Vector3(1, 0, 0))
  const Sw = mkWall('S', new THREE.Vector3(0, 0, S), Math.PI, new THREE.Vector3(0, 0, 1))
  const W = mkWall('W', new THREE.Vector3(-S, 0, 0), Math.PI / 2, new THREE.Vector3(-1, 0, 0))

  const wallMat = mat(C.wall, { rough: 0.92 })
  const plinth = mat('#d9cfe0', { rough: 0.8 })
  for (const g of [E, Sw, W]) {
    const m = box(2 * S + 2 * TH, H, TH, wallMat, 0.03)
    m.position.set(0, H / 2, -TH / 2)
    m.castShadow = false
    g.add(m)
    g.add(at(box(2 * S, 0.12, 0.04, plinth, 0.01), 0, 0.06, 0.02))
  }
  // mur N : avec l'ouverture de la fenêtre, centrée au-dessus de la batterie
  const WX = 0.6
  {
    const win = { x0: WX - 1.35, x1: WX + 1.35, y0: 2.4, y1: 4.6 }
    const parts: [number, number, number, number][] = [
      [-S - TH, win.x0, 0, H],
      [win.x1, S + TH, 0, H],
      [win.x0, win.x1, 0, win.y0],
      [win.x0, win.x1, win.y1, H],
    ]
    for (const [x0, x1, y0, y1] of parts) {
      const m = box(x1 - x0, y1 - y0, TH, wallMat, 0.02)
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -TH / 2)
      m.castShadow = false
      N.add(m)
    }
    N.add(at(box(2 * S, 0.12, 0.04, plinth, 0.01), 0, 0.06, 0.02))
  }

  // Petit utilitaire : une image accrochée au mur
  const hang = (g: THREE.Group, tex: THREE.Texture, w: number, h: number, x: number, y: number, frame?: string, glow = 0) => {
    const o = new THREE.Group()
    if (frame) o.add(at(box(w + 0.1, h + 0.1, 0.05, mat(frame, { rough: 0.6 }), 0.015), 0, 0, 0.025))
    // glow : un peu de lumière propre, pour les images sombres (comme les pochettes)
    const p = plane(w, h, glow ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow }) : mat('#ffffff', { map: tex, rough: 0.85 }))
    p.position.z = frame ? 0.056 : 0.012
    o.add(p)
    o.position.set(x, y, 0)
    g.add(o)
    return o
  }

  // =====================================================================
  // MUR E · le mur aux vinyles (à gauche du bureau gaming ; x local → z monde)
  // vinyles et posters côté nord, tenture zodiaque et étagère des consoles côté bureau
  // =====================================================================
  const vinyls: Vinyl[] = []
  {
    const cols = [-2.3, -1.0, 0.3]
    const rows = [3.85, 2.5]
    const plexi = mat('#e6f2ff', { rough: 0.1, transparent: true, opacity: 0.35 })
    rows.forEach((y) => E.add(at(box(4.1, 0.04, 0.22, plexi, 0.01), -1.0, y - 0.56, 0.12)))
    const slots: (Project | null)[] = [...PROJECTS.slice(0, 6)]
    while (slots.length < 6) slots.push(null)
    slots.forEach((p, i) => {
      const x = cols[i % 3]
      const y = rows[Math.floor(i / 3)]
      const cover = p ? T.coverTexture(p) : T.blankCoverTexture()
      const edge = mat(p ? p.colors.bg : '#f1e8f7', { rough: 0.8 })
      // légèrement émissive pour que la pochette reste lisible sous la lumière violette
      const front = new THREE.MeshStandardMaterial({ map: cover, roughness: 0.7, emissive: '#ffffff', emissiveMap: cover, emissiveIntensity: 0.35 })
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 0.04), [edge, edge, edge, edge, front, edge])
      sleeve.castShadow = true
      sleeve.position.set(x, y, 0.08)
      sleeve.rotation.x = -0.06 // posée contre le mur, légèrement inclinée
      sleeve.userData = { kind: 'vinyl', index: i }
      E.add(sleeve)
      const disc = makeDisc(p)
      disc.visible = false
      root.add(disc)
      vinyls.push({
        project: p,
        sleeve,
        cover,
        disc,
        home: new THREE.Vector3(x, y, 0.08),
        normal: new THREE.Vector3(-1, 0, 0),
        tilt: new THREE.Euler(0, 0, Math.PI / 2),
      })
    })

    hang(E, T.posterUfo(), 0.8, 1.15, -3.45, 4.1)
    hang(E, T.posterDrums(), 0.9, 1.24, -2.35, 1.05)
    hang(E, T.posterJungle(), 0.9, 1.24, -1.15, 1.05)
    hang(E, T.posterConcert(), 0.9, 1.24, 0.25, 1.15)
    hang(E, T.tapestryTexture(), 2.0, 2.35, 2.3, 3.6)


    // étagère des Game Boy
    const shelf = new THREE.Group()
    const white = mat(C.white, { rough: 0.6 })
    shelf.add(at(box(1.5, 1.7, 0.08, white, 0.02), 0, 0.85, -0.3))
    shelf.add(at(box(0.08, 1.7, 0.66, white, 0.02), -0.71, 0.85, 0))
    shelf.add(at(box(0.08, 1.7, 0.66, white, 0.02), 0.71, 0.85, 0))
    for (const y of [0.04, 0.85, 1.66]) shelf.add(at(box(1.5, 0.08, 0.66, white, 0.02), 0, y, 0))
    // les consoles
    const gbColors = ['#8bd14a', '#ffd23f', '#e98ad6', '#6c63d9', '#d9d9df']
    const gameboy = new THREE.Group()
    gbColors.forEach((c, k) => {
      const gb = new THREE.Group()
      gb.add(box(0.22, 0.34, 0.07, mat(c, { rough: 0.45 }), 0.03))
      gb.add(at(box(0.15, 0.12, 0.01, mat('#8bac0f', { emissive: '#8bac0f', emissiveIntensity: 0.2 }), 0.005), 0, 0.07, 0.04))
      gb.position.set(-0.52 + k * 0.26, 1.88, 0.05)
      gb.rotation.x = -0.15
      gameboy.add(gb)
    })
    gameboy.userData = { kind: 'gameboy' }
    shelf.add(gameboy)
    // percussions
    for (const x of [-0.35, 0.35]) {
      const drum = cyl(0.2, 0.2, 0.34, mat('#1f1a22'), 24)
      drum.position.set(x, 1.06, 0.02)
      shelf.add(drum)
      shelf.add(at(cyl(0.2, 0.2, 0.01, mat('#e8e2ea'), 24), x, 1.235, 0.02))
    }
    // jeux en vrac
    for (let k = 0; k < 6; k++) shelf.add(at(box(0.18, 0.04, 0.2, mat(T.bookSpineColors()[k]), 0.01), -0.5 + k * 0.2, 0.1, 0.05, k * 0.3))
    shelf.position.set(2.35, 0, 0.42)
    E.add(shelf)
    shelf.add(at(blob(1.9, 1.2), 0, 0, 0))
    ;(E as THREE.Group).userData.gameboy = gameboy
  }

  // guitares à côté de la batterie, côté néon, tournées vers le bureau gaming (mur S)
  const bass = makeGuitar('#d8b27a', '#3b2a1c', true)
  bass.position.set(2.65, 0, -2.5)
  bass.rotation.y = -0.1
  root.add(bass)
  const guitar = makeGuitar('#b1361e', '#f3eee6', false)
  guitar.position.set(3.35, 0, -2.4)
  guitar.rotation.y = -0.25
  root.add(guitar)
  bass.userData = { kind: 'bass' }
  guitar.userData = { kind: 'guitar' }

  // =====================================================================
  // MUR N · la fenêtre (coucher de soleil), la guirlande, le néon, le drapeau,
  // au-dessus de la batterie
  // =====================================================================
  const fairyPositions: THREE.Vector3[] = []
  let neonMesh!: THREE.Mesh
  let neonLight!: THREE.PointLight
  {
    // cadre de fenêtre
    const frame = mat('#f6f2f8', { rough: 0.5 })
    const fw = 2.7
    const fh = 2.2
    const fy = 3.5
    N.add(at(box(fw + 0.12, 0.1, 0.16, frame, 0.02), WX, fy - fh / 2, 0))
    N.add(at(box(fw + 0.12, 0.1, 0.16, frame, 0.02), WX, fy + fh / 2, 0))
    N.add(at(box(0.1, fh, 0.16, frame, 0.02), WX - WX + fw / 2, fy, 0))
    N.add(at(box(0.1, fh, 0.16, frame, 0.02), fw / 2, fy, 0))
    N.add(at(box(0.08, fh, 0.12, frame, 0.02), WX, fy, -0.02))
    // vitres
    const glass = mat('#9fb6e8', { rough: 0.05, metal: 0.1, transparent: true, opacity: 0.18 })
    const g1 = plane(fw - 0.1, fh - 0.1, glass)
    g1.position.set(WX, fy, -0.06)
    N.add(g1)
    // volet roulant à peine baissé : on voit le coucher de soleil
    const slats = T.canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#d7d2df'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#b5aec0'
      for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3)
    })
    slats.wrapT = THREE.RepeatWrapping
    slats.repeat.set(1, 1.2)
    const shutter = plane(fw - 0.1, fh * 0.22, mat('#ffffff', { map: slats, rough: 0.7 }))
    shutter.position.set(WX, fy + fh / 2 - (fh * 0.22) / 2 - 0.05, -0.1)
    N.add(shutter)
    N.add(at(box(fw, 0.06, 0.08, mat('#bdb5c8'), 0.02), WX, fy + fh / 2 - fh * 0.22 - 0.05, -0.1))
    // rebord
    N.add(at(box(fw + 0.4, 0.06, 0.32, frame, 0.02), WX, fy - fh / 2 - 0.05, 0.1))

    // guirlande : autour de la fenêtre puis en rideau de chaque côté
    for (let i = 0; i <= 14; i++) fairyPositions.push(new THREE.Vector3(WX - fw / 2 - 0.2 + (i / 14) * (fw + 0.4), fy + fh / 2 + 0.18 - Math.sin((i / 14) * Math.PI) * 0.1, 0.06))
    for (const side of [-1, 1])
      for (let i = 1; i <= 12; i++) fairyPositions.push(new THREE.Vector3(WX + side * (fw / 2 + 0.2), fy + fh / 2 + 0.18 - i * 0.3, 0.06))

    // tube néon
    const tubeMat = ownMat('#ffd9a0', { emissive: '#ffb347', emissiveIntensity: 2.4, rough: 0.3 })
    neonMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 2.9, 6, 16), tubeMat)
    neonMesh.position.set(3.0, 1.85, 0.25)
    neonMesh.userData = { kind: 'neon' }
    N.add(neonMesh)
    N.add(at(cyl(0.1, 0.12, 0.12, mat(C.black), 16), 3.0, 0.06, 0.25))
    neonLight = new THREE.PointLight('#ff4a2e', 9, 5, 2)
    neonLight.position.set(3.0, 2.2, -S + 0.5) // dans la pièce (pas dans le mur, pour rester allumé quand il se baisse)
    root.add(neonLight)

    // poster des martiens
    hang(N, T.posterMartians(), 0.9, 1.28, 3.55, 3.55)

    // le Gwenn-ha-Du, punaisé au-dessus de la platine
    N.add(makeFlag(-1.95, 3.7))

    // le coucher de soleil derrière la fenêtre
    const sky = T.sunsetTexture()
    // juste derrière l'ouverture : on ne le voit qu'à travers la fenêtre
    const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw + 0.1, fh + 0.1), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }))
    skyMesh.position.set(WX, fy, -TH - 0.05)
    N.add(skyMesh)

    // ampli, dans le coin, à côté des guitares
    root.add(at(box(0.6, 0.6, 0.45, mat('#1f1a22', { rough: 0.6 }), 0.04), 3.5, 0.3, -S + 0.35))
    root.add(at(box(0.5, 0.4, 0.01, mat('#3a3240', { rough: 1 }), 0.005), 3.5, 0.32, -S + 0.58))
  }

  // caisson blanc + platine + clavier MIDI (contre le mur N, à gauche de la batterie, sous le drapeau)
  const cabinet = new THREE.Group()
  {
    const white = mat(C.white, { rough: 0.55 })
    cabinet.add(at(box(1.05, 1.0, 1.8, white, 0.03), 0, 0.5, 0))
    for (let k = 0; k < 4; k++) cabinet.add(at(box(0.02, 0.18, 1.5, mat('#ddd5e2'), 0.005), -0.53, 0.18 + k * 0.22, 0))
    cabinet.add(at(blob(1.5, 2.2), 0, 0, 0))
    cabinet.position.set(-1.7, 0, -S + 0.6)
    cabinet.rotation.y = Math.PI / 2
    root.add(cabinet)
  }
  const tt = new THREE.Group()
  const platter = new THREE.Group()
  const arm = new THREE.Group()
  {
    tt.add(at(box(0.95, 0.14, 1.0, mat('#2a2130', { rough: 0.4 }), 0.04), 0, 0.07, 0))
    const p = cyl(0.44, 0.44, 0.04, mat('#3a3342', { rough: 0.5, metal: 0.3 }), 48)
    platter.add(p)
    platter.position.set(-0.05, 0.16, -0.06)
    tt.add(platter)
    arm.add(at(cyl(0.05, 0.06, 0.1, mat(C.metal, { metal: 0.7, rough: 0.3 })), 0, 0.05, 0))
    const rod = cyl(0.012, 0.012, 0.7, mat(C.metal, { metal: 0.8, rough: 0.25 }), 8)
    rod.rotation.x = Math.PI / 2
    rod.position.set(0, 0.11, -0.33)
    arm.add(rod)
    arm.add(at(box(0.05, 0.03, 0.09, mat('#1a1620'), 0.01), 0, 0.1, -0.68))
    arm.position.set(0.32, 0.14, 0.36)
    arm.rotation.y = 0.5 // au repos
    tt.add(arm)
    tt.position.set(-2.1, 1.0, -S + 0.6)
    tt.rotation.y = Math.PI / 2
    root.add(tt)
  }
  const midi = new THREE.Group()
  {
    midi.add(box(0.36, 0.06, 0.75, mat('#2a2632', { rough: 0.5 }), 0.02))
    for (let k = 0; k < 14; k++) {
      const key = box(0.2, 0.025, 0.045, mat('#f4f0f6'), 0.005)
      key.position.set(-0.05, 0.04, -0.33 + k * 0.05)
      midi.add(key)
    }
    for (let k = 0; k < 4; k++) midi.add(at(cyl(0.02, 0.02, 0.03, mat('#e07a35'), 10), 0.12, 0.045, -0.25 + k * 0.08))
    midi.position.set(-1.2, 1.03, -S + 0.62)
    midi.rotation.y = Math.PI / 2 + 0.05
    midi.userData = { kind: 'midi' }
    root.add(midi)
  }

  // la batterie
  const drums = new Map<DrumId, THREE.Object3D>()
  {
    const kit = new THREE.Group()
    const shell = mat('#1c1824', { rough: 0.35, metal: 0.2 })
    const head = mat('#f4f1f6', { rough: 0.6 })
    const rim = mat('#cfcad6', { metal: 0.8, rough: 0.25 })
    const cymbal = mat('#25212c', { rough: 0.45, metal: 0.4 })
    const stand = mat('#a9a4b2', { metal: 0.8, rough: 0.3 })

    const mkPad = (id: DrumId, r: number, depth: number, x: number, y: number, z: number, tilt = 0.25) => {
      const g = new THREE.Group()
      const sh = cyl(r, r, depth, shell, 32)
      g.add(sh)
      const hd = cyl(r * 0.98, r * 0.98, 0.012, head, 32)
      hd.position.y = depth / 2 + 0.006
      g.add(hd)
      const rr = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 32), rim)
      rr.rotation.x = Math.PI / 2
      rr.position.y = depth / 2
      g.add(rr)
      g.position.set(x, y, z)
      g.rotation.z = tilt
      g.userData = { kind: 'drum', id }
      kit.add(g)
      drums.set(id, g)
      return g
    }
    const mkStand = (x: number, z: number, h: number) => {
      kit.add(at(cyl(0.02, 0.02, h, stand, 8), x, h / 2, z))
      for (let k = 0; k < 3; k++) {
        const leg = cyl(0.012, 0.012, 0.4, stand, 6)
        leg.position.set(x + Math.cos(k * 2.1) * 0.15, 0.12, z + Math.sin(k * 2.1) * 0.15)
        leg.rotation.set(Math.sin(k * 2.1) * 0.9, 0, -Math.cos(k * 2.1) * 0.9)
        kit.add(leg)
      }
    }
    // grosse caisse (couchée, peau vers le batteur)
    const kick = new THREE.Group()
    const ks = cyl(0.5, 0.5, 0.6, shell, 40)
    ks.rotation.z = Math.PI / 2
    kick.add(ks)
    const kh = cyl(0.49, 0.49, 0.01, mat('#e9e4ec', { rough: 0.7 }), 40)
    kh.rotation.z = Math.PI / 2
    kh.position.x = -0.31
    kick.add(kh)
    kick.position.set(3.05, 0.5, 0.6)
    kick.userData = { kind: 'drum', id: 'kick' }
    kit.add(kick)
    drums.set('kick', kick)
    // pédale
    kit.add(at(box(0.32, 0.05, 0.16, stand, 0.02), 2.55, 0.05, 0.6))

    mkStand(2.25, 0.0, 0.95)
    mkPad('snare', 0.3, 0.16, 2.25, 1.02, 0.0, 0.18)
    mkPad('tom1', 0.24, 0.22, 2.85, 1.38, 0.25, 0.35)
    mkPad('tom2', 0.24, 0.22, 2.85, 1.38, 0.95, 0.35)
    mkStand(2.3, 1.45, 0.75)
    mkPad('floortom', 0.33, 0.42, 2.3, 0.85, 1.45, 0.08)

    const mkCymbal = (id: DrumId, r: number, x: number, y: number, z: number) => {
      mkStand(x, z, y)
      const c = new THREE.Group()
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.15, r, 0.03, 40), cymbal)
      disc.castShadow = true
      c.add(disc)
      c.add(at(cyl(0.03, 0.03, 0.06, stand, 8), 0, 0.03, 0))
      c.position.set(x, y + 0.02, z)
      c.rotation.z = 0.18
      c.userData = { kind: 'drum', id }
      kit.add(c)
      drums.set(id, c)
    }
    mkCymbal('hihat', 0.33, 2.15, 1.35, -0.75)
    mkCymbal('crash', 0.45, 3.35, 2.05, -0.35)
    mkCymbal('ride', 0.5, 3.35, 1.95, 1.75)

    // tabouret + baguettes
    kit.add(at(cyl(0.3, 0.3, 0.12, mat('#1f1a22', { rough: 0.8 }), 32), 1.45, 0.82, 0.55))
    kit.add(at(cyl(0.03, 0.03, 0.76, stand, 8), 1.45, 0.38, 0.55))
    for (const dz of [-0.04, 0.04]) {
      const stick = cyl(0.015, 0.012, 0.7, mat('#e7c98f', { rough: 0.6 }), 8)
      stick.rotation.set(Math.PI / 2, 0, 0.3)
      stick.position.set(2.25, 1.13, dz)
      kit.add(stick)
    }
    // construite autour de (2.75, 0.6), puis tournée et posée devant le mur N
    for (const c of kit.children) {
      c.position.x -= 2.75
      c.position.z -= 0.6
    }
    kit.position.set(0.6, 0, -2.75)
    kit.rotation.y = Math.PI / 2
    root.add(kit)
  }

  // =====================================================================
  // MUR S · le bureau dev (x local → −x monde)
  // =====================================================================
  const code = new T.Screen(512, 320)
  const daw = new T.Screen(768, 460) // l'écran de gauche : la photo
  const keyboardRgb: THREE.MeshStandardMaterial[] = []
  let screenLight!: THREE.RectAreaLight
  let codeScreen!: THREE.Mesh
  {
    const desk = new THREE.Group()
    const white = mat(C.white, { rough: 0.5 })
    desk.add(at(box(2.7, 0.08, 1.3, white, 0.03), 0, 1.2, 0))
    for (const x of [-1.25, 1.25]) {
      desk.add(at(box(0.1, 1.16, 0.1, white, 0.02), x, 0.58, 0))
      desk.add(at(box(0.12, 0.05, 1.2, white, 0.02), x, 0.03, 0))
    }
    // tapis de souris lumineux
    desk.add(at(box(2.05, 0.02, 0.58, mat('#18141e', { rough: 0.9 }), 0.01), 0, 1.25, -0.28))
    const rimMat = ownMat('#3ee6e0', { emissive: '#3ee6e0', emissiveIntensity: 0.9 })
    keyboardRgb.push(rimMat)
    desk.add(at(box(2.07, 0.012, 0.02, rimMat, 0.004), 0, 1.255, -0.57))
    // clavier mécanique gaming : de vraies touches, le RGB ne passe qu'entre elles
    const gamingKb = makeKeyboard({ width: 1.12, depth: 0.38, body: '#1b1820', caps: '#2a2731', glow: true })
    gamingKb.group.position.set(-0.15, 1.26, -0.25)
    desk.add(gamingKb.group)
    if (gamingKb.glow) keyboardRgb.push(gamingKb.glow)
    desk.add(at(box(0.12, 0.05, 0.18, mat('#1b1820', { rough: 0.4 }), 0.04), 0.75, 1.28, -0.25))
    // écrans
    const mkMonitor = (x: number, scr: T.Screen, ry: number) => {
      const m = new THREE.Group()
      m.add(at(box(1.3, 0.8, 0.06, mat('#141118', { rough: 0.4 }), 0.03), 0, 0, 0))
      const s = plane(1.22, 0.73, new THREE.MeshBasicMaterial({ map: scr.texture, toneMapped: false }))
      s.position.z = -0.032
      s.rotation.y = Math.PI
      m.add(s)
      m.add(at(box(0.08, 0.35, 0.06, mat('#141118'), 0.02), 0, -0.6, 0.05))
      m.add(at(box(0.4, 0.03, 0.25, mat('#141118'), 0.01), 0, -0.76, 0.05))
      m.position.set(x, 2.0, 0.3)
      m.rotation.y = ry
      m.userData.screen = s
      desk.add(m)
      return m
    }
    codeScreen = mkMonitor(0.68, code, 0.12).userData.screen
    mkMonitor(-0.68, daw, -0.12)
    // micro sur bras articulé
    // fixé sur la tranche droite du bureau : le bras arrive par le côté, jamais devant l'écran
    desk.add(makeMicArm())
    // casque posé sur le bureau
    const headphones = makeHeadphones()
    headphones.position.set(-0.92, 1.24, -0.28)
    headphones.rotation.y = 0.5
    desk.add(headphones)
    // les cartes son : l'interface audio (où arrive le micro) et la petite table de mixage
    const iface = makeAudioInterface()
    iface.position.set(-0.95, 1.24, 0.14)
    iface.rotation.y = 0.15
    desk.add(iface)
    const mixer = makeMixer()
    mixer.position.set(1.0, 1.24, 0.1)
    mixer.rotation.y = -0.3
    desk.add(mixer)
    desk.add(at(blob(3.2, 1.8), 0, 0, 0))
    desk.position.set(-0.2, 0, S - 0.7)
    root.add(desk)

    screenLight = new THREE.RectAreaLight('#9fd6ff', 1.6, 2.3, 0.8)
    screenLight.position.set(-0.2, 2.0, S - 0.8)
    screenLight.lookAt(-0.2, 1.4, 1)
    root.add(screenLight)

    // chaise
    const chair = new THREE.Group()
    const leather = mat('#221b2b', { rough: 0.55 })
    chair.add(at(box(0.75, 0.16, 0.7, leather, 0.07), 0, 0.85, 0))
    const back = box(0.72, 0.95, 0.14, leather, 0.07)
    back.position.set(0, 1.4, -0.36)
    back.rotation.x = 0.12
    chair.add(back)
    // accoudoirs : bras en L sous l'assise, manchette rembourrée
    const armMetal = mat('#1a1620', { rough: 0.35, metal: 0.5 })
    for (const side of [-1, 1]) {
      const x = side * 0.44
      chair.add(rod(new THREE.Vector3(side * 0.26, 0.8, 0.12), new THREE.Vector3(x, 0.8, 0.12), 0.022, armMetal))
      chair.add(rod(new THREE.Vector3(x, 0.79, 0.12), new THREE.Vector3(x, 1.08, 0.06), 0.024, armMetal))
      chair.add(at(box(0.12, 0.035, 0.4, armMetal, 0.012), x, 1.1, 0.02))
      chair.add(at(box(0.105, 0.045, 0.37, mat('#2e2638', { rough: 0.7 }), 0.022), x, 1.135, 0.02))
    }
    chair.add(at(cyl(0.04, 0.04, 0.5, mat(C.metal, { metal: 0.6, rough: 0.3 }), 10), 0, 0.5, 0))
    for (let k = 0; k < 5; k++) {
      const leg = box(0.07, 0.05, 0.42, mat('#1a1620'), 0.02)
      const a = (k / 5) * Math.PI * 2
      leg.position.set(Math.sin(a) * 0.2, 0.12, Math.cos(a) * 0.2)
      leg.rotation.y = a
      chair.add(leg)
    }
    chair.add(at(blob(1.2, 1.2), 0, 0, 0))
    chair.position.set(-0.15, 0, S - 2.05)
    chair.rotation.y = 0.25
    root.add(chair)

    // au mur : panneau perforé, enceintes, photos
    const peg = new THREE.Group()
    peg.add(box(2.1, 1.55, 0.05, mat('#ffffff', { map: T.pegboardTexture(), rough: 0.6 }), 0.02))
    // clavier RGB accroché
    peg.add(at(box(1.26, 0.025, 0.34, mat('#2a2130', { rough: 0.6 }), 0.008), 0, -0.6, 0.18))
    const pegKb = makeKeyboard({ width: 1.18, depth: 0.32, body: '#191620', caps: '#24212b', glow: true })
    pegKb.group.position.set(0, -0.585, 0.18)
    pegKb.group.rotation.x = 0.35
    peg.add(pegKb.group)
    if (pegKb.glow) keyboardRgb.push(pegKb.glow)
    peg.add(at(plane(0.3, 0.22, mat('#ffffff', { map: T.photoTexture(10) })), -0.75, 0.35, 0.04))
    peg.add(at(plane(0.3, 0.22, mat('#ffffff', { map: T.photoTexture(330) })), -0.75, 0.08, 0.04))
    peg.add(at(plane(0.34, 0.26, mat('#ffffff', { map: T.photoTexture(20) })), 0.75, 0.15, 0.04))
    peg.position.set(0.2, 3.55, 0.04)
    Sw.add(peg)
    const speaker = (x: number) => {
      Sw.add(at(box(0.75, 0.06, 0.45, mat('#2a2130'), 0.02), x, 2.75, 0.22))
      Sw.add(at(box(0.42, 0.6, 0.4, mat('#f3eef6', { rough: 0.5 }), 0.04), x, 3.08, 0.24))
      const woofer = cyl(0.13, 0.13, 0.02, mat('#1c1922'), 24)
      woofer.rotation.x = Math.PI / 2
      woofer.position.set(x, 3.0, 0.45)
      Sw.add(woofer)
      const tw = cyl(0.05, 0.05, 0.02, mat('#1c1922'), 16)
      tw.rotation.x = Math.PI / 2
      tw.position.set(x, 3.25, 0.45)
      Sw.add(tw)
    }
    speaker(1.75)
    speaker(-1.35)
    // à gauche des enceintes : des photos de concert de Bring Me The Horizon, encadrées
    hang(Sw, T.bmthTexture(0), 0.72, 0.92, -2.55, 3.6, '#111015', 0.35)
    hang(Sw, T.bmthTexture(1), 0.5, 0.64, -3.35, 3.75, '#111015', 0.35)
    hang(Sw, T.bmthTexture(2), 0.62, 0.79, -2.95, 2.45, '#111015', 0.35)
  }

  // =====================================================================
  // MUR W · le coin ambre (x local → −z monde)
  // =====================================================================
  let whiteboard!: THREE.Object3D
  let lampMesh!: THREE.Group
  let lampLight!: THREE.SpotLight
  let lampBulb!: THREE.MeshStandardMaterial
  let plush!: THREE.Group
  {
    // étagère ambre
    const shelf = new THREE.Group()
    const white = mat(C.white, { rough: 0.55 })
    shelf.add(at(box(1.7, 3.3, 0.06, white, 0.02), 0, 1.65, -0.32))
    shelf.add(at(box(0.08, 3.3, 0.7, white, 0.02), -0.81, 1.65, 0))
    shelf.add(at(box(0.08, 3.3, 0.7, white, 0.02), 0.81, 1.65, 0))
    shelf.add(at(box(0.06, 3.3, 0.7, white, 0.02), 0, 1.65, 0))
    const levels = [0.04, 0.85, 1.65, 2.45, 3.27]
    for (const y of levels) shelf.add(at(box(1.7, 0.07, 0.7, white, 0.02), 0, y, 0))
    const spines = T.bookSpineColors()
    let k = 0
    for (const [li, side] of [
      [0, -1],
      [1, 1],
      [1, -1],
      [2, -1],
      [3, 1],
    ] as const) {
      let x = side < 0 ? -0.74 : 0.06
      while (x < (side < 0 ? -0.1 : 0.7)) {
        const bw = 0.05 + ((k * 37) % 5) * 0.012
        const bh = 0.5 + ((k * 13) % 4) * 0.06
        shelf.add(at(box(bw, bh, 0.45, mat(spines[k % spines.length], { rough: 0.8 }), 0.008), x + bw / 2, levels[li] + 0.04 + bh / 2, 0.05))
        x += bw + 0.008
        k++
      }
    }
    // figurines
    shelf.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat('#d64532')), 0.3, 2.6, 0.05))
    shelf.add(at(cyl(0.06, 0.08, 0.3, mat('#efe6d6'), 12), 0.55, 2.64, 0.05))
    // bouteilles et verres en contre-jour, en haut
    const glassMat = mat('#ffb347', { emissive: '#ff9a2e', emissiveIntensity: 0.1, rough: 0.2, transparent: true, opacity: 0.85 })
    for (let i = 0; i < 6; i++) {
      const h = 0.35 + ((i * 7) % 3) * 0.1
      const b = cyl(0.06, 0.07, h, i % 2 ? glassMat : mat('#4a2a14', { rough: 0.3 }), 12)
      b.position.set(-0.65 + i * 0.26, 3.3 + h / 2, 0)
      shelf.add(b)
      shelf.add(at(cyl(0.022, 0.03, 0.12, b.material as THREE.Material, 8), -0.65 + i * 0.26, 3.3 + h + 0.06, 0))
    }
    shelf.add(at(blob(2.2, 1.2), 0, 0, 0.1))
    shelf.position.set(-2.85, 0, 0.38)
    W.add(shelf)

    hang(W, T.posterCodes(), 1.15, 1.55, -2.85, 4.38)

    // bureau en bois (posé au sol, monde)
    const desk = new THREE.Group()
    const wood = mat(C.wood, { rough: 0.7 })
    const legM = mat('#1f1b24', { rough: 0.5, metal: 0.3 })
    desk.add(at(box(2.6, 0.08, 1.25, wood, 0.02), 0, 1.15, 0))
    for (const x of [-1.23, 1.23]) {
      desk.add(at(box(0.06, 1.12, 0.06, legM, 0.01), x, 0.56, 0.55))
      desk.add(at(box(0.06, 1.12, 0.06, legM, 0.01), x, 0.56, -0.55))
      desk.add(at(box(0.06, 0.06, 1.1, legM, 0.01), x, 0.06, 0))
    }
    // réhausse en bois + deux écrans : le code, et les simulateurs de téléphone
    desk.add(at(box(2.0, 0.14, 0.4, mat(C.woodDark, { rough: 0.6 }), 0.04), 0.0, 1.26, 0.35))
    for (const [x, ry, tex] of [
      [-0.47, -0.18, T.devCodeTexture()],
      [0.5, 0.14, T.simulatorTexture()],
    ] as const) {
      const m = new THREE.Group()
      m.add(box(1.0, 0.62, 0.05, mat('#121016', { rough: 0.25, metal: 0.2 }), 0.02))
      const scr = plane(0.94, 0.56, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }))
      scr.position.z = -0.027
      scr.rotation.y = Math.PI
      m.add(scr)
      m.add(at(box(0.07, 0.3, 0.05, mat('#121016'), 0.02), 0, -0.42, 0.05))
      m.position.set(x, 1.85, 0.42)
      m.rotation.y = ry
      desk.add(m)
    }
    // le clavier
    const devKb = makeKeyboard({ width: 0.95, depth: 0.32, body: '#3c3a44', caps: '#d9d6de', glow: false, flat: true })
    devKb.group.position.set(0.05, 1.19, -0.22)
    desk.add(devKb.group)
    desk.add(at(box(0.1, 0.035, 0.16, mat('#3c3a44', { rough: 0.5 }), 0.03), 0.68, 1.21, -0.22))
    // le Mac sur son support, et les trois téléphones de test
    const mac = makeMacOnStand()
    mac.position.set(0.95, 1.19, -0.12)
    mac.rotation.y = 0.3 // tourné vers le centre du bureau, là où on est assis
    desk.add(mac)
    const phones = makePhoneStand()
    phones.position.set(-0.78, 1.19, -0.08)
    phones.rotation.y = 0.12
    desk.add(phones)

    // lampe articulée avec ses chaînes
    lampMesh = new THREE.Group()
    const lampM = mat('#8c9186', { rough: 0.45, metal: 0.35 })
    lampMesh.add(at(cyl(0.2, 0.22, 0.04, lampM, 24), 0, 0.02, 0))
    const l1 = cyl(0.02, 0.02, 0.9, lampM, 8)
    l1.position.set(0.08, 0.45, 0)
    l1.rotation.z = -0.2
    lampMesh.add(l1)
    const l2 = cyl(0.02, 0.02, 0.75, lampM, 8)
    l2.position.set(-0.1, 1.0, 0)
    l2.rotation.z = 1.1
    lampMesh.add(l2)
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.3, 24, 1, true), mat('#8c9186', { rough: 0.45, metal: 0.35 }))
    ;(shade.material as THREE.Material).side = THREE.DoubleSide
    shade.position.set(-0.45, 1.05, 0)
    shade.rotation.z = 0.7
    shade.castShadow = true
    lampMesh.add(shade)
    lampBulb = ownMat('#fff3d6', { emissive: '#ffd59a', emissiveIntensity: 1.6 })
    lampMesh.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lampBulb), -0.5, 0.98, 0))
    for (let c = 0; c < 2; c++) {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.12 + c * 0.04, 0.008, 4, 24, Math.PI * 1.2), mat('#d9d4c6', { metal: 0.9, rough: 0.2 }))
      chain.position.set(-0.38, 0.95 - c * 0.05, 0.02)
      chain.rotation.set(0.3, 0.2, Math.PI + c * 0.3)
      lampMesh.add(chain)
    }
    lampMesh.position.set(-1.0, 1.19, 0.35)
    lampMesh.rotation.y = 0.3
    lampMesh.userData = { kind: 'lamp' }
    desk.add(lampMesh)
    lampLight = new THREE.SpotLight('#ffcf8a', 7, 4, 0.75, 0.75, 2)
    lampLight.position.set(-1.45, 2.25, 0.3)
    lampLight.target.position.set(-1.0, 1.1, -0.1)
    desk.add(lampLight, lampLight.target)

    // peluche sur l'écran
    plush = new THREE.Group()
    const fur = mat('#f2f0ec', { rough: 0.95 })
    plush.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), fur), 0, 0, 0))
    plush.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat('#e8642c', { rough: 0.95 })), 0, 0.2, 0))
    plush.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), mat('#f3d1b5', { rough: 0.95 })), 0, 0.2, -0.04))
    for (const x of [-0.04, 0.04]) plush.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), mat('#111')), x, 0.22, -0.145))
    plush.position.set(-0.35, 2.33, 0.42)
    plush.userData = { kind: 'plush' }
    plush.traverse((o) => (o.castShadow = true))
    desk.add(plush)

    desk.add(at(blob(3.0, 1.7), 0, 0, 0))
    desk.position.set(-S + 0.75, 0, -0.2)
    desk.rotation.y = -Math.PI / 2
    root.add(desk)

    // tableau blanc = le contact
    whiteboard = hang(W, T.whiteboardTexture(), 2.4, 1.5, 0.2, 3.35)
    whiteboard.userData = { kind: 'whiteboard' }
    hang(W, T.photoTexture(30), 0.42, 0.55, -1.4, 3.85, '#3a2a1e')
    hang(W, T.photoTexture(300), 0.42, 0.55, -1.4, 3.05, '#3a2a1e')
    // au-dessus du tableau blanc, de gauche à droite : panneau piéton, plaque de taxi new-yorkais,
    // affiche Gallia, places de concert
    hang(W, T.crossingSignTexture(), 0.66, 0.66, -0.75, 4.62)
    W.add(at(box(0.66, 0.34, 0.02, mat('#c9c6cf', { metal: 0.6, rough: 0.35 }), 0.02), -0.02, 4.6, 0.01))
    hang(W, T.taxiPlateTexture(), 0.62, 0.31, -0.02, 4.6).position.z = 0.012
    hang(W, T.galliaTexture(), 0.52, 0.72, 0.68, 4.62)

    // à droite du tableau blanc : la casquette New York, sur un clou
    W.add(makeNyCap(1.78, 3.55))

    // derrière Moustache : l'affiche du concert de Théa et le portrait du lion (les vraies images)
    const loader = new THREE.TextureLoader()
    const poster = (file: string, x: number) => {
      const tex = loader.load(`${import.meta.env.BASE_URL}affiches/${file}`)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      hang(W, tex, 0.8, 1.0, x, 3.95, undefined, 0.38)
    }
    poster('thea.jpg', 2.45)
    poster('lion.jpg', 3.4)
    for (let i = 0; i < 3; i++) {
      const t = hang(W, T.ticketTexture(i), 0.36, 0.16, 1.28 + (i % 2) * 0.08, 4.85 - i * 0.2)
      t.rotation.z = [-0.12, 0.08, -0.05][i]
      t.position.z = 0.004 * i
    }
  }

  // =====================================================================
  // L'arbre à chat et Moustache (coin nord-ouest)
  // =====================================================================
  const cat = buildCatTree(root)

  // =====================================================================
  // L'ovni, dehors
  // =====================================================================
  const ufo = new THREE.Group()
  {
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 12), mat('#cfd3dc', { metal: 0.7, rough: 0.25 }))
    hull.scale.set(1, 0.22, 1)
    ufo.add(hull)
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      mat('#9ff7ee', { emissive: '#3ee6e0', emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }),
    )
    dome.position.y = 0.08
    ufo.add(dome)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat('#fff', { emissive: i % 2 ? '#ff4a2e' : '#ffb347', emissiveIntensity: 2 }))
      l.position.set(Math.cos(a) * 0.5, -0.02, Math.sin(a) * 0.5)
      ufo.add(l)
    }
    ufo.position.set(-8, 3.6, -S - 1.2)
    ufo.visible = false
    ufo.userData = { kind: 'ufo' }
    root.add(ufo)
  }

  // =====================================================================
  // Lumières
  // =====================================================================
  const hemi = new THREE.HemisphereLight('#8a62b8', '#1d1326', 1.0)
  root.add(hemi)
  const violet = new THREE.RectAreaLight('#9b5cff', 1.8, 2 * S, 2 * S)
  violet.position.set(0, 6.5, 0)
  violet.lookAt(0, 0, 0)
  root.add(violet)
  const violetPoints = [
    // des sources diffuses plutôt que des projecteurs : moins fortes, qui s'éteignent en douceur
    new THREE.PointLight('#a060ff', 9, 10, 1.2),
    new THREE.PointLight('#a060ff', 7, 10, 1.2),
  ]
  violetPoints[0].position.set(-2.6, 4.6, -2.9)
  violetPoints[1].position.set(-1.8, 4.4, 3.0)
  root.add(...violetPoints)

  const amber = new THREE.SpotLight('#ffa63a', 18, 8, 0.7, 0.85, 1.6)
  amber.position.set(-1.6, 5.2, 2.85)
  amber.target.position.set(-S + 0.1, 2.6, 2.85)
  amber.castShadow = true
  amber.shadow.mapSize.set(1024, 1024)
  amber.shadow.bias = -0.0008
  amber.shadow.radius = 5
  root.add(amber, amber.target)
  const amberGlow = new THREE.PointLight('#ff9a2e', 3, 3, 2)
  amberGlow.position.set(-S + 0.4, 3.75, 2.85)
  root.add(amberGlow)

  const fairyGlow = new THREE.PointLight('#ffcf7a', 2.5, 4, 2)
  fairyGlow.position.set(WX, 4.2, -S + 0.6)
  root.add(fairyGlow)

  // guirlande instanciée
  const fairy = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.035, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    fairyPositions.length,
  )
  {
    const m4 = new THREE.Matrix4()
    const wp = new THREE.Vector3()
    N.updateMatrixWorld(true)
    fairyPositions.forEach((p, i) => {
      wp.copy(p)
      // positions locales au mur E : on les ajoute directement au groupe du mur
      m4.makeTranslation(wp.x, wp.y, wp.z)
      fairy.setMatrixAt(i, m4)
      fairy.setColorAt(i, new THREE.Color('#ffcf7a').multiplyScalar(1.3))
    })
    N.add(fairy)
  }

  const room: Room = {
    root,
    walls,
    vinyls,
    turntable: { platter, arm },
    drums,
    guitars: { bass, guitar },
    midi,
    screens: { code, daw },
    ufo,
    neon: { mesh: neonMesh, light: neonLight },
    lamp: { mesh: lampMesh, light: lampLight, bulb: lampBulb },
    whiteboard,
    gameboy: (E as THREE.Group).userData.gameboy,
    plush,
    codeScreen,
    cat,
    fairy,
    lights: { violet, violetPoints, amber, amberGlow, screen: screenLight, hemi, fairyGlow },
    keyboardRgb,
  }

  // ---------- Fusion du décor inerte (voir merge.ts) ----------
  // Épinglé (jamais fusionné) : tout ce que l'interface référence (ce qui s'anime), le muret de chaque mur
  // (stage.ts compte ses enfants) et les touches du clavier MIDI (main.ts les retrouve par leur rang).
  const { root: _root, walls: _walls, ...animated } = room
  const pinned = collectObjects(animated)
  for (const w of walls) w.group.children.slice(0, WALL_BASE_PARTS[w.id]).forEach((c) => pinned.add(c))
  midi.children.forEach((c) => pinned.add(c))
  mergeStatic([root, ...walls.map((w) => w.group)], pinned)
  return room
}

// ---------- Objets réutilisables ----------
function makeDisc(p: Project | null) {
  const g = new THREE.Group()
  const vinyl = cyl(0.47, 0.47, 0.012, mat('#121015', { rough: 0.25, metal: 0.2 }), 48)
  g.add(vinyl)
  const grooves = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.46, 48, 4), mat('#1e1a24', { rough: 0.15, metal: 0.3 }))
  grooves.rotation.x = -Math.PI / 2
  grooves.position.y = 0.0065
  g.add(grooves)
  const label = cyl(0.15, 0.15, 0.014, mat(p ? p.colors.accent : '#e07a35', { rough: 0.6 }), 32)
  g.add(label)
  g.add(at(cyl(0.015, 0.015, 0.03, mat('#cfcad6', { metal: 0.8 }), 8), 0, 0, 0))
  return g
}

function makeGuitar(body: string, guard: string, isBass: boolean) {
  const g = new THREE.Group()
  // corps en forme, extrudé avec biseau
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.34, 0, 0.4, 0.22, 0.3, 0.34)
  s.bezierCurveTo(0.24, 0.42, 0.3, 0.55, 0.32, 0.64)
  s.bezierCurveTo(0.34, 0.8, 0.2, 0.86, 0.12, 0.8)
  s.lineTo(0.07, 0.76)
  s.lineTo(-0.07, 0.76)
  s.lineTo(-0.16, 0.84)
  s.bezierCurveTo(-0.32, 0.86, -0.36, 0.7, -0.32, 0.6)
  s.bezierCurveTo(-0.28, 0.5, -0.26, 0.42, -0.3, 0.34)
  s.bezierCurveTo(-0.4, 0.22, -0.34, 0, 0, 0)
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3 })
  geo.translate(0, 0, -0.04)
  const b = new THREE.Mesh(geo, mat(body, { rough: 0.3, metal: 0.05 }))
  b.castShadow = true
  g.add(b)
  const pg = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(guard, { rough: 0.5 }))
  pg.scale.set(0.55, 0.55, 1)
  pg.position.set(0.05, 0.12, 0.068)
  g.add(pg)
  const neckL = isBass ? 1.15 : 0.95
  g.add(at(box(0.07, neckL, 0.05, mat('#d9b47e', { rough: 0.6 }), 0.015), 0, 0.76 + neckL / 2, 0))
  g.add(at(box(0.12, 0.26, 0.04, mat(isBass ? '#d9b47e' : body, { rough: 0.5 }), 0.02), 0.02, 0.76 + neckL + 0.12, 0))
  for (let k = 0; k < (isBass ? 4 : 6); k++) {
    const str = cyl(0.002, 0.002, neckL + 0.55, mat('#e8e4ec', { metal: 0.9 }), 4)
    str.position.set(-0.024 + k * (0.048 / (isBass ? 3 : 5)), 0.5 + neckL / 2 + 0.12, 0.05)
    str.userData.string = true
    g.add(str)
  }
  // la guitare repose, inclinée, sur un stand en A : berceau en bas, fourche au manche
  const tilt = new THREE.Group()
  tilt.add(...g.children.splice(0))
  tilt.position.set(0, 0.2, 0)
  tilt.rotation.x = -0.16
  g.add(tilt)
  const metal = mat('#1c1922', { rough: 0.4, metal: 0.45 })
  const foam = mat('#3b3445', { rough: 0.95 })
  const yokeY = 0.76 + neckL * 0.55
  // montant + fourche (suivent l'inclinaison)
  tilt.add(rod(new THREE.Vector3(0, -0.12, -0.13), new THREE.Vector3(0, yokeY, -0.13), 0.016, metal))
  tilt.add(rod(new THREE.Vector3(0, yokeY, -0.13), new THREE.Vector3(0, yokeY, -0.07), 0.016, metal))
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 8, 18, Math.PI), foam)
  yoke.rotation.x = -Math.PI / 2
  yoke.position.set(0, yokeY, -0.01)
  tilt.add(yoke)
  // berceau sous le corps
  for (const x of [-0.15, 0.15]) {
    tilt.add(rod(new THREE.Vector3(0, -0.08, -0.13), new THREE.Vector3(x, -0.03, 0.02), 0.014, metal))
    tilt.add(rod(new THREE.Vector3(x, -0.03, 0.02), new THREE.Vector3(x, -0.03, 0.1), 0.02, foam))
    tilt.add(rod(new THREE.Vector3(x, -0.03, 0.1), new THREE.Vector3(x, 0.05, 0.11), 0.018, foam))
  }
  // trois pieds au sol
  const hub = new THREE.Vector3(0, 0.1, -0.12)
  for (const [x, z] of [
    [-0.3, -0.32],
    [0.3, -0.32],
    [0, 0.26],
  ]) {
    g.add(rod(hub, new THREE.Vector3(x, 0.015, z), 0.014, metal))
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), foam), x, 0.015, z))
  }
  g.add(at(blob(0.9, 0.8), 0, 0, -0.05))
  return g
}

/** Un tube entre deux points. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, material: THREE.Material) {
  const len = a.distanceTo(b)
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), material)
  m.position.copy(a).add(b).multiplyScalar(0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  m.castShadow = true
  return m
}

// ---------- L'arbre à chat et Moustache ----------
export interface Cat {
  group: THREE.Group
  body: THREE.Object3D
  /** La tête : son orientation de repos est dans userData.rest (on y ajoute les mouvements, sans dériver). */
  head: THREE.Object3D
  /** Les touffes de la queue, de la base au bout (userData.base = position de repos). */
  tail: THREE.Object3D[]
  ears: THREE.Object3D[]
  /** Les paupières : scale.y ≈ 0.15 ouvertes, 1 fermées. */
  lids: THREE.Object3D[]
}

/** Pelage de Moustache : angora à poil long, noir et blanc. */
const FUR = '#f5efe6'
const FUR_BLACK = '#1d1a22'

function buildCatTree(root: THREE.Group): Cat {
  const tree = new THREE.Group()
  const plush = mat('#cdbfd8', { rough: 1 })
  const plushDark = mat('#b3a3c2', { rough: 1 })
  const sisal = mat('#ffffff', { map: T.sisalTexture(), rough: 1 })

  tree.add(at(box(1.35, 0.12, 1.35, plush, 0.05), 0, 0.06, 0))
  const post = (x: number, z: number, h: number) => {
    const p = cyl(0.1, 0.1, h, sisal, 20)
    p.position.set(x, h / 2 + 0.1, z)
    tree.add(p)
  }
  post(0.35, 0.35, 1.1)
  post(-0.38, 0.32, 1.7)
  post(0.32, -0.38, 2.25)
  // niche cubique avec son trou
  tree.add(at(box(0.72, 0.62, 0.72, plush, 0.08), -0.25, 0.43, -0.25))
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), mat('#2a2032', { rough: 1 }))
  hole.position.set(-0.25, 0.43, 0.115)
  tree.add(hole)
  // plateformes
  tree.add(at(box(0.75, 0.08, 0.6, plushDark, 0.04), 0.35, 1.24, 0.3))
  tree.add(at(box(0.6, 0.08, 0.6, plushDark, 0.04), -0.38, 1.84, 0.3))
  // panier tout en haut
  const bedY = 2.4
  tree.add(at(cyl(0.42, 0.38, 0.1, plushDark, 32), 0.32, bedY, -0.38))
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 10, 32), plush)
  rim.rotation.x = Math.PI / 2
  rim.position.set(0.32, bedY + 0.07, -0.38)
  rim.castShadow = true
  tree.add(rim)
  // pompon qui pend
  const string = cyl(0.004, 0.004, 0.45, mat('#e8e2ea'), 4)
  string.position.set(0.55, 0.97, 0.45)
  tree.add(string)
  tree.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), mat('#e07a35', { rough: 1 })), 0.55, 0.72, 0.45))
  tree.add(at(blob(1.9, 1.9), 0, 0, 0))

  // ----- Moustache : angora à poil long, « tuxedo » noir et blanc, assis dans son panier -----
  const fur = mat(FUR, { rough: 1 })
  const furBlack = mat(FUR_BLACK, { rough: 0.95 })
  // pelage bicolore peint par sommet
  const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  const cat = new THREE.Group()
  cat.userData = { kind: 'cat' }
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

  const body = new THREE.Group()
  // les cuisses, bien rondes, sous le poil
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(fluffy(0.16, 0.055, 20 + side, (v) => v.y > -0.35 && v.z < 0.55), coat)
    haunch.scale.set(0.9, 0.95, 1.15)
    haunch.position.set(side * 0.13, 0.15, -0.07)
    body.add(haunch)
  }
  // le buste, un peu penché en arrière : dos noir, poitrail blanc
  const torso = new THREE.Mesh(fluffy(0.2, 0.06, 1, (v) => v.z < 0.3 && !(v.y < -0.55)), coat)
  torso.scale.set(1.0, 1.35, 0.95)
  torso.position.set(0, 0.32, 0.0)
  torso.rotation.x = -0.18
  body.add(torso)
  // le jabot, long et blanc
  const ruff = new THREE.Mesh(fluffy(0.15, 0.085, 2), fur)
  ruff.scale.set(1.25, 1.2, 0.85)
  ruff.position.set(0, 0.44, 0.13)
  body.add(ruff)
  // pattes avant blanches, bien posées, et leurs « chaussons »
  for (const side of [-1, 1]) {
    body.add(rod(V(side * 0.075, 0.36, 0.12), V(side * 0.07, 0.05, 0.19), 0.046, fur))
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), fur)
    paw.scale.set(0.95, 0.55, 1.3)
    paw.position.set(side * 0.07, 0.03, 0.22)
    body.add(paw)
  }
  cat.add(body)

  // la collerette de lion autour du cou
  const mane = new THREE.Mesh(fluffy(0.17, 0.09, 4, (v) => v.z < 0.2 && v.y > -0.2), coat)
  mane.scale.set(1.35, 0.75, 1.05)
  mane.position.set(0, 0.6, 0.05)
  cat.add(mane)

  // la tête
  const head = new THREE.Group()
  // masque noir sur le haut et autour des yeux, liseré blanc qui s'élargit vers le museau
  const skull = new THREE.Mesh(
    fluffy(0.14, 0.05, 3, (v) => v.y > -0.12 && !(v.z > 0.5 && Math.abs(v.x) < 0.12 + Math.max(0, 0.3 - v.y) * 0.8)),
    coat,
  )
  skull.scale.set(1.18, 1.0, 1.0)
  head.add(skull)
  // joues touffues (poil long) et menton blancs
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(fluffy(0.075, 0.1, 7 + side, (v) => v.y > 0.3 && v.x * side > 0.3), coat)
    cheek.position.set(side * 0.115, -0.05, 0.03)
    head.add(cheek)
  }
  // le museau : deux coussinets de moustaches, le menton, la truffe rose
  for (const side of [-1, 1]) head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 10), fur), side * 0.032, -0.055, 0.118))
  head.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), fur), 0, -0.088, 0.1))
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.022, 3), mat('#e48c98', { rough: 0.6 }))
  nose.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI)
  nose.position.set(0, -0.025, 0.146)
  head.add(nose)
  // les yeux en amande, vert-jaune, pupille fendue, reflet ; paupières noires qui clignent
  const lids: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    const eye = new THREE.Group()
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.034, 18, 12), mat('#c9d84a', { emissive: '#9db32c', emissiveIntensity: 0.45, rough: 0.15 }))
    iris.scale.set(1.25, 0.82, 0.45)
    eye.add(iris)
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 8), mat('#0b0a0d', { rough: 0.2 }))
    pupil.scale.set(0.22, 0.78, 0.3)
    pupil.position.z = 0.008
    eye.add(pupil)
    eye.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 })), side * -0.01, 0.011, 0.016))
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.037, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), furBlack)
    lid.scale.set(1.25, 0.15, 0.6)
    lid.position.set(0, 0.004, 0.002)
    eye.add(lid)
    lids.push(lid)
    eye.position.set(side * 0.058, 0.02, 0.132)
    eye.rotation.set(0, side * 0.32, side * -0.2) // en amande, légèrement en biais
    head.add(eye)
  }
  // de grandes oreilles noires, intérieur rose et poils blancs, plumets de lynx
  const ears: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    const ear = new THREE.Group()
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 14), furBlack)
    outer.scale.z = 0.55
    outer.position.y = 0.075
    ear.add(outer)
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.11, 10), mat('#e9aab4', { rough: 1 }))
    inner.scale.z = 0.4
    inner.position.set(0, 0.06, 0.02)
    ear.add(inner)
    for (const dx of [-0.012, 0.012]) ear.add(rod(V(dx, 0.02, 0.03), V(dx * 2.5, 0.1, 0.034), 0.004, fur))
    ear.add(rod(V(0, 0.15, 0), V(side * 0.012, 0.215, -0.005), 0.005, furBlack))
    ear.position.set(side * 0.088, 0.1, -0.015)
    ear.rotation.set(-0.12, side * -0.2, side * -0.3)
    head.add(ear)
    ears.push(ear)
  }
  // les moustaches de Moustache : longues, blanches, en éventail
  const whisker = mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 })
  for (const side of [-1, 1])
    for (let k = 0; k < 4; k++)
      head.add(rod(V(side * 0.045, -0.052 - k * 0.006, 0.13), V(side * (0.27 - k * 0.01), -0.01 - k * 0.04, 0.1 - k * 0.012), 0.0022, whisker))
  head.position.set(0, 0.74, 0.08)
  head.userData.rest = { x: 0.05, y: 0, z: 0 }
  cat.add(head)

  // la queue en panache, enroulée autour des pattes, sur le coussin
  const tail: THREE.Object3D[] = []
  const tailCurve = new THREE.CatmullRomCurve3([V(0.12, 0.1, -0.2), V(0.27, 0.07, -0.06), V(0.27, 0.06, 0.12), V(0.15, 0.06, 0.26), V(-0.02, 0.07, 0.31), V(-0.16, 0.1, 0.27)])
  const n = 11
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const puff = new THREE.Mesh(fluffy(1, 0.13, 30 + i), i >= n - 2 ? fur : furBlack)
    const r = 0.06 + Math.sin(t * Math.PI * 0.85) * 0.035
    puff.scale.set(r, r * 0.85, r)
    puff.position.copy(tailCurve.getPoint(t))
    puff.userData.base = puff.position.clone()
    cat.add(puff)
    tail.push(puff)
  }

  cat.position.set(0.32, bedY + 0.05, -0.38)
  cat.rotation.y = 0.2
  cat.traverse((o) => (o.castShadow = true))
  tree.add(cat)

  // contre le mur W, au nord du bureau en bois : il ne cache aucune pochette depuis la vue d'accueil
  tree.position.set(-S + 0.7, 0, -2.75)
  root.add(tree)
  return { group: cat, body, head, tail, ears, lids }
}

/** Sphère « poil long » : surface bosselée, mèches qui tombent vers le bas, ombrage lisse. */
function fluffy(radius: number, amp: number, seed: number, isBlack?: (dir: THREE.Vector3) => boolean) {
  let geo: THREE.BufferGeometry = new THREE.IcosahedronGeometry(radius, 4)
  geo.deleteAttribute('normal')
  geo.deleteAttribute('uv')
  geo = mergeVertices(geo)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const colors = isBlack ? new Float32Array(pos.count * 3) : null
  const white = new THREE.Color(FUR).convertSRGBToLinear()
  const black = new THREE.Color(FUR_BLACK).convertSRGBToLinear()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize()
    if (colors) (isBlack!(v) ? black : white).toArray(colors, i * 3)
    const n =
      Math.sin(v.x * 9 + seed) * Math.sin(v.y * 7 + seed * 1.7) * Math.sin(v.z * 8 + seed * 0.3) +
      0.5 * Math.sin(v.x * 17 + v.z * 13 + seed * 2.1)
    // les mèches pendent : plus de volume sur le bas et les côtés
    const droop = 1 + amp * 0.6 * Math.max(0, -v.y) + amp * 0.3 * (1 - Math.abs(v.y))
    v.multiplyScalar(radius * (1 + amp * n) * droop)
    if (v.y < 0) v.y *= 1 + amp * 0.5
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

// ---------- Bureau dev : micro, casque, téléphones, Mac ----------

/** Micro de podcast sur bras articulé : pince, deux segments à ressorts, suspension, câble. */
function makeMicArm() {
  const g = new THREE.Group()
  const black = mat('#18151d', { rough: 0.35, metal: 0.4 })
  const matte = mat('#232028', { rough: 0.7 })
  const spring = mat('#8e8a96', { metal: 0.8, rough: 0.3 })
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

  // pince serrée sur la tranche droite du bureau (bord en x = -1.35)
  const cz = -0.05
  g.add(at(box(0.16, 0.04, 0.15, black, 0.01), -1.32, 1.26, cz))
  g.add(at(box(0.03, 0.22, 0.15, black, 0.01), -1.415, 1.16, cz))
  g.add(at(box(0.13, 0.04, 0.15, black, 0.01), -1.34, 1.06, cz))
  g.add(rod(V(-1.3, 0.97, cz), V(-1.3, 1.06, cz), 0.012, spring))
  g.add(at(cyl(0.035, 0.035, 0.012, black, 16), -1.3, 0.965, cz))
  // pivot
  g.add(at(cyl(0.035, 0.04, 0.2, black, 16), -1.32, 1.38, cz))

  // le bras monte sur le côté, à l'extérieur de l'écran, puis revient devant la bouche
  const p0 = V(-1.32, 1.48, cz)
  const p1 = V(-1.66, 1.95, -0.42)
  const p2 = V(-1.18, 1.8, -0.74)
  // deux bras parallèles + ressorts, sur chaque segment
  const segment = (a: THREE.Vector3, b: THREE.Vector3) => {
    for (const dx of [-0.022, 0.022]) g.add(rod(a.clone().setX(a.x + dx), b.clone().setX(b.x + dx), 0.011, black))
    const dir = b.clone().sub(a)
    const s0 = a.clone().addScaledVector(dir, 0.15).setY(a.y + dir.y * 0.15 + 0.045)
    const s1 = a.clone().addScaledVector(dir, 0.55).setY(a.y + dir.y * 0.55 + 0.045)
    g.add(rod(s0, s1, 0.016, spring))
    // spires du ressort
    for (let k = 0; k <= 10; k++) {
      const c = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 4, 10), spring)
      c.position.lerpVectors(s0, s1, k / 10)
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s1.clone().sub(s0).normalize())
      g.add(c)
    }
  }
  segment(p0, p1)
  segment(p1, p2)
  // articulations
  for (const p of [p0, p1, p2]) {
    const j = cyl(0.03, 0.03, 0.08, black, 14)
    j.rotation.z = Math.PI / 2
    j.position.copy(p)
    g.add(j)
  }

  // suspension + micro, orienté vers la bouche
  const head = new THREE.Group()
  head.add(rod(V(0, 0, 0), V(0, -0.12, 0), 0.012, black))
  const ringMat = mat('#1a1720', { rough: 0.5 })
  for (const y of [-0.2, -0.36]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 24), ringMat)
    r.rotation.x = Math.PI / 2
    r.position.y = y
    head.add(r)
  }
  head.add(rod(V(0.085, -0.12, 0), V(0.085, -0.36, 0), 0.006, ringMat))
  head.add(rod(V(-0.085, -0.12, 0), V(-0.085, -0.36, 0), 0.006, ringMat))
  head.add(rod(V(-0.085, -0.12, 0), V(0.085, -0.12, 0), 0.006, ringMat))
  // élastiques croisés
  const band = mat('#2b2733', { rough: 1 })
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2
    head.add(rod(V(Math.cos(a) * 0.085, -0.2, Math.sin(a) * 0.085), V(Math.cos(a) * 0.05, -0.27, Math.sin(a) * 0.05), 0.003, band))
  }
  // corps du micro
  const mic = new THREE.Group()
  mic.add(at(cyl(0.05, 0.046, 0.3, matte, 24), 0, 0, 0))
  const grille = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.12, 24, 1, true), mat('#4a4652', { metal: 0.7, rough: 0.35 }))
  grille.position.y = 0.2
  mic.add(grille)
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#4a4652', { metal: 0.7, rough: 0.35 }))
  cap.position.y = 0.26
  mic.add(cap)
  for (let k = 0; k < 4; k++) mic.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.0025, 4, 24), matte), 0, 0.15 + k * 0.03, 0).rotateX(Math.PI / 2))
  mic.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 24), mat('#d9a441', { metal: 0.9, rough: 0.25 })), 0, 0.142, 0).rotateX(Math.PI / 2))
  mic.add(at(cyl(0.02, 0.02, 0.04, mat('#c9c4d0', { metal: 0.8 }), 12), 0, -0.17, 0))
  mic.position.y = -0.28
  head.add(mic)
  head.position.copy(p2)
  head.rotation.set(-0.45, 0, -0.25)
  head.traverse((o) => (o.castShadow = true))
  g.add(head)

  // câble XLR qui redescend le long du bras
  g.updateMatrixWorld(true)
  const plug = new THREE.Vector3(0, -0.19, 0)
  mic.localToWorld(plug)
  g.worldToLocal(plug)
  const curve = new THREE.CatmullRomCurve3([plug, V(-1.2, 1.6, -0.62), p2.clone().add(V(-0.06, -0.08, 0.02)), p1.clone().add(V(-0.03, -0.08, 0)), p0.clone().add(V(-0.06, -0.1, 0)), V(-1.45, 1.1, cz), V(-1.42, 0.4, 0.15)])
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.008, 6), mat('#141218', { rough: 0.6 }))
  g.add(cable)
  return g
}

/** Casque fermé posé debout sur ses oreillettes. */
function makeHeadphones() {
  const g = new THREE.Group()
  const shell = mat('#1d1a22', { rough: 0.4, metal: 0.2 })
  const pad = mat('#2b2632', { rough: 0.95 })
  const metal = mat('#b9b4c2', { metal: 0.85, rough: 0.25 })
  const R = 0.18
  const band = new THREE.Mesh(new THREE.TorusGeometry(R, 0.016, 10, 40, Math.PI), metal)
  band.position.y = 0.12
  g.add(band)
  const cushion = new THREE.Mesh(new THREE.TorusGeometry(R - 0.018, 0.022, 10, 40, Math.PI * 0.62), pad)
  cushion.position.y = 0.12
  cushion.rotation.z = Math.PI * 0.19
  cushion.scale.z = 1.4
  g.add(cushion)
  for (const side of [-1, 1]) {
    // fourche
    g.add(rod(new THREE.Vector3(side * R, 0.12, 0), new THREE.Vector3(side * R, 0.08, 0), 0.01, metal))
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 20, Math.PI), metal)
    yoke.rotation.set(0, Math.PI / 2, Math.PI)
    yoke.position.set(side * R, 0.09, 0)
    g.add(yoke)
    // coque + coussinet
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 28), shell)
    cup.rotation.z = Math.PI / 2
    cup.scale.set(1, 1, 1.2)
    cup.position.set(side * (R + 0.005), 0.085, 0)
    g.add(cup)
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.028, 10, 28), pad)
    ear.rotation.y = Math.PI / 2
    ear.scale.set(1, 1.2, 1)
    ear.position.set(side * (R - 0.035), 0.085, 0)
    g.add(ear)
    // logo
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), metal)
    logo.rotation.y = side * Math.PI / 2
    logo.position.set(side * (R + 0.032), 0.085, 0)
    g.add(logo)
  }
  g.traverse((o) => (o.castShadow = true))
  g.add(at(blob(0.6, 0.35, 0.35), 0, -0.235, 0))
  return g
}

/** Support à trois emplacements, avec les trois téléphones de test allumés. */
function makePhoneStand() {
  const g = new THREE.Group()
  const alu = mat('#c9c6cf', { metal: 0.75, rough: 0.3 })
  g.add(at(box(0.5, 0.025, 0.16, alu, 0.01), 0, 0.012, 0))
  const phones: [string, number][] = [
    ['#1b1a20', 280],
    ['#f1eef4', 20],
    ['#5b4a8a', 190],
  ]
  phones.forEach(([body, hue], i) => {
    const x = -0.17 + i * 0.17
    // berceau incliné
    const back = box(0.05, 0.12, 0.012, alu, 0.004)
    back.position.set(x, 0.07, 0.045)
    back.rotation.x = -0.3
    g.add(back)
    g.add(at(box(0.13, 0.02, 0.025, alu, 0.006), x, 0.035, -0.035))
    const phone = new THREE.Group()
    phone.add(box(0.11, 0.23, 0.012, mat(body, { rough: 0.3, metal: 0.3 }), 0.012))
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.21), new THREE.MeshBasicMaterial({ map: T.phoneScreenTexture(hue, i), toneMapped: false }))
    screen.position.z = -0.0065
    screen.rotation.y = Math.PI
    phone.add(screen)
    phone.position.set(x, 0.16, 0.02)
    phone.rotation.x = -0.3
    g.add(phone)
  })
  g.traverse((o) => (o.castShadow = true))
  return g
}

/** MacBook ouvert sur un support en aluminium. */
function makeMacOnStand() {
  const g = new THREE.Group()
  const alu = mat('#c4c2ca', { metal: 0.8, rough: 0.28 })
  const space = mat('#8e8c96', { metal: 0.7, rough: 0.3 })
  // support : deux flancs inclinés et un plateau
  for (const x of [-0.24, 0.24]) {
    const side = box(0.025, 0.16, 0.36, alu, 0.01)
    side.position.set(x, 0.08, 0.02)
    side.rotation.x = 0.25
    g.add(side)
  }
  const plate = new THREE.Group()
  plate.add(box(0.56, 0.012, 0.38, alu, 0.006))
  plate.add(at(box(0.56, 0.03, 0.012, alu, 0.004), 0, 0.02, -0.19))
  // le Mac
  const base = box(0.6, 0.018, 0.42, space, 0.012)
  base.position.y = 0.016
  plate.add(base)
  const kb = plane(0.5, 0.17, mat('#1b1a20', { rough: 0.8 }))
  kb.rotation.x = -Math.PI / 2
  kb.position.set(0, 0.026, -0.02)
  plate.add(kb)
  const lid = new THREE.Group()
  lid.add(at(box(0.6, 0.4, 0.01, space, 0.01), 0, 0.2, 0))
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshBasicMaterial({ map: T.macScreenTexture(), toneMapped: false }))
  scr.position.set(0, 0.2, -0.006)
  scr.rotation.y = Math.PI
  lid.add(scr)
  lid.position.set(0, 0.025, 0.2)
  lid.rotation.x = 0.28
  plate.add(lid)
  plate.position.set(0, 0.18, 0.02)
  plate.rotation.x = -0.25
  g.add(plate)
  g.traverse((o) => (o.castShadow = true))
  g.add(at(blob(0.8, 0.6), 0, 0.002, 0.05))
  return g
}

/** Le Gwenn-ha-Du, légèrement ondulé, punaisé au mur. */
function makeFlag(x: number, y: number) {
  const w = 1.8
  const h = 1.2
  const geo = new THREE.PlaneGeometry(w, h, 24, 16)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i)
    const py = pos.getY(i)
    pos.setZ(i, 0.035 + Math.sin(px * 4.2 + py * 1.3) * 0.02 + Math.sin(px * 9) * 0.006)
  }
  geo.computeVertexNormals()
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: T.breizhFlagTexture(), roughness: 0.9, side: THREE.DoubleSide }))
  flag.receiveShadow = true
  const g = new THREE.Group()
  g.add(flag)
  for (const [px, py] of [
    [-w / 2 + 0.05, h / 2 - 0.05],
    [w / 2 - 0.05, h / 2 - 0.05],
  ])
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat('#e07a35', { rough: 0.4 })), px, py, 0.06))
  g.position.set(x, y, 0)
  return g
}

/** Interface audio : façade rouge, deux gros boutons de gain avec halo, vumètres. */
function makeAudioInterface() {
  const g = new THREE.Group()
  g.add(at(box(0.36, 0.09, 0.22, mat('#c3262d', { rough: 0.35, metal: 0.4 }), 0.02), 0, 0.045, 0))
  const face = -0.111
  const knob = mat('#1b1820', { rough: 0.4 })
  for (const x of [-0.1, 0.0]) {
    const k = cyl(0.025, 0.025, 0.02, knob, 20)
    k.rotation.x = Math.PI / 2
    k.position.set(x, 0.05, face - 0.008)
    g.add(k)
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 20), ownMat('#7dff7a', { emissive: '#7dff7a', emissiveIntensity: 0.9 }))
    halo.position.set(x, 0.05, face - 0.002)
    g.add(halo)
  }
  const big = cyl(0.035, 0.035, 0.025, mat('#d8d4dd', { metal: 0.8, rough: 0.25 }), 24)
  big.rotation.x = Math.PI / 2
  big.position.set(0.11, 0.05, face - 0.01)
  g.add(big)
  for (let i = 0; i < 4; i++)
    g.add(at(box(0.012, 0.008, 0.004, ownMat(i < 3 ? '#7dff7a' : '#ffb347', { emissive: i < 3 ? '#7dff7a' : '#ffb347', emissiveIntensity: 1.5 }), 0.001), 0.16, 0.02 + i * 0.015, face - 0.001))
  for (const x of [-0.13, -0.07]) {
    const jack = cyl(0.014, 0.014, 0.01, mat('#2a2730'), 12)
    jack.rotation.x = Math.PI / 2
    jack.position.set(x, 0.018, face - 0.004)
    g.add(jack)
  }
  g.traverse((o) => (o.castShadow = true))
  return g
}

/** Petite table de mixage argentée : tranches de boutons et faders. */
function makeMixer() {
  const g = new THREE.Group()
  const body = box(0.46, 0.05, 0.36, mat('#c9c6cf', { metal: 0.7, rough: 0.3 }), 0.015)
  body.position.y = 0.025
  body.rotation.x = 0.08
  g.add(body)
  const knob = mat('#25222b', { rough: 0.4 })
  const caps = ['#e07a35', '#3ee6e0', '#f1ebf4', '#e07a35']
  for (let c = 0; c < 4; c++) {
    const x = -0.16 + c * 0.1
    for (let r = 0; r < 3; r++) g.add(at(cyl(0.014, 0.014, 0.02, knob, 12), x, 0.062 - r * 0.005, 0.09 - r * 0.055))
    // fader
    g.add(at(box(0.006, 0.004, 0.11, mat('#141218'), 0.001), x, 0.047, -0.1))
    g.add(at(box(0.03, 0.02, 0.018, mat(caps[c], { rough: 0.5 }), 0.005), x, 0.057, -0.1 + ((c * 37) % 5) * 0.012 - 0.02))
  }
  g.traverse((o) => (o.castShadow = true))
  return g
}

/**
 * Clavier à touches en relief (instanciées). Avec `glow`, un rétroéclairage RGB
 * sous les touches, qui ne se voit qu'entre elles, comme sur un vrai clavier.
 */
function makeKeyboard(o: { width: number; depth: number; body: string; caps: string; glow: boolean; flat?: boolean }) {
  const group = new THREE.Group()
  const h = o.flat ? 0.025 : 0.035
  group.add(at(box(o.width, h, o.depth, mat(o.body, { rough: 0.45, metal: 0.2 }), 0.012), 0, h / 2, 0))
  let glow: THREE.MeshStandardMaterial | null = null
  if (o.glow) {
    glow = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffffff', emissiveMap: T.rgbStripTexture(), emissiveIntensity: 0.55, roughness: 1 })
    group.add(at(box(o.width - 0.04, 0.004, o.depth - 0.04, glow, 0.002), 0, h + 0.001, 0))
  }
  // 5 rangées de touches + la barre d'espace
  const pitch = (o.width - 0.05) / 15
  const cap = pitch * 0.82
  const capH = o.flat ? 0.012 : 0.022
  const rows = 5
  const rowPitch = (o.depth - 0.06) / (rows + 1)
  const keys: [number, number, number][] = [] // x, z, largeur
  for (let r = 0; r < rows; r++) {
    const z = -o.depth / 2 + 0.04 + r * rowPitch
    const stagger = [0, 0.25, 0.4, 0.6, 0.2][r] * pitch
    for (let c = 0; c < 15; c++) {
      const x = -o.width / 2 + 0.03 + stagger + c * pitch + pitch / 2
      if (x > o.width / 2 - 0.03) break
      keys.push([x, z, cap])
    }
  }
  const zSpace = -o.depth / 2 + 0.04 + rows * rowPitch
  keys.push([-0.05 * o.width, zSpace, pitch * 6.2])
  for (const dx of [-0.36, -0.28, 0.24, 0.32, 0.4]) keys.push([dx * o.width, zSpace, cap])
  const geo = new RoundedBoxGeometry(1, capH, 1, 2, 0.004)
  const capMat = mat(o.caps, { rough: 0.55 })
  const inst = new THREE.InstancedMesh(geo, capMat, keys.length)
  const m4 = new THREE.Matrix4()
  keys.forEach(([x, z, w], i) => {
    m4.compose(new THREE.Vector3(x, h + capH / 2 + 0.004, z), new THREE.Quaternion(), new THREE.Vector3(w, 1, cap * 0.95))
    inst.setMatrixAt(i, m4)
  })
  inst.castShadow = true
  inst.receiveShadow = true
  group.add(inst)
  return { group, glow }
}

/** Casquette New York bleu marine, accrochée par l'arrière : on voit la face avec le « NY ». */
function makeNyCap(x: number, y: number) {
  const g = new THREE.Group()
  const navy = mat('#1b2440', { rough: 0.85 })
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), navy)
  // le dôme : bombé vers nous (y local → z après rotation), un peu plus haut que profond
  crown.scale.set(1, 0.55, 0.8)
  crown.rotation.x = Math.PI / 2
  crown.castShadow = true
  g.add(crown)
  // le bouton sur le dessus et la visière
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), navy), 0, 0.15, 0.03))
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.018, 24, 1, false, Math.PI * 0.5, Math.PI), navy)
  brim.scale.set(1, 1, 0.75)
  brim.position.set(0, -0.16, 0.06)
  brim.rotation.x = 0.35
  brim.castShadow = true
  g.add(brim)
  // le « NY » brodé
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.17, 0.15),
    new THREE.MeshStandardMaterial({ map: T.nyLogoTexture(), transparent: true, roughness: 0.8 }),
  )
  logo.position.set(0, 0.0, 0.116)
  g.add(logo)
  g.add(at(cyl(0.008, 0.008, 0.06, mat('#c9c6cf', { metal: 0.8 }), 6), 0, 0.1, 0.03).rotateX(Math.PI / 2))
  g.position.set(x, y, 0.13)
  return g
}
