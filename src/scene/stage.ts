import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { updateTweens } from './helpers'
import type { Room } from './room'
import { WALL_OUTWARD, wallFacesCamera } from './walls'

// Le plateau : rendu, caméra orthographique isométrique, rotation à la main,
// murs qui se baissent côté caméra, sélection à la souris.

export interface Hit {
  object: THREE.Object3D
  kind: string
  data: Record<string, unknown>
  point: THREE.Vector3
}

export class Stage {
  renderer: THREE.WebGLRenderer
  scene = new THREE.Scene()
  camera: THREE.OrthographicCamera
  composer: EffectComposer
  bloom: UnrealBloomPass
  target = new THREE.Vector3(0, 1.6, 0)

  azimuth = -Math.PI / 4 // position de la caméra autour de la pièce
  azTarget = -Math.PI / 4
  elevation = 0.62
  elTarget = 0.62
  /** Zoom de la vue d'accueil : un peu plus large sur écran étroit pour voir toute la pièce. */
  homeZoom = innerWidth < innerHeight ? 1 : 1.1
  zoom = this.homeZoom
  zoomTarget = this.homeZoom
  velocity = 0
  frustum = 12.5
  autoSpin = 0
  /** Décalage de cadrage en pixels (quand un panneau couvre une partie de l'écran). */
  shift = { x: 0, y: 0 }
  shiftTarget = { x: 0, y: 0 }

  private ray = new THREE.Raycaster()
  private pointer = new THREE.Vector2()
  private dragging = false
  private moved = 0
  private lastX = 0
  private lastY = 0
  private pinch = 0
  private pointers = new Map<number, { x: number; y: number }>()
  gyro = { beta: 0, gamma: 0, active: false }

  onTick: ((t: number, dt: number) => void) | null = null
  onHover: ((hit: Hit | null, e: PointerEvent) => void) | null = null
  onClick: ((hit: Hit | null) => void) | null = null
  fps = 60

