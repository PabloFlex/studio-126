import './style.css'
import * as THREE from 'three'
import { PROJECTS, CONTACT, type Project } from './data/projects'
import { Audio, type DrumHit } from './audio'
import { buildRoom, type Room, type DrumId } from './scene/room'
import { Stage, type Hit } from './scene/stage'
import { drawCodeScreen, drawDawScreen, drawProjectScreen } from './scene/textures'
import { ease, lerp, tween, wait } from './scene/helpers'

// ---------------------------------------------------------------------------
// Éléments d'interface
// ---------------------------------------------------------------------------
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const body = document.body
const ui = {
  canvas: $<HTMLCanvasElement>('scene'),
  introText: $('intro-text'),
  introSkip: $('intro-skip'),
  sound: $<HTMLButtonElement>('btn-sound'),
  light: $<HTMLButtonElement>('btn-light'),
  hint: $('hint'),
  tooltip: $('tooltip'),
  toast: $('toast'),
  panel: $('panel'),
  panelClose: $('panel-close'),
  panelTerm: $('panel-term'),
  panelTitle: $('panel-title'),
  panelPitch: $('panel-pitch'),
  panelHighlights: $('panel-highlights'),
  panelLink: $<HTMLAnchorElement>('panel-link'),
  contact: $('contact'),
  contactClose: $('contact-close'),
  contactMail: $<HTMLAnchorElement>('contact-mail'),
  contactGh: $<HTMLAnchorElement>('contact-gh'),
}
ui.contactMail.href = `mailto:${CONTACT.email}`
ui.contactGh.href = CONTACT.github

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(pointer: coarse)').matches

let toastTimer = 0
function toast(msg: string, ms = 2800) {
  ui.toast.textContent = msg
  ui.toast.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => ui.toast.classList.remove('on'), ms)
}

// ---------------------------------------------------------------------------
// La lumière (tracklist) : la version sans 3D, toujours à un clic
// ---------------------------------------------------------------------------
let stage: Stage | null = null
function setLight(on: boolean) {
  body.classList.toggle('light-on', on)
  ui.light.setAttribute('aria-pressed', String(on))
  ui.light.querySelector('.label')!.textContent = on ? 'Éteindre la lumière' : 'Allumer la lumière'
  stage?.pause(on)
  if (on) closePanels()
}
ui.light.addEventListener('click', (e) => {
  if (!stage) return toast('Ta machine n’aime pas la 3D ce soir. Voilà la tracklist, c’est la même musique.')
  setLight(!body.classList.contains('light-on'))
  if ((e as MouseEvent).detail > 0) ui.light.blur()
})

