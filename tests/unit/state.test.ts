import { describe, expect, it } from 'vitest'
import { AMBIANCES, CAT_LINES, createStudioStore, slugFromPath } from '../../src/state'

describe('jouer un vinyle', () => {
  it('pose le disque puis ouvre la fiche une fois le saphir posé', () => {
    const store = createStudioStore()
    expect(store.getState().beginPlay(2)).toEqual({ previous: null })
    expect(store.getState()).toMatchObject({ playing: 2, busy: true, panel: 'none' })
    store.getState().landed()
    expect(store.getState()).toMatchObject({ playing: 2, busy: false, panel: 'project' })
  })

  it('ignore les clics pendant qu’un disque est en mouvement', () => {
    const store = createStudioStore()
    store.getState().beginPlay(0)
    expect(store.getState().beginPlay(1)).toBeNull()
    expect(store.getState().playing).toBe(0)
  })

  it('ignore un clic sur le vinyle déjà sur la platine', () => {
    const store = createStudioStore({ playing: 3, panel: 'project' })
    expect(store.getState().beginPlay(3)).toBeNull()
    expect(store.getState().panel).toBe('project')
  })

  it('range d’abord le disque en cours quand on en choisit un autre', () => {
    const store = createStudioStore({ playing: 1, panel: 'project' })
    expect(store.getState().beginPlay(4)).toEqual({ previous: 1 })
    expect(store.getState()).toMatchObject({ playing: 4, busy: true, panel: 'none' })
  })

  it('ne joue rien quand la lumière est allumée (tracklist)', () => {
    const store = createStudioStore({ light: true })
    expect(store.getState().beginPlay(0)).toBeNull()
  })

  it('landed sans disque ne fait rien', () => {
    const store = createStudioStore()
    store.getState().landed()
    expect(store.getState().panel).toBe('none')
  })
})

describe('ranger le disque', () => {
  it('ferme la fiche, puis libère la platine', () => {
    const store = createStudioStore({ playing: 2, panel: 'project' })
    expect(store.getState().beginReturn()).toBe(2)
    expect(store.getState()).toMatchObject({ busy: true, panel: 'none', playing: 2 })
    store.getState().returned()
    expect(store.getState()).toMatchObject({ busy: false, playing: null })
  })

  it('ne fait rien s’il n’y a pas de disque, ou s’il est encore en vol', () => {
    expect(createStudioStore().getState().beginReturn()).toBeNull()
    expect(createStudioStore({ playing: 1, busy: true }).getState().beginReturn()).toBeNull()
  })
})

describe('contact (le tableau blanc)', () => {
  it('s’ouvre et se ferme', () => {
    const store = createStudioStore()
    store.getState().openContact()
    expect(store.getState().panel).toBe('contact')
    store.getState().closeContact()
    expect(store.getState().panel).toBe('none')
  })

  it('rend la fiche du disque qui tourne quand on le ferme', () => {
    const store = createStudioStore({ playing: 0, panel: 'project' })
    store.getState().openContact()
    store.getState().closeContact()
    expect(store.getState().panel).toBe('project')
  })

  it('ne s’ouvre pas lumière allumée', () => {
    const store = createStudioStore({ light: true })
    store.getState().openContact()
    expect(store.getState().panel).toBe('none')
  })
})

describe('lumière, son, ambiances', () => {
  it('allumer la lumière ferme les panneaux, l’éteindre ne les rouvre pas', () => {
    const store = createStudioStore({ panel: 'contact' })
    store.getState().setLight(true)
    expect(store.getState()).toMatchObject({ light: true, panel: 'none' })
    store.getState().setLight(false)
    expect(store.getState()).toMatchObject({ light: false, panel: 'none' })
  })

  it('le son se coupe et se remet', () => {
    const store = createStudioStore()
    store.getState().setSound(true)
    expect(store.getState().sound).toBe(true)
    store.getState().setSound(false)
    expect(store.getState().sound).toBe(false)
  })

  it('le néon fait le tour des ambiances', () => {
    const store = createStudioStore()
    const seen = Array.from({ length: AMBIANCES.length + 1 }, () => {
      store.getState().nextAmbiance()
      return store.getState().ambiance
    })
    expect(seen).toEqual([1, 2, 0, 1])
  })

  it('notifie les abonnés (l’interface suit le store)', () => {
    const store = createStudioStore()
    const panels: string[] = []
    store.subscribe((s, prev) => s.panel !== prev.panel && panels.push(s.panel))
    store.getState().openContact()
    store.getState().closeContact()
    expect(panels).toEqual(['contact', 'none'])
  })
})

describe('Moustache et l’ovni', () => {
  it('Moustache enchaîne ses répliques, puis recommence', () => {
    const store = createStudioStore()
    const lines = Array.from({ length: CAT_LINES.length + 1 }, () => store.getState().petCat())
    expect(lines.slice(0, CAT_LINES.length)).toEqual([...CAT_LINES])
    expect(lines.at(-1)).toBe(CAT_LINES[0])
  })

  it('compte les ovnis repérés', () => {
    const store = createStudioStore()
    expect(store.getState().spotUfo()).toBe(1)
    expect(store.getState().spotUfo()).toBe(2)
  })
})

describe('liens /piste', () => {
  it.each([
    ['/piste/daphne', 'daphne'],
    ['/piste/olivier-ometz/', 'olivier-ometz'],
    ['/', null],
    ['/piste/', null],
    ['/autre/daphne', null],
    ['/piste/daphne/extra', null],
  ])('%s → %s', (path, slug) => expect(slugFromPath(path)).toBe(slug))
})

describe('la Game Boy', () => {
  it('s’ouvre seulement depuis la pièce, quand rien d’autre n’est ouvert', () => {
    const store = createStudioStore()
    expect(store.getState().openGame()).toBe(true)
    expect(store.getState().panel).toBe('game')
    expect(store.getState().openContact).toBeTypeOf('function')
    store.getState().closeGame()
    expect(store.getState().panel).toBe('none')
    store.getState().beginPlay(0)
    expect(store.getState().openGame()).toBe(false)
    expect(createStudioStore({ light: true }).getState().openGame()).toBe(false)
  })
})