  constructor(
    public canvas: HTMLCanvasElement,
    public room: Room,
  ) {
    const mobile = matchMedia('(pointer: coarse)').matches
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2))
    this.renderer.shadowMap.enabled = !mobile // les ombres de contact suffisent sur téléphone
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 0.95
    this.renderer.outputColorSpace = THREE.SRGBColorSpace

    this.scene.background = null
    this.scene.add(room.root)

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    // bloom discret : seules les vraies sources (néon, guirlande) brillent un peu, sans halo baveux
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.25, 1.1)
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())

    if (mobile) this.frustum = 14
    this.resize()
    addEventListener('resize', () => this.resize())
    this.bindPointer()
  }

  resize() {
    const w = innerWidth
    const h = innerHeight
    const aspect = w / h
    // sur écran étroit, on cadre par la largeur pour garder toute la pièce
    const f = aspect < 1 ? 13.5 / aspect : this.frustum
    this.camera.left = (-f * aspect) / 2
    this.camera.right = (f * aspect) / 2
    this.camera.top = f / 2
    this.camera.bottom = -f / 2
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.composer.setSize(w, h)
    this.bloom.resolution.set(w / 2, h / 2)
    if (matchMedia('(pointer: coarse)').matches) this.bloom.resolution.set(w / 3, h / 3)
  }

  // ---------- Entrées ----------
  private bindPointer() {
    const c = this.canvas
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      this.dragging = true
      this.moved = 0
      this.lastX = e.clientX
      this.lastY = e.clientY
      this.velocity = 0
      this.autoSpin = 0
    })
    c.addEventListener('pointermove', (e) => {
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (this.pinch) this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * (d / this.pinch), 0.8, 2.4)
        this.pinch = d
        return
      }
      if (this.dragging) {
        const dx = e.clientX - this.lastX
        const dy = e.clientY - this.lastY
        this.moved += Math.abs(dx) + Math.abs(dy)
        if (this.moved > 4) {
          c.classList.add('dragging')
          const k = 0.0065 / this.zoom
          this.azTarget -= dx * k
          this.velocity = -dx * k
          this.elTarget = THREE.MathUtils.clamp(this.elTarget + dy * 0.004, 0.32, 0.95)
        }
        this.lastX = e.clientX
        this.lastY = e.clientY
      } else if (e.pointerType === 'mouse') {
        this.onHover?.(this.pick(e), e)
      }
    })
    const end = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId)
      if (this.pointers.size < 2) this.pinch = 0
      if (!this.dragging) return
      this.dragging = false
      c.classList.remove('dragging')
      if (this.moved <= 6) this.onClick?.(this.pick(e))
    }
    c.addEventListener('pointerup', end)
    c.addEventListener('pointercancel', end)
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * (e.deltaY > 0 ? 0.92 : 1.08), 0.8, 2.4)
      },
      { passive: false },
    )
  }

  pick(e: { clientX: number; clientY: number }): Hit | null {
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1)
    this.ray.setFromCamera(this.pointer, this.camera)
    const hits = this.ray.intersectObject(this.room.root, true)
    for (const h of hits) {
      // on ignore ce qui est caché (murs baissés)
      let o: THREE.Object3D | null = h.object
      let visible = true
      let found: THREE.Object3D | null = null
      while (o) {
        if (!o.visible) visible = false
        if (!found && o.userData.kind) found = o
        o = o.parent
      }
      if (!visible) continue
      if ((h.object as THREE.Mesh).material && ((h.object as THREE.Mesh).material as THREE.Material).opacity < 0.3) continue
      if (!found) return null // un objet inerte devant : on s'arrête là
      return { object: found, kind: found.userData.kind, data: found.userData, point: h.point }
    }
    return null
  }

  // ---------- Caméra ----------
  setView(azimuth: number, elevation = this.elTarget, zoom = this.zoomTarget) {
    // prend le chemin le plus court
    let d = azimuth - this.azTarget
    d = Math.atan2(Math.sin(d), Math.cos(d))
    this.azTarget += d
    this.elTarget = elevation
    this.zoomTarget = zoom
    this.velocity = 0
    this.autoSpin = 0
  }

  private updateCamera(dt: number) {
    if (!this.dragging) {
      this.azTarget += this.velocity
      this.velocity *= Math.pow(0.04, dt)
      this.azTarget += this.autoSpin * dt
    }
    const k = 1 - Math.pow(0.0006, dt)
    this.azimuth += (this.azTarget - this.azimuth) * k
    this.elevation += (this.elTarget - this.elevation) * k
    this.zoom += (this.zoomTarget - this.zoom) * k
    const az = this.azimuth + (this.gyro.active ? this.gyro.gamma * 0.012 : 0)
    const el = THREE.MathUtils.clamp(this.elevation + (this.gyro.active ? this.gyro.beta * 0.006 : 0), 0.3, 1)
    const r = 40
    this.camera.position.set(
      this.target.x + Math.sin(az) * Math.cos(el) * r,
      this.target.y + Math.sin(el) * r,
      this.target.z + Math.cos(az) * Math.cos(el) * r,
    )
    this.camera.zoom = this.zoom
    this.shift.x += (this.shiftTarget.x - this.shift.x) * k
    this.shift.y += (this.shiftTarget.y - this.shift.y) * k
    if (Math.abs(this.shift.x) + Math.abs(this.shift.y) > 0.5)
      this.camera.setViewOffset(innerWidth, innerHeight, this.shift.x, this.shift.y, innerWidth, innerHeight)
    else this.camera.clearViewOffset()
    this.camera.updateProjectionMatrix()
    this.camera.lookAt(this.target)
  }

  /** Les murs entre la caméra et la pièce se baissent (coupe façon maison de poupée). */
  private updateWalls(dt: number) {
    for (const w of this.room.walls) {
      const facing = wallFacesCamera(WALL_OUTWARD[w.id], this.azimuth)
      const target = facing ? 1 : 0
      w.lowered += (target - w.lowered) * (1 - Math.pow(0.002, dt))
      const s = 1 - w.lowered * 0.96
      w.group.scale.y = s
      const showDetails = w.lowered < 0.55
      for (let i = 0; i < w.group.children.length; i++) {
        const ch = w.group.children[i]
        // le mur lui-même et la plinthe restent (en muret), le reste disparaît
        if (i < (w.id === 'N' ? 5 : 2)) continue // le mur à fenêtre a 4 pans + la plinthe
        ch.visible = showDetails
      }
    }
  }

  // ---------- Boucle ----------
  private last = performance.now()
  private frames = 0
  private fpsT = 0
  private running = true

  start() {
    const loop = (now: number) => {
      requestAnimationFrame(loop)
      if (!this.running) return
      const dt = Math.min(0.05, (now - this.last) / 1000)
      this.last = now
      this.frames++
      this.fpsT += dt
      if (this.fpsT > 1) {
        this.fps = this.frames / this.fpsT
        this.frames = 0
        this.fpsT = 0
      }
      updateTweens(now)
      this.updateCamera(dt)
      this.updateWalls(dt)
      this.onTick?.(now / 1000, dt)
      this.composer.render()
    }
    requestAnimationFrame(loop)
    document.addEventListener('visibilitychange', () => {
      this.running = !document.hidden
      this.last = performance.now()
    })
  }

  pause(p: boolean) {
    this.running = !p
    this.last = performance.now()
  }
}
