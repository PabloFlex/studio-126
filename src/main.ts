import './style.css'
import { track } from './analytics'
import { Pocket } from './game/pocket'
import * as THREE from 'three'
import { CONTACT, type Project } from './data/projects'
import { esc, specsHtml } from './data/tracklist'
import { Audio, type DrumHit } from './audio'
import { buildRoom, S, type Room, type DrumId } from './scene/room'
import { Stage, type Hit } from './scene/stage'
import { drawCodeScreen, drawPhotoScreen, drawProjectScreen } from './scene/textures'
import { ease, lerp, tween, wait } from './scene/helpers'
import { AMBIANCES, createStudioStore, slugFromPath, type Panel } from './state'

// L'état du site (disque en cours, fiche ouverte, son, lumière, ambiance…) vit dans un store zustand.
const store = createStudioStore()
const st = () => store.getState()
if (location.search.includes('debug')) Object.assign(window, { __126: { store } })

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
  sleeve: $('sleeve'),
  gatefold: document.querySelector<HTMLElement>('#sleeve .gatefold')!,
  sleeveCover: $<HTMLImageElement>('sleeve-cover'),
  sleeveCoverBlur: $<HTMLImageElement>('sleeve-cover-blur'),
  sleeveFrame: $<HTMLIFrameElement>('sleeve-frame'),
  sleevePreview: $<HTMLAnchorElement>('sleeve-preview'),
  sleeveUrl: $('sleeve-url'),
  sleeveSide: $('sleeve-side'),
  sleeveKind: $('sleeve-kind'),
  sleeveYear: $('sleeve-year'),
  sleeveTitle: $('sleeve-title'),
  sleevePitch: $('sleeve-pitch'),
  sleeveHighlights: $('sleeve-highlights'),
  sleeveStack: $('sleeve-stack'),
  sleeveNotes: $('sleeve-notes'),
  sleeveSpecs: $('sleeve-specs'),
  tabNotes: $<HTMLButtonElement>('tab-notes'),
  tabSpecs: $<HTMLButtonElement>('tab-specs'),
  sleeveCta: $<HTMLAnchorElement>('sleeve-cta'),
  sleeveClose: $('sleeve-close'),
  contact: $('contact'),
  contactClose: $('contact-close'),
  contactMail: $<HTMLAnchorElement>('contact-mail'),
  contactGh: $<HTMLAnchorElement>('contact-gh'),
}
ui.contactMail.href = `mailto:${CONTACT.email}`
ui.contactMail.addEventListener('click', () => track('Contact', { via: 'tableau blanc' }))
// les clics vers les sites des projets : depuis la pochette, l'aperçu ou la tracklist
addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('#sleeve-cta, #sleeve-preview, .track-link, .tracklist-contact a')
  if (!a) return
  if (a.classList.contains('track-link')) return track('Visite d’un site', { projet: a.closest('.track')!.id.replace('piste-', ''), depuis: 'tracklist' })
  if (a.href.startsWith('mailto:')) return track('Contact', { via: 'tracklist' })
  track('Visite d’un site', { projet: slugFromPath(location.pathname) ?? '?', depuis: a.id === 'sleeve-cta' ? 'bouton' : 'aperçu' })
})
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
function renderLight(on: boolean) {
  body.classList.toggle('light-on', on)
  ui.light.setAttribute('aria-pressed', String(on))
  ui.light.querySelector('.label')!.textContent = on ? 'Éteindre la lumière' : 'Allumer la lumière'
  stage?.pause(on)
}
function setLight(on: boolean) {
  if (on) closePanels(true, true)
  st().setLight(on)
}
ui.light.addEventListener('click', (e) => {
  if (!stage) return toast('Ta machine n’aime pas la 3D ce soir. Voilà la tracklist, c’est la même musique.')
  setLight(!st().light)
  track('Lumière', { allumée: st().light })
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
function renderSound(on: boolean) {
  ui.sound.setAttribute('aria-pressed', String(on))
  ui.sound.querySelector('.label')!.textContent = on ? 'Couper le son' : 'Monter le son'
  if (on) audio.startMusic()
  else audio.stopMusic()
  try {
    localStorage.setItem('126-son', on ? '1' : '0')
  } catch {}
}
ui.sound.addEventListener('click', (e) => {
  st().setSound(!st().sound)
  track('Son', { activé: st().sound })
  // après un clic souris, on rend le focus à la pièce : Espace doit rester la grosse caisse
  if (e.detail > 0) ui.sound.blur()
})
// le son mémorisé ne peut démarrer qu'après un premier geste
try {
  if (localStorage.getItem('126-son') === '1') addEventListener('pointerdown', () => st().setSound(true), { once: true })
} catch {}

// ---------------------------------------------------------------------------
// L'interface suit le store
// ---------------------------------------------------------------------------
// la fiche projet n'existe plus : un projet s'ouvre par la plongée (enterPortal / exitPortal)
function renderPanels(panel: Panel) {
  const contact = panel === 'contact'
  ui.contact.classList.toggle('on', contact)
  ui.contact.setAttribute('aria-hidden', String(!contact))
  body.classList.toggle('panel-open', contact || panel === 'project')
  frameForPanel(contact)
  if (contact) setTimeout(() => ui.contactMail.focus({ preventScroll: true }), 300)
}
store.subscribe((s, prev) => {
  if (s.panel !== prev.panel) renderPanels(s.panel)
  if (s.sound !== prev.sound) renderSound(s.sound)
  if (s.light !== prev.light) renderLight(s.light)
})

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------
async function boot() {
  if (!webglOk()) {
    body.classList.remove('intro')
    setLight(true)
    toast('Ta machine n’aime pas la 3D ce soir. Voilà la tracklist, c’est la même musique.', 5000)
    body.dataset.ready = '1'
    return
  }
  // les textures de la pièce sont peintes avec les polices du site
  await Promise.race([
    Promise.all(
      ['24px "Instrument Serif"', 'italic 24px "Instrument Serif"', '24px "IBM Plex Mono"', '24px Caveat', '24px Shrikhand', '400 24px Montserrat', '900 24px Montserrat', 'italic 800 24px Montserrat', '24px Monoton', '800 24px Unbounded', '8px "Press Start 2P"'].map((f) =>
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
  if (location.search.includes('debug')) Object.assign(window, { __126: { store, stage: s, room, THREE, Audio, pocket } })

  if (reducedMotion) {
    body.classList.remove('intro')
    for (const k of Object.keys(level) as (keyof typeof level)[]) if (k !== 'pulse') level[k] = 1
    setLight(true)
    body.dataset.ready = '1'
    return
  }
  await intro(s)
  const i = vinylForPath(room, location.pathname)
  if (i >= 0) playVinyl(i, false)
  // ça rame ? on propose la tracklist
  setTimeout(() => {
    if (s.fps < 20) toast('Ça rame un peu ici. La tracklist est en haut à droite : « Allumer la lumière ».', 5000)
  }, 2500)
}

// ---------------------------------------------------------------------------
// Niveaux de lumière (intro + ambiances du néon)
// ---------------------------------------------------------------------------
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
  const a = AMBIANCES[st().ambiance]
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
  body.dataset.ready = '1'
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

let hoverVinyl = -1
const wobble = new Map<THREE.Object3D, { v: number; a: number; axis: 'x' | 'z' | 'y'; base: number }>()
let ufoState: 'idle' | 'flying' | 'fleeing' = 'idle'
let ufoNext = 30
let ufoT = 0
let gyroAsked = false
// Moustache
let catMood = 0
let catBlink = 3
let catEar = 5
// inclinaison de tête au clic : un ressort autour de la position de repos (jamais de dérive)
const catTilt = { a: 0, v: 0 }
// la photo affichée sur l'écran de gauche du PC gamer
const photo = new Image()
photo.decoding = 'async'
photo.src = `${import.meta.env.BASE_URL}photos/ecran.jpg`
let catFocus: { target: THREE.Vector3; az: number; el: number; zoom: number } | null = null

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
      const { playing } = st()
      if (hoverVinyl >= 0 && hoverVinyl !== playing) liftSleeve(hoverVinyl, 0)
      if (vi >= 0 && vi !== playing) liftSleeve(vi, 1)
      hoverVinyl = vi
    }
  }

  s.onClick = (h) => {
    askGyro()
    // en focus sur Moustache, un clic ailleurs ramène la caméra
    if (catFocus && h?.kind !== 'cat') unfocusCat(s)
    if (!h) return
    ui.tooltip.classList.remove('on')
    switch (h.kind) {
      case 'vinyl': {
        const i = h.data.index as number
        if (!room.vinyls[i].project) return st().openContact()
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
        st().nextAmbiance()
        audio.click()
        toast(`Ambiance : ${AMBIANCES[st().ambiance].name}`, 1600)
        break
      case 'lamp': {
        const on = room.lamp.light.intensity > 0.1
        room.lamp.light.intensity = on ? 0 : (room.lamp.light.userData.on ??= 7)
        room.lamp.bulb.emissiveIntensity = on ? 0 : (room.lamp.bulb.userData.on ??= 1.6)
        audio.click()
        break
      }
      case 'whiteboard':
        st().openContact()
        break
      case 'gameboy':
        openPocket(s)
        break
      case 'ufo':
        if (ufoState === 'flying') {
          ufoState = 'fleeing'
          const seen = st().spotUfo()
          audio.zap()
          toast(seen === 1 ? 'Ovni repéré. Personne ne va te croire.' : `Ovni repéré ×${seen}. Ils reviennent souvent, la nuit.`)
        }
        break
      case 'plush':
        tween(0.5, (k) => room.plush.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.25), ease.out)
        break
      case 'cat': {
        audio.meow()
        catMood = 1.4
        catTilt.v += 4.5 // la tête se penche, puis revient d'elle-même
        catBlink = 0.11 // un clignement tout doux, signe de confiance
        focusCat(s)
        toast(st().petCat(), 2600)
        track('Moustache caressé')
        break
      }
    }
  }

  addEventListener('keydown', (e) => {
    if (body.classList.contains('intro') || st().light || st().panel === 'game') return
    if ((e.target as HTMLElement).closest('a,button,input,textarea')) return
    if (e.code === 'Escape') {
      if (catFocus && stage) unfocusCat(stage)
      return closePanels()
    }
    if (st().panel === 'project') return // pochette ouverte : pas de batterie au clavier
    const d = DRUM_KEYS[e.code]
    if (d && !e.repeat) {
      e.preventDefault()
      hitDrum(d)
    }
  })

  ui.sleeveClose.addEventListener('click', () => closePanels())
  ui.tabNotes.addEventListener('click', () => showTab('notes'))
  ui.tabSpecs.addEventListener('click', () => showTab('specs'))
  for (const t of [ui.tabNotes, ui.tabSpecs])
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      const next = t === ui.tabNotes ? ui.tabSpecs : ui.tabNotes
      showTab(next === ui.tabSpecs ? 'specs' : 'notes')
      next.focus()
    })
  ui.sleeve.querySelector('.sleeve-backdrop')!.addEventListener('click', () => closePanels())
  ui.sleeveFrame.addEventListener('load', () => {
    if (ui.sleeveFrame.src && ui.sleeveFrame.src !== 'about:blank') ui.sleeve.classList.add('loaded')
  })
  addEventListener('resize', () => st().panel === 'project' && fitPreview())
  ui.contactClose.addEventListener('click', () => st().closeContact())
  addEventListener('popstate', () => {
    const i = vinylForPath(room, location.pathname)
    if (i >= 0) playVinyl(i, false)
    else closePanels(false, true)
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
  let screenT = 0
  s.onTick = (t, dt) => {
    // pulsation sur le tempo
    level.pulse *= Math.pow(0.02, dt)
    applyLevels()

    // guirlande qui scintille doucement
    for (let i = 0; i < room.fairy.count; i++) {
      const tw = 0.75 + 0.25 * Math.sin(t * (1.3 + (i % 5) * 0.37) + i * 1.7)
      fairyColor.set('#ffcf7a').multiplyScalar(1.3 * tw * level.fairy)
      room.fairy.setColorAt(i, fairyColor)
    }
    room.fairy.instanceColor!.needsUpdate = true

    // néon qui respire
    room.neon.light.intensity *= 0.97 + 0.03 * Math.sin(t * 2.1)


    const { playing, busy } = st()
    // écrans
    screenT += dt
    if (screenT > 0.25) {
      screenT = 0
      if (playing === null) drawCodeScreen(room.screens.code, t)
      else drawProjectScreen(room.screens.code, room.vinyls[playing].project!, room.vinyls[playing].cover, t)
      drawPhotoScreen(room.screens.daw, photo, t, audio.playing, audio.beat())
    }

    // disque qui tourne
    if (playing !== null && !busy) room.vinyls[playing].disc.rotation.y -= dt * 3.5
    if (playing !== null) room.turntable.platter.rotation.y -= dt * 3.5

    // Moustache respire, balance le bout de sa queue, cligne des yeux, bouge une oreille
    {
      const c = room.cat
      c.body.scale.y = 1 + Math.sin(t * 1.6) * 0.016
      catMood = Math.max(0, catMood - dt)
      // le bout de la queue s'agite (plus vite quand on vient de le caresser)
      const speed = 1.2 + catMood * 3
      c.tail.forEach((puff, i) => {
        const k = Math.pow(i / (c.tail.length - 1), 2)
        const base = puff.userData.base as THREE.Vector3
        puff.position.set(base.x + Math.sin(t * speed - i * 0.6) * 0.02 * k * (1 + catMood), base.y + Math.max(0, Math.sin(t * speed * 0.7 - i * 0.5)) * 0.05 * k * (0.4 + catMood), base.z)
      })
      // la tête : un regard qui se promène doucement + le ressort du clic, autour de la position de repos
      catTilt.v += (-catTilt.a * 60 - catTilt.v * 7) * dt
      catTilt.a += catTilt.v * dt
      const rest = c.head.userData.rest as { x: number; y: number; z: number }
      c.head.rotation.set(rest.x + Math.sin(t * 0.31) * 0.04, rest.y + Math.sin(t * 0.23) * 0.3, rest.z + catTilt.a * 0.35)
      // clignement : les paupières descendent et remontent
      catBlink -= dt
      const blink = catBlink < 0.14 ? Math.sin((Math.max(0, catBlink) / 0.14) * Math.PI) : 0
      for (const lid of c.lids) lid.scale.y = 0.15 + blink * 0.95
      if (catBlink < 0) catBlink = 2.5 + Math.random() * 4
      // une oreille qui frémit de temps en temps
      catEar -= dt
      const twitch = catEar < 0.18 ? Math.sin((Math.max(0, catEar) / 0.18) * Math.PI) * 0.35 : 0
      c.ears[1].rotation.x = -0.12 + twitch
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
        room.ufo.position.set(lerp(-8, 8, ufoT), 3.55 + Math.sin(ufoT * 30) * 0.08, -S - 1.2)
        room.ufo.rotation.y += dt * 2
        if (ufoT >= 1) {
          room.ufo.visible = false
          ufoState = 'idle'
          ufoNext = 45 + Math.random() * 45
        }
      } else if (ufoState === 'fleeing') {
        room.ufo.position.y += dt * 9
        room.ufo.position.x += dt * 6
        room.ufo.rotation.y += dt * 12
        if (room.ufo.position.y > 14) {
          room.ufo.visible = false
          ufoState = 'idle'
          ufoNext = 45 + Math.random() * 45
          room.ufo.position.set(-8, 3.55, -S - 1.2)
        }
      }
    }
  }

  // première visite : on souffle l'astuce de la batterie
  setTimeout(() => {
    if (!st().light && st().panel === 'none' && !touch && !ui.toast.classList.contains('on')) toast('La batterie est branchée. Espace pour la grosse caisse, F pour la caisse claire.', 4200)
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

function vinylForPath(room: Room, pathname: string) {
  const slug = slugFromPath(pathname)
  return slug ? room.vinyls.findIndex((v) => v.project?.slug === slug) : -1
}

async function playVinyl(i: number, push = true) {
  if (!stage) return
  const v = roomRef.vinyls[i]
  const p = v.project
  if (!p) return
  const began = st().beginPlay(i)
  if (!began) return
  if (catFocus) unfocusCat(stage)
  if (began.previous !== null) await closeSleeve(roomRef.vinyls[began.previous])
  if (push) history.pushState({}, '', `/piste/${p.slug}`)
  document.title = `${p.title} · Studio 126`
  track('Pochette ouverte', { projet: p.slug })
  // la pochette se décroche du mur, vient au centre, le disque sort, elle s'ouvre
  await openSleeve(p, v)
  st().landed()
}

// ---------------------------------------------------------------------------
// La pochette ouverte : elle sort du mur, vient au centre et s'ouvre comme un
// album gatefold. À gauche l'aperçu du site en direct, à droite les notes de
// pochette et le bouton pour visiter le site.
// ---------------------------------------------------------------------------

/** Centre et taille à l'écran (px) de la pochette accrochée au mur. */
function sleeveOnWall(v: Room['vinyls'][number]) {
  const half = 0.525
  const pts = [
    [-half, -half],
    [half, -half],
    [-half, half],
    [half, half],
  ].map(([x, y]) => v.sleeve.localToWorld(new THREE.Vector3(x, y, 0.02)).project(stage!.camera))
  const xs = pts.map((p) => ((p.x + 1) / 2) * innerWidth)
  const ys = pts.map((p) => ((1 - p.y) / 2) * innerHeight)
  const w = Math.max(...xs) - Math.min(...xs)
  const h = Math.max(...ys) - Math.min(...ys)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, size: Math.max(w, h) }
}

/** Place la pochette fermée sur celle du mur (point de départ et d'arrivée du vol). */
function placeOnWall(v: Room['vinyls'][number]) {
  const narrow = matchMedia('(max-width: 640px)').matches
  const P = narrow ? ui.gatefold.offsetWidth : ui.gatefold.offsetHeight // taille d'un volet
  const r = sleeveOnWall(v)
  ui.gatefold.style.setProperty('--x', `${r.x - innerWidth / 2}px`)
  ui.gatefold.style.setProperty('--y', `${r.y - innerHeight / 2}px`)
  ui.gatefold.style.setProperty('--s', String(Math.max(0.05, r.size / P)))
}

function centerSleeve() {
  ui.gatefold.style.setProperty('--x', '0px')
  ui.gatefold.style.setProperty('--y', '0px')
  ui.gatefold.style.setProperty('--s', '1')
}

/** L'iframe est rendue à 1280 px de large puis réduite à la taille de la fenêtre d'aperçu. */
function fitPreview() {
  const view = ui.sleeve.querySelector<HTMLElement>('.browser-view')!
  const k = view.clientWidth / 1280
  if (!k) return
  ui.sleeveFrame.style.setProperty('--k', String(k))
  ui.sleeveFrame.style.setProperty('--fh', `${view.clientHeight / k}px`)
}

/** Les deux faces des notes de pochette : le projet, puis la fiche technique. */
function showTab(tab: 'notes' | 'specs') {
  const specs = tab === 'specs'
  ui.tabNotes.setAttribute('aria-selected', String(!specs))
  ui.tabSpecs.setAttribute('aria-selected', String(specs))
  ui.tabNotes.tabIndex = specs ? -1 : 0
  ui.tabSpecs.tabIndex = specs ? 0 : -1
  ui.sleeveNotes.hidden = specs
  ui.sleeveSpecs.hidden = !specs
  ui.sleeve.classList.toggle('specs', specs) // sur téléphone, la fiche prend toute la pochette
  ui.sleeve.querySelector('.liner-body')!.scrollTop = 0
}

function fillSleeve(p: Project, cover: THREE.Texture) {
  const img = (cover.image as HTMLCanvasElement).toDataURL('image/jpeg', 0.88)
  ui.sleeveCover.src = img
  ui.sleeveCoverBlur.src = img
  ui.sleeveSide.textContent = p.side
  ui.sleeveKind.textContent = p.kind
  ui.sleeveYear.textContent = String(p.year)
  ui.sleeveTitle.innerHTML = p.title.replace(/(\S+)$/, '<em>$1</em>')
  ui.sleevePitch.textContent = p.pitch
  ui.sleeveHighlights.innerHTML = p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')
  ui.sleeveStack.textContent = p.stack.join(' · ')
  ui.sleeveSpecs.innerHTML = specsHtml(p)
  showTab('notes')
  ui.sleeveCta.href = p.url
  ui.sleevePreview.href = p.url
  ui.sleeveUrl.textContent = new URL(p.url).host
  const accent = p.colors.accent === p.colors.ink && p.colors.bg !== '#f3f3f0' ? '#e07a35' : p.colors.accent
  ui.sleeve.style.setProperty('--accent', accent)
  ui.sleeve.classList.remove('loaded')
  ui.sleeveFrame.src = p.url
}

/**
 * L'ouverture, d'un seul geste : la pochette se décroche du mur (passage de relais
 * 3D → page, à la même place), vient au centre pendant que la pièce se floute,
 * le disque sort en tournant, puis la pochette s'ouvre.
 */
async function openSleeve(p: Project, v: Room['vinyls'][number]) {
  const T = reducedMotion ? 0.05 : 1
  fillSleeve(p, v.cover)
  ui.sleeve.classList.remove('out', 'open')
  // départ : exactement sur la pochette du mur
  ui.gatefold.style.transition = 'none'
  v.sleeve.position.z = v.home.z
  placeOnWall(v)
  void ui.gatefold.offsetWidth
  ui.gatefold.style.transition = ''
  ui.sleeve.classList.add('on')
  v.sleeve.visible = false // relais : la pochette en 3D laisse sa place à celle de la page
  body.classList.add('sleeve-open')
  ui.sleeve.setAttribute('aria-hidden', 'false')
  // elle vient au centre
  requestAnimationFrame(() => centerSleeve())
  await wait(0.75 * T)
  // le disque sort de la pochette en tournant ; le saphir, le jingle
  ui.sleeve.classList.add('out')
  audio.needle()
  audio.jingle(p.jingle.wave, p.jingle.notes)
  if (touch && 'vibrate' in navigator) navigator.vibrate([10, 40, 10])
  await wait(0.45 * T)
  // elle s'ouvre
  ui.sleeve.classList.add('open')
  fitPreview()
  await wait(0.95 * T)
  fitPreview()
  stage?.pause(true) // la pièce se repose derrière la pochette
  ui.sleeveCta.focus({ preventScroll: true })
}

/**
 * Le rangement, d'un seul geste : la pochette se referme pendant que le disque
 * rentre dedans, puis elle repart vers sa place exacte sur le mur pendant que le
 * flou se dissipe ; à l'arrivée, la pochette 3D reprend le relais.
 */
async function closeSleeve(v: Room['vinyls'][number] | null) {
  if (!ui.sleeve.classList.contains('on')) return
  const T = reducedMotion ? 0.05 : 1
  stage?.pause(false)
  ui.sleeve.classList.remove('open')
  ui.sleeve.classList.remove('out')
  await wait(0.8 * T)
  // retour au mur (la caméra n'a pas bougé : la place est la même qu'au départ)
  if (v) placeOnWall(v)
  ui.sleeve.classList.add('leaving') // le flou se dissipe pendant le vol
  await wait(0.72 * T)
  if (v) v.sleeve.visible = true
  ui.sleeve.classList.remove('on', 'leaving')
  ui.sleeve.setAttribute('aria-hidden', 'true')
  body.classList.remove('sleeve-open')
  ui.sleeveFrame.src = 'about:blank'
  ui.sleeve.classList.remove('loaded')
}

// ---------------------------------------------------------------------------
// Focus sur Moustache : la caméra vient se poser devant lui
// ---------------------------------------------------------------------------
function focusCat(s: Stage) {
  if (!catFocus) catFocus = { target: s.target.clone(), az: s.azTarget, el: s.elTarget, zoom: s.zoomTarget }
  const head = new THREE.Vector3()
  roomRef.cat.head.getWorldPosition(head)
  head.y -= 0.15
  const t0 = s.target.clone()
  s.setView(0.25, 0.22, touch ? 3.6 : 4.2)
  tween(0.9, (k) => s.target.lerpVectors(t0, head, k), ease.inOut)
}

function unfocusCat(s: Stage) {
  if (!catFocus) return
  const back = catFocus
  catFocus = null
  const t0 = s.target.clone()
  s.setView(back.az, back.el, back.zoom)
  tween(0.9, (k) => s.target.lerpVectors(t0, back.target, k), ease.inOut)
}

// ---------------------------------------------------------------------------
// La Game Boy : la caméra s'approche de l'étagère, la console sort, on joue à Route 126
// ---------------------------------------------------------------------------
const pocketEl = $('pocket')
const CHIP = { start: 'start', crash: 'hurt', check: 'coffee', over: 'over', hi: 'hi', letter: 'move', submit: 'combo', pause: 'miss' } as const
const pocket = new Pocket(pocketEl, {
  onEvent(e, game) {
    audio.chip(CHIP[e])
    if (e === 'over') track('Course Route 126', { score: game.score, record: game.newHi })
    if (e === 'submit') track('Top 10 Route 126', { score: game.score })
    if ((e === 'crash' || e === 'over') && 'vibrate' in navigator && touch) navigator.vibrate(e === 'crash' ? 40 : [20, 40, 60])
  },
  // le moteur suit la vitesse, seulement pendant la course
  onFrame: (game) => audio.engine(game.phase === 'play' && !game.paused ? game.speedRatio : null),
  onClose: () => closePocket(),
})
$('pocket-close').addEventListener('click', () => closePocket())
pocketEl.querySelector('.pocket-backdrop')!.addEventListener('click', () => closePocket())
let pocketView: { target: THREE.Vector3; az: number; el: number; zoom: number } | null = null

async function openPocket(s: Stage) {
  if (!st().openGame()) return
  if (catFocus) unfocusCat(s)
  // la caméra s'approche de l'étagère aux Game Boy
  pocketView = { target: s.target.clone(), az: s.azTarget, el: s.elTarget, zoom: s.zoomTarget }
  const at = new THREE.Vector3()
  roomRef.gameboy.getWorldPosition(at)
  at.y = 1.75
  const t0 = s.target.clone()
  s.setView(-Math.PI / 2 + 0.35, 0.2, touch ? 3.2 : 3.8)
  tween(0.8, (k) => s.target.lerpVectors(t0, at, k), ease.inOut)
  audio.chip('start')
  body.classList.add('pocket-open')
  await wait(reducedMotion ? 0.05 : 0.55)
  if (st().panel !== 'game') return
  pocket.open()
  pocketEl.classList.add('on')
  pocketEl.setAttribute('aria-hidden', 'false')
  await wait(0.7)
  if (st().panel === 'game') s.pause(true) // la pièce se repose pendant la partie
}

function closePocket() {
  if (st().panel !== 'game') return
  pocket.close()
  audio.engine(null)
  pocketEl.classList.remove('on')
  pocketEl.setAttribute('aria-hidden', 'true')
  body.classList.remove('pocket-open')
  st().closeGame()
  if (!stage) return
  stage.pause(false)
  if (pocketView) {
    const back = pocketView
    pocketView = null
    const t0 = stage.target.clone()
    stage.setView(back.az, back.el, back.zoom)
    tween(0.9, (k) => stage!.target.lerpVectors(t0, back.target, k), ease.inOut)
  }
}

/** Échap, « remettre le disque », retour arrière… `all` ferme aussi le disque sous le contact. */
async function closePanels(push = true, all = false) {
  if (st().panel === 'game') return closePocket()
  if (st().panel === 'contact') {
    st().closeContact()
    if (!all && st().panel === 'project') return
  }
  const i = st().beginReturn()
  if (i === null) return
  document.title = 'Studio 126 · Dev créatif, codé la nuit'
  if (push && location.pathname !== '/') history.pushState({}, '', '/')
  await closeSleeve(roomRef.vinyls[i])
  st().returned()
}

function frameForPanel(open: boolean) {
  if (!stage) return
  const narrow = innerWidth <= 640
  stage.shiftTarget.x = open && !narrow ? Math.min(440, innerWidth) / 2 : 0
  stage.shiftTarget.y = open && narrow ? innerHeight * 0.26 : 0
}

boot()
