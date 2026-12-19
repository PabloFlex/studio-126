import { createStore } from 'zustand/vanilla'

// L'état de Studio 126, en un seul endroit.
// La 3D et l'interface lisent ce store et s'y abonnent ; les transitions sont ici,
// sans DOM ni three.js, pour pouvoir les tester unitairement.

export const AMBIANCES = [
  { name: 'violet et néon', violet: 1, neon: 1, amber: 1 },
  { name: 'tout ambre', violet: 0.3, neon: 0.55, amber: 1.7 },
  { name: 'tout violet', violet: 1.6, neon: 0.12, amber: 0.35 },
] as const

export const CAT_LINES = [
  'Moustache ne se lève pas pour moins qu’une croquette.',
  'Moustache supervise le code. Il valide en silence.',
  'Ronron à 25 Hz. Moustache est d’accord avec ce commit.',
  'Moustache te tolère. C’est déjà beaucoup.',
] as const

export type Panel = 'none' | 'project' | 'contact' | 'game'

export interface StudioData {
  /** Vinyle sur la platine (ou en route vers elle), par index sur le mur. */
  playing: number | null
  /** Un disque est en mouvement : on ignore les nouvelles demandes. */
  busy: boolean
  panel: Panel
  sound: boolean
  /** Lumière allumée = la tracklist, sans 3D. */
  light: boolean
  ambiance: number
  catClicks: number
  ufoSeen: number
}

export interface StudioActions {
  /** Demande de jouer un vinyle. Renvoie le disque à ranger d'abord, ou null si la demande est ignorée. */
  beginPlay(index: number): { previous: number | null } | null
  /** Le saphir est posé : la fiche s'ouvre. */
  landed(): void
  /** Demande de ranger le disque en cours. Renvoie son index, ou null s'il n'y a rien à ranger. */
  beginReturn(): number | null
  returned(): void
  openContact(): void
  /** Ferme le contact ; si un disque tourne, on retrouve sa fiche. */
  closeContact(): void
  /** La Game Boy : seulement depuis la pièce, quand rien d'autre n'est ouvert. Renvoie true si elle s'ouvre. */
  openGame(): boolean
  closeGame(): void
  setSound(on: boolean): void
  setLight(on: boolean): void
  nextAmbiance(): void
  /** Une caresse à Moustache : renvoie sa réplique. */
  petCat(): string
  /** Un ovni repéré : renvoie le total. */
  spotUfo(): number
}

export type StudioState = StudioData & StudioActions

export const initialData: StudioData = {
  playing: null,
  busy: false,
  panel: 'none',
  sound: false,
  light: false,
  ambiance: 0,
  catClicks: 0,
  ufoSeen: 0,
}

export function createStudioStore(init: Partial<StudioData> = {}) {
  return createStore<StudioState>()((set, get) => ({
    ...initialData,
    ...init,

    beginPlay(index) {
      const s = get()
      if (s.busy || s.light || s.playing === index) return null
      set({ busy: true, playing: index, panel: 'none' })
      return { previous: s.playing }
    },
    landed() {
      if (get().playing === null) return
      set({ busy: false, panel: 'project' })
    },
    beginReturn() {
      const s = get()
      if (s.playing === null || s.busy) return null
      set({ busy: true, panel: 'none' })
      return s.playing
    },
    returned() {
      set({ playing: null, busy: false })
    },
    openContact() {
      if (get().light) return
      set({ panel: 'contact' })
    },
    closeContact() {
      const s = get()
      if (s.panel !== 'contact') return
      set({ panel: s.playing !== null && !s.busy ? 'project' : 'none' })
    },
    openGame() {
      const s = get()
      if (s.light || s.busy || s.panel !== 'none' || s.playing !== null) return false
      set({ panel: 'game' })
      return true
    },
    closeGame() {
      if (get().panel === 'game') set({ panel: 'none' })
    },
    setSound(on) {
      set({ sound: on })
    },
    setLight(on) {
      set(on ? { light: true, panel: 'none' } : { light: false })
    },
    nextAmbiance() {
      set({ ambiance: (get().ambiance + 1) % AMBIANCES.length })
    },
    petCat() {
      const n = get().catClicks
      set({ catClicks: n + 1 })
      return CAT_LINES[n % CAT_LINES.length]
    },
    spotUfo() {
      const n = get().ufoSeen + 1
      set({ ufoSeen: n })
      return n
    },
  }))
}

export type StudioStore = ReturnType<typeof createStudioStore>

/** `/piste/daphne` → `daphne`. */
export function slugFromPath(pathname: string): string | null {
  return pathname.match(/^\/piste\/([\w-]+)\/?$/)?.[1] ?? null
}