function webglOk() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Son
// ---------------------------------------------------------------------------
const audio = new Audio()
let soundOn = false
try {
  soundOn = localStorage.getItem('126-son') === '1'
} catch {}
function setSound(on: boolean) {
  soundOn = on
  ui.sound.setAttribute('aria-pressed', String(on))
  ui.sound.querySelector('.label')!.textContent = on ? 'Couper le son' : 'Monter le son'
  if (on) audio.startMusic()
  else audio.stopMusic()
  try {
    localStorage.setItem('126-son', on ? '1' : '0')
  } catch {}
}
ui.sound.addEventListener('click', (e) => {
  setSound(!soundOn)
  // après un clic souris, on rend le focus à la pièce : Espace doit rester la grosse caisse
  if (e.detail > 0) ui.sound.blur()
})
// le son mémorisé ne peut démarrer qu'après un premier geste
if (soundOn) {
  soundOn = false
  addEventListener('pointerdown', () => setSound(true), { once: true })
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------
async function boot() {
  if (!webglOk()) {
    body.classList.remove('intro')
    setLight(true)
    toast('Ta machine n’aime pas la 3D ce soir. Voilà la tracklist, c’est la même musique.', 5000)
    return
  }
  // les textures de la pièce sont peintes avec les polices du site
  await Promise.race([
    Promise.all(
      ['24px "Instrument Serif"', 'italic 24px "Instrument Serif"', '24px "IBM Plex Mono"', '24px Caveat', '24px Shrikhand', '24px "Tilt Neon"'].map((f) =>
        document.fonts.load(f),
      ),
    ),
    wait(2.5),
  ])

  const room = buildRoom()
  stage = new Stage(ui.canvas, room)
  const s = stage
  wire(s, room)
  s.start()
  // accès de debug pour les tests navigateur (?debug)
  if (location.search.includes('debug')) Object.assign(window, { __126: { stage: s, room, THREE } })

  if (reducedMotion) {
    body.classList.remove('intro')
    for (const k of Object.keys(level) as (keyof typeof level)[]) if (k !== 'pulse') level[k] = 1
    setLight(true)
    return
  }
  await intro(s)
  const slug = location.pathname.match(/^\/piste\/([\w-]+)/)?.[1]
  const i = slug ? room.vinyls.findIndex((v) => v.project?.slug === slug) : -1
  if (i >= 0) playVinyl(i)
  // ça rame ? on propose la tracklist
  setTimeout(() => {
    if (s.fps < 20) toast('Ça rame un peu ici. La tracklist est en haut à droite : « Allumer la lumière ».', 5000)
  }, 2500)
}

// ---------------------------------------------------------------------------
// Niveaux de lumière (intro + ambiances du néon)
// ---------------------------------------------------------------------------
const AMBIANCES = [
  { name: 'violet et néon', violet: 1, neon: 1, amber: 1 },
  { name: 'tout ambre', violet: 0.3, neon: 0.55, amber: 1.7 },
  { name: 'tout violet', violet: 1.6, neon: 0.12, amber: 0.35 },
]
let ambiance = 0
const level = { fairy: 0, neon: 0, violet: 0, screens: 0, amber: 0, pulse: 0 }
let base: Record<string, number> = {}
let roomRef: Room

function captureBase(r: Room) {
  base = {
    hemi: r.lights.hemi.intensity,
    violet: r.lights.violet.intensity,
    vp0: r.lights.violetPoints[0].intensity,
    vp1: r.lights.violetPoints[1].intensity,
    neon: r.neon.light.intensity,
    neonE: (r.neon.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity,
    amber: r.lights.amber.intensity,
    amberGlow: r.lights.amberGlow.intensity,
    screen: r.lights.screen.intensity,
    fairyGlow: r.lights.fairyGlow.intensity,
  }
}

function applyLevels() {
  const r = roomRef
  const a = AMBIANCES[ambiance]
  const v = level.violet * a.violet * (1 + level.pulse * 0.35)
  r.lights.hemi.intensity = base.hemi * (0.25 + 0.75 * level.violet) * (0.6 + 0.4 * a.violet)
  r.lights.violet.intensity = base.violet * v
  r.lights.violetPoints[0].intensity = base.vp0 * v
  r.lights.violetPoints[1].intensity = base.vp1 * v
  r.neon.light.intensity = base.neon * level.neon * a.neon
  ;(r.neon.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = base.neonE * Math.max(0.15, level.neon * a.neon)
  r.lights.amber.intensity = base.amber * level.amber * a.amber
  r.lights.amberGlow.intensity = base.amberGlow * level.amber * a.amber
  r.lights.screen.intensity = base.screen * level.screens
  r.lights.fairyGlow.intensity = base.fairyGlow * level.fairy
  for (const m of r.keyboardRgb) m.emissiveIntensity = (m.userData.base ??= m.emissiveIntensity) * level.screens * (1 + level.pulse * 0.6)
}

async function intro(s: Stage) {
  const lines = ['> cd ~/studio-126', 'Bienvenue au Studio 126.']
  let skipped = false
  const skip = () => (skipped = true)
  ui.introSkip.addEventListener('click', skip, { once: true })
  addEventListener('keydown', skip, { once: true })
  s.azimuth = s.azTarget = -Math.PI / 4 + Math.PI * 0.9
  s.zoom = s.zoomTarget = 0.85
  s.pause(true) // pas de 3D pendant que le terminal tape : la frappe reste fluide, même sur un vieux téléphone

  for (const line of lines) {
    for (let i = 0; i <= line.length && !skipped; i++) {
      ui.introText.textContent = line.slice(0, i)
      await wait(0.045 + Math.random() * 0.04)
    }
    if (!skipped) await wait(0.45)
  }
  body.classList.remove('intro')
  s.pause(false)
  const spin = tween(skipped ? 1.2 : 3.6, (k) => {
    s.azimuth = s.azTarget = lerp(-Math.PI / 4 + Math.PI * 0.9, -Math.PI / 4, k)
    s.zoom = s.zoomTarget = lerp(0.85, s.homeZoom, k)
  }, ease.inOut)
  // la pièce s'allume source par source
  const steps: [keyof typeof level, number][] = [
    ['fairy', 0.5],
    ['neon', 0.6],
    ['violet', 0.8],
    ['amber', 0.6],
    ['screens', 0.5],
  ]
  for (const [k, d] of steps) {
    if (skipped) break
    const flicker = k === 'neon'
    await tween(d, (t) => {
      level[k] = flicker && t < 0.6 ? (Math.random() < 0.5 ? 0.15 : t) : t
    })
  }
  for (const [k] of steps) level[k] = 1
  await spin
  ui.hint.textContent = touch ? 'glisse pour tourner · touche un vinyle' : 'glisse pour tourner · clique un vinyle'
}

// ---------------------------------------------------------------------------
// Interactions
// ---------------------------------------------------------------------------
const DRUM_KEYS: Record<string, DrumId> = {
  Space: 'kick',
  KeyF: 'snare',
  KeyJ: 'hihat',
  KeyD: 'tom1',
  KeyK: 'tom2',
  KeyS: 'floortom',
  KeyL: 'crash',
  KeyG: 'ride',
}
const DRUM_LABEL: Record<DrumId, string> = {
  kick: 'grosse caisse · espace',
  snare: 'caisse claire · F',
  hihat: 'charleston · J',
  tom1: 'tom · D',
  tom2: 'tom · K',
  floortom: 'tom basse · S',
  crash: 'crash · L',
  ride: 'ride · G',
}

let playing: number | null = null
let busy = false
let hoverVinyl = -1
const wobble = new Map<THREE.Object3D, { v: number; a: number; axis: 'x' | 'z' | 'y'; base: number }>()
let ufoState: 'idle' | 'flying' | 'fleeing' = 'idle'
let ufoNext = 30
let ufoT = 0
let ufoSeen = 0
let gyroAsked = false
// Moustache
const CAT_LINES = [
  'Moustache ne se lève pas pour moins qu’une croquette.',
  'Moustache supervise le code. Il valide en silence.',
  'Ronron à 25 Hz. Moustache est d’accord avec ce commit.',
  'Moustache te tolère. C’est déjà beaucoup.',
]
let catClicks = 0
let catMood = 0
let catBlink = 3
let catEar = 5

function labelFor(h: Hit): string {
  switch (h.kind) {
    case 'vinyl': {
      const v = roomRef.vinyls[h.data.index as number]
      return v.project ? `${v.project.side} · ${v.project.title}` : 'ta pochette ici ?'
    }
    case 'drum':
      return DRUM_LABEL[h.data.id as DrumId]
    case 'bass':
      return 'basse · un riff ?'
    case 'guitar':
      return 'guitare · un riff ?'
    case 'midi':
      return 'clavier · joue, ça sonne juste'
    case 'neon':
      return 'néon · changer l’ambiance'
    case 'lamp':
      return 'lampe'
    case 'whiteboard':
      return 'tableau blanc · contact'
    case 'gameboy':
      return 'game boy · une partie ?'
    case 'ufo':
      return '?!'
    case 'plush':
      return '…'
    case 'cat':
      return 'Moustache · angora, ne pas déranger'
    default:
      return ''
  }
}

function wire(s: Stage, room: Room) {
  roomRef = room
  captureBase(room)
  applyLevels()

  s.onHover = (h, e) => {

    ui.canvas.classList.toggle('pointing', !!h)
    if (h) {
      ui.tooltip.textContent = labelFor(h)
      ui.tooltip.style.left = e.clientX + 'px'
      ui.tooltip.style.top = e.clientY + 'px'
      ui.tooltip.classList.add('on')
    } else ui.tooltip.classList.remove('on')
    const vi = h?.kind === 'vinyl' ? (h.data.index as number) : -1
    if (vi !== hoverVinyl) {
      if (hoverVinyl >= 0 && hoverVinyl !== playing) liftSleeve(hoverVinyl, 0)
      if (vi >= 0 && vi !== playing) liftSleeve(vi, 1)
      hoverVinyl = vi
    }
  }

  s.onClick = (h) => {
    askGyro()
    if (!h) return
    ui.tooltip.classList.remove('on')
    switch (h.kind) {
      case 'vinyl': {
        const i = h.data.index as number
        if (!room.vinyls[i].project) return openContact()
        if (playing === i) return
        playVinyl(i)
        break
      }
      case 'drum':
        hitDrum(h.data.id as DrumId)
        break
      case 'bass':
      case 'guitar': {
        audio.riff(h.kind === 'bass')
        shake(h.object.children.find((c) => c.type === 'Group') ?? h.object, 'z', 0.05)
        break
      }
      case 'midi': {
        const local = room.midi.worldToLocal(h.point.clone())
        const idx = Math.round((local.z + 0.33) / 0.05)
        audio.key(idx)
        const key = room.midi.children[1 + Math.max(0, Math.min(13, idx))]
        if (key) tween(0.18, (k) => (key.position.y = 0.04 - Math.sin(k * Math.PI) * 0.015))
        break
      }
      case 'neon':
        ambiance = (ambiance + 1) % AMBIANCES.length
        audio.click()
        toast(`Ambiance : ${AMBIANCES[ambiance].name}`, 1600)
        break
      case 'lamp': {
        const on = room.lamp.light.intensity > 0.1
        room.lamp.light.intensity = on ? 0 : 14
        room.lamp.bulb.emissiveIntensity = on ? 0 : 4
        audio.click()
        break
      }
      case 'whiteboard':
        openContact()
        break
      case 'gameboy':
        audio.jingle('square', [0, 7, 12, 16, 19, 24])
        toast('La cartouche est encore en cours de dev. Le high score t’attend bientôt.', 3200)
        break
      case 'ufo':
        if (ufoState === 'flying') {
          ufoState = 'fleeing'
          ufoSeen++
          audio.zap()
          toast(ufoSeen === 1 ? 'Ovni repéré. Personne ne va te croire.' : `Ovni repéré ×${ufoSeen}. Ils reviennent souvent, la nuit.`)
        }
        break
      case 'plush':
        tween(0.5, (k) => room.plush.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.25), ease.out)
        break
      case 'cat': {
        audio.meow()
        catMood = 1.2
        const head = room.cat.head
        const r0 = head.rotation.z
        tween(0.6, (k) => (head.rotation.z = r0 + Math.sin(k * Math.PI) * 0.35), ease.out)
        toast(CAT_LINES[catClicks++ % CAT_LINES.length], 2600)
        break
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (body.classList.contains('intro') || body.classList.contains('light-on')) return
    if ((e.target as HTMLElement).closest('a,button,input,textarea')) return
    if (e.code === 'Escape') return closePanels()
    const d = DRUM_KEYS[e.code]
    if (d && !e.repeat) {
      e.preventDefault()
      hitDrum(d)
    }
  })

  ui.panelClose.addEventListener('click', () => closePanels())
  ui.contactClose.addEventListener('click', () => closePanels())
  addEventListener('popstate', () => {
    const slug = location.pathname.match(/^\/piste\/([\w-]+)/)?.[1]
    const i = slug ? room.vinyls.findIndex((v) => v.project?.slug === slug) : -1
    if (i >= 0) playVinyl(i, false)
    else closePanels(false)
  })

  // sur mobile : l'inclinaison du téléphone fait pivoter la pièce
  if (touch) {
    addEventListener('deviceorientation', (e) => {
      if (e.beta == null || e.gamma == null) return
      s.gyro.active = true
      s.gyro.beta = THREE.MathUtils.clamp(e.beta - 45, -25, 25)
      s.gyro.gamma = THREE.MathUtils.clamp(e.gamma, -25, 25)
    })
  }

  audio.onStep = (step) => {
    if (step % 4 === 0) level.pulse = step % 16 === 0 ? 1 : 0.6
  }

  // ---------- Animation continue ----------
  const fairyColor = new THREE.Color()
  const steamPos = room.steam.geometry.attributes.position as THREE.BufferAttribute
  const seeds = room.steam.userData.seed as number[]
  let screenT = 0
  s.onTick = (t, dt) => {
    // pulsation sur le tempo
    level.pulse *= Math.pow(0.02, dt)
    applyLevels()

    // guirlande qui scintille doucement
    for (let i = 0; i < room.fairy.count; i++) {
      const tw = 0.75 + 0.25 * Math.sin(t * (1.3 + (i % 5) * 0.37) + i * 1.7)
      fairyColor.set('#ffcf7a').multiplyScalar(3 * tw * level.fairy)
      room.fairy.setColorAt(i, fairyColor)
    }
    room.fairy.instanceColor!.needsUpdate = true

    // néon qui respire
    room.neon.light.intensity *= 0.97 + 0.03 * Math.sin(t * 2.1)

    // vapeur de la théière
    for (let i = 0; i < seeds.length; i++) {
      const k = (t * 0.25 + seeds[i]) % 1
      steamPos.setXYZ(i, Math.sin(t + seeds[i] * 9) * 0.05 * k, k * 0.6, Math.cos(t * 0.7 + seeds[i] * 5) * 0.05 * k)
    }
    steamPos.needsUpdate = true
    ;(room.steam.material as THREE.PointsMaterial).opacity = 0.3

    // écrans
    screenT += dt
    if (screenT > 0.25) {
      screenT = 0
      if (playing === null) drawCodeScreen(room.screens.code, t)
      else drawProjectScreen(room.screens.code, room.vinyls[playing].project!, room.vinyls[playing].cover, t)
      drawDawScreen(room.screens.daw, t, audio.playing, audio.beat())
    }

    // disque qui tourne
    if (playing !== null && !busy) room.vinyls[playing].disc.rotation.y -= dt * 3.5
    if (playing !== null) room.turntable.platter.rotation.y -= dt * 3.5

    // Moustache respire, balance sa queue, cligne des yeux, bouge une oreille
    {
      const c = room.cat
      c.body.scale.y = 1 + Math.sin(t * 1.6) * 0.018
      catMood = Math.max(0, catMood - dt)
      const amp = 0.1 + catMood * 0.25
      c.tail.forEach((seg, i) => (seg.rotation.z = Math.sin(t * (1.1 + catMood * 3) - i * 0.55) * amp))
      c.head.rotation.y = Math.sin(t * 0.23) * 0.35
      catBlink -= dt
      const closed = catBlink < 0.12
      for (const e of c.eyes) e.scale.y = closed ? 0.1 : e.userData.sy ?? (e.userData.sy = e.scale.y)
      if (catBlink < 0) catBlink = 3 + Math.random() * 4
      catEar -= dt
      const twitch = catEar < 0.15 ? Math.sin((catEar / 0.15) * Math.PI) * 0.4 : 0
      c.ears[1].rotation.x = twitch
      if (catEar < 0) catEar = 4 + Math.random() * 7
    }

    // ressorts (cymbales, guitares)
    for (const [o, w] of wobble) {
      w.v += (-w.a * 140 - w.v * 9) * dt
      w.a += w.v * dt
      o.rotation[w.axis] = w.base + w.a
      if (Math.abs(w.a) < 0.0005 && Math.abs(w.v) < 0.001) {
        o.rotation[w.axis] = w.base
        wobble.delete(o)
      }
    }

    // l'ovni passe derrière la fenêtre de temps en temps
    if (!reducedMotion) {
      ufoNext -= dt
      if (ufoState === 'idle' && ufoNext <= 0) {
        ufoState = 'flying'
        ufoT = 0
        room.ufo.visible = true
      }
      if (ufoState === 'flying') {
        ufoT += dt / 9
        room.ufo.position.set(6.2, 3.55 + Math.sin(ufoT * 30) * 0.08, lerp(-9, 9, ufoT))
        room.ufo.rotation.y += dt * 2
        if (ufoT >= 1) {
          room.ufo.visible = false
          ufoState = 'idle'
          ufoNext = 45 + Math.random() * 45
        }
      } else if (ufoState === 'fleeing') {
        room.ufo.position.y += dt * 9
        room.ufo.position.z += dt * 6
        room.ufo.rotation.y += dt * 12
        if (room.ufo.position.y > 14) {
          room.ufo.visible = false
          ufoState = 'idle'
          ufoNext = 45 + Math.random() * 45
          room.ufo.position.set(6.2, 3.55, -9)
        }
      }
    }
  }

  // première visite : on souffle l'astuce de la batterie
  setTimeout(() => {
    if (!body.classList.contains('light-on') && !touch) toast('La batterie est branchée. Espace pour la grosse caisse, F pour la caisse claire.', 4200)
  }, 14000)
}

function shake(o: THREE.Object3D, axis: 'x' | 'z' | 'y', amp: number) {
  const w = wobble.get(o)
  if (w) w.v += amp * 12
  else wobble.set(o, { v: amp * 12, a: 0, axis, base: o.rotation[axis] })
}

function hitDrum(id: DrumId) {
  audio.drum(id as DrumHit)
  const o = roomRef.drums.get(id)
  if (!o) return
  if (id === 'crash' || id === 'ride' || id === 'hihat') shake(o, 'x', 0.09)
  else {
    const y0 = (o.userData.y0 ??= o.position.y)
    tween(0.14, (k) => (o.position.y = y0 - Math.sin(k * Math.PI) * 0.035), (t) => t)
  }
  level.pulse = Math.max(level.pulse, 0.5)
  if (touch && 'vibrate' in navigator) navigator.vibrate(12)
}

function askGyro() {
  if (!touch || gyroAsked) return
  gyroAsked = true
  const DOE = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
  if (typeof DOE.requestPermission === 'function') {
    toast('Penche ton téléphone pour faire le tour de la pièce. Il faut juste me dire oui.', 3500)
    DOE.requestPermission().catch(() => {})
  }
}

// ---------------------------------------------------------------------------
// Les vinyles
// ---------------------------------------------------------------------------
function liftSleeve(i: number, k: number) {
  const v = roomRef.vinyls[i]
  const from = v.sleeve.position.z
  tween(0.25, (t) => (v.sleeve.position.z = lerp(from, v.home.z + k * 0.18, t)))
}

const VIEW_HOME = -Math.PI / 4
const VIEW_DESK = (-3 * Math.PI) / 4

async function playVinyl(i: number, push = true) {
  if (busy || !stage) return
  const s = stage
  const room = roomRef
  busy = true
  closeContact()
  if (playing !== null && playing !== i) await returnDisc(playing, true)
  const v = room.vinyls[i]
  const p = v.project!
  playing = i
  if (push) history.pushState({}, '', `/piste/${p.slug}`)
  document.title = `${p.title} · Studio 126`

  // 1. le disque sort de la pochette
  const start = new THREE.Vector3()
  v.sleeve.getWorldPosition(start)
  const disc = v.disc
  disc.position.copy(start)
  disc.rotation.set(Math.PI / 2, 0, 0)
  disc.scale.setScalar(1)
  disc.visible = true
  await tween(0.45, (k) => {
    disc.position.y = start.y + k * 0.75
    disc.position.z = start.z + 0.05 + k * 0.1
    v.sleeve.position.z = lerp(v.sleeve.position.z, v.home.z + 0.18, k)
  })

  // 2. il vole jusqu'à la platine, et la caméra se tourne vers le bureau
  s.setView(VIEW_DESK, 0.6, touch ? 1.15 : 1.3)
  const from = disc.position.clone()
  const to = new THREE.Vector3()
  room.turntable.platter.getWorldPosition(to)
  to.y += 0.035
  await tween(1.1, (k) => {
    disc.position.lerpVectors(from, to, k)
    disc.position.y += Math.sin(k * Math.PI) * 1.4
    disc.rotation.x = lerp(Math.PI / 2, 0, ease.inOut(k))
  }, ease.inOut)

  // 3. le saphir se pose
  await tween(0.5, (k) => (room.turntable.arm.rotation.y = lerp(0.5, 0.02, k)))
  audio.needle()
  if (touch && 'vibrate' in navigator) navigator.vibrate([10, 40, 10])
  audio.jingle(p.jingle.wave, p.jingle.notes)
  busy = false
  openPanel(p)
}

async function returnDisc(i: number, quick = false) {
  const room = roomRef
  const v = room.vinyls[i]
  const disc = v.disc
  await tween(quick ? 0.2 : 0.35, (k) => (room.turntable.arm.rotation.y = lerp(0.02, 0.5, k)))
  const from = disc.position.clone()
  const to = new THREE.Vector3()
  v.sleeve.getWorldPosition(to)
  to.y += 0.75
  const r0 = disc.rotation.y
  await tween(quick ? 0.6 : 0.9, (k) => {
    disc.position.lerpVectors(from, to, k)
    disc.position.y += Math.sin(k * Math.PI) * 1.2
    disc.rotation.x = lerp(0, Math.PI / 2, ease.inOut(k))
    disc.rotation.y = lerp(r0, 0, k)
  }, ease.inOut)
  const top = disc.position.y
  await tween(0.35, (k) => {
    disc.position.y = top - k * 0.75
    v.sleeve.position.z = lerp(v.home.z + 0.18, v.home.z, k)
  })
  disc.visible = false
}

function openPanel(p: Project) {
  ui.panelTitle.innerHTML = p.title.replace(/(\S+)$/, '<em>$1</em>')
  ui.panelPitch.textContent = p.pitch
  ui.panelHighlights.innerHTML = p.highlights.map((h) => `<li>${h}</li>`).join('')
  ui.panelLink.href = p.url
  ui.panel.classList.add('on')
  ui.panel.setAttribute('aria-hidden', 'false')
  frameForPanel(true)
  body.classList.add('panel-open')
  // le terminal tape les infos
  const lines = [
    `> play ${p.slug}.flac`,
    `  client ........ ${p.client}`,
    `  concept ....... ${p.concept}`,
    `  stack ......... ${p.stack.join(' · ').toLowerCase()}`,
    `  année ......... ${p.year}`,
    `  ▶ en ligne`,
  ]
  const full = lines.join('\n')
  const token = Symbol()
  ;(ui.panelTerm as unknown as { _t: symbol })._t = token
  const t0 = performance.now()
  const type = () => {
    if ((ui.panelTerm as unknown as { _t: symbol })._t !== token) return
    const n = reducedMotion ? full.length : Math.min(full.length, Math.floor((performance.now() - t0) / 6))
    ui.panelTerm.textContent = full.slice(0, n)
    if (n < full.length) requestAnimationFrame(type)
  }
  type()
  setTimeout(() => ui.panelClose.focus({ preventScroll: true }), 300)
}

async function closePanels(push = true) {
  closeContact()
  if (!ui.panel.classList.contains('on') && playing === null) return
  ui.panel.classList.remove('on')
  ui.panel.setAttribute('aria-hidden', 'true')
  body.classList.remove('panel-open')
  frameForPanel(false)
  document.title = 'Studio 126 · Dev créatif, codé la nuit'
  if (push && location.pathname !== '/') history.pushState({}, '', '/')
  if (playing === null || busy) return
  busy = true
  const i = playing
  stage?.setView(VIEW_HOME, 0.62, stage.homeZoom)
  await returnDisc(i)
  playing = null
  busy = false
}

function frameForPanel(open: boolean) {
  if (!stage) return
  const narrow = innerWidth <= 640
  stage.shiftTarget.x = open && !narrow ? Math.min(440, innerWidth) / 2 : 0
  stage.shiftTarget.y = open && narrow ? innerHeight * 0.26 : 0
}

function openContact() {
  ui.contact.classList.add('on')
  ui.contact.setAttribute('aria-hidden', 'false')
  frameForPanel(true)
  body.classList.add('panel-open')
  setTimeout(() => ui.contactMail.focus({ preventScroll: true }), 300)
}
function closeContact() {
  if (!ui.contact.classList.contains('on')) return
  ui.contact.classList.remove('on')
  ui.contact.setAttribute('aria-hidden', 'true')
  if (!ui.panel.classList.contains('on')) {
    body.classList.remove('panel-open')
    frameForPanel(false)
  }
}

// le hover sur la tracklist n'a pas besoin de la scène
void PROJECTS
boot()
