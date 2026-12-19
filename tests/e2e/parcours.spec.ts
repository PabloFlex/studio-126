import { expect, test } from '@playwright/test'
import { PROJECTS } from '../../src/data/projects'
import { enter, press, realErrors, settled, state, waitForPanel, waitForSleeve } from './helpers'

test('un vinyle : la pochette se décroche du mur, le disque sort, elle s’ouvre (aperçu, description, bouton), puis elle revient au mur', async ({ page }) => {
  const errors = await enter(page)
  const p = PROJECTS[1]
  await press(page, 'vinyl:1')
  await waitForSleeve(page)
  await expect(page).toHaveURL(new RegExp(`/piste/${p.slug}`))
  await expect(page).toHaveTitle(new RegExp(p.title))
  await expect(page.locator('#sleeve')).toHaveAttribute('aria-hidden', 'false')
  // les notes de pochette
  await expect(page.locator('#sleeve-title')).toHaveText(p.title)
  await expect(page.locator('#sleeve-side')).toHaveText(p.side)
  await expect(page.locator('#sleeve-pitch')).toHaveText(p.pitch)
  await expect(page.locator('#sleeve-highlights li')).toHaveCount(p.highlights.length)
  // la fiche technique : l'autre face des notes de pochette
  await expect(page.locator('#sleeve-specs')).toBeHidden()
  await page.locator('#tab-specs').click()
  await expect(page.locator('#tab-specs')).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('#sleeve-notes')).toBeHidden()
  await expect(page.locator('#sleeve-specs .spec')).toHaveCount(5)
  await expect(page.locator('#sleeve-specs')).toContainText(p.specs.tests[0])
  await expect(page.locator('#sleeve-cta')).toBeInViewport()
  await page.locator('#tab-notes').click()
  await expect(page.locator('#sleeve-pitch')).toBeVisible()
  // le bouton de redirection, bien visible
  const cta = page.locator('#sleeve-cta')
  await expect(cta).toBeVisible()
  await expect(cta).toHaveAttribute('href', p.url)
  await expect(cta).toHaveAttribute('target', '_blank')
  // l'aperçu : le vrai site, chargé dans la fenêtre de navigateur de la pochette
  await expect(page.locator('#sleeve-preview')).toHaveAttribute('href', p.url)
  await expect(page.locator('#sleeve-frame')).toHaveAttribute('src', new RegExp(new URL(p.url).host))
  await expect(page.frameLocator('#sleeve-frame').locator('h1')).toHaveText(p.title)
  await expect(page.locator('#sleeve')).toHaveClass(/loaded/)
  expect(await state(page)).toMatchObject({ playing: 1, panel: 'project' })

  await page.locator('#sleeve-close').click()
  await page.waitForFunction(() => window.__126.store.getState().playing === null)
  await expect(page).toHaveURL(/\/(\?debug)?$/)
  await settled(page)
  await expect(page.locator('#sleeve')).toHaveAttribute('aria-hidden', 'true')
  await expect(page.locator('#sleeve-frame')).toHaveAttribute('src', 'about:blank')
  // la pochette 3D a repris sa place sur le mur (passage de relais)
  expect(await page.evaluate(() => window.__126.room.vinyls[1].sleeve.visible)).toBe(true)
  expect(realErrors(errors)).toEqual([])
})

test('lien direct vers une piste : la fiche s’ouvre toute seule', async ({ page }) => {
  const p = PROJECTS[0]
  await enter(page, `/piste/${p.slug}`)
  await waitForSleeve(page)
  await expect(page.locator('#sleeve-title')).toHaveText(p.title)
})

test('le bouton retour du navigateur range le disque', async ({ page }) => {
  await enter(page)
  await press(page, 'vinyl:0')
  await waitForSleeve(page)
  await page.goBack()
  await page.waitForFunction(() => window.__126.store.getState().playing === null)
  await expect(page.locator('#sleeve')).toHaveAttribute('aria-hidden', 'true')
})

test('la pochette « ta pochette ici ? » ouvre le contact', async ({ page }) => {
  await enter(page)
  const blank = PROJECTS.length // premier emplacement libre du mur
  test.skip(blank >= 6, 'le mur est plein')
  await press(page, `vinyl:${blank}`)
  await waitForPanel(page, 'contact')
  await expect(page.locator('#contact')).toBeVisible()
  await expect(page.locator('#contact-mail')).toHaveAttribute('href', /^mailto:/)
  await page.locator('#contact-close').click()
  await waitForPanel(page, 'none')
})

test('allumer la lumière : la tracklist, puis retour dans la pièce', async ({ page }) => {
  await enter(page)
  await page.locator('#btn-light').click()
  await expect(page.locator('#tracklist')).toBeVisible()
  await expect(page.locator('.track')).toHaveCount(PROJECTS.length)
  expect((await state(page)).light).toBe(true)
  await page.locator('#btn-light').click()
  await expect(page.locator('body')).not.toHaveClass(/light-on/)
})

test('Moustache répond quand on le caresse, la caméra fait le focus, et sa tête ne se bloque jamais', async ({ page }) => {
  await enter(page)
  await press(page, 'cat')
  await expect.poll(async () => (await state(page)).catClicks).toBe(1)
  await expect(page.locator('#toast')).toContainText('Moustache')
  // focus : la caméra vise Moustache
  await expect
    .poll(() => page.evaluate(() => {
      const { stage, room, THREE } = window.__126
      const head = new THREE.Vector3()
      room.cat.head.getWorldPosition(head)
      return stage.target.distanceTo(head)
    }))
    .toBeLessThan(0.4)
  // plusieurs caresses rapides : la tête revient toujours à sa position de repos
  for (let i = 0; i < 3; i++) {
    await press(page, 'cat')
    await page.waitForTimeout(120)
  }
  await expect
    .poll(() => page.evaluate(() => {
      const h = window.__126.room.cat.head
      return Math.abs(h.rotation.z - h.userData.rest.z)
    }), { timeout: 15_000 })
    .toBeLessThan(0.02)
})

test('la Game Boy : la console sort, on joue à Bug Hunt, puis on la repose', async ({ page, isMobile }) => {
  const errors = await enter(page)
  await press(page, 'gameboy')
  await waitForPanel(page, 'game')
  const pocket = page.locator('#pocket')
  await expect(pocket).toHaveClass(/\bon\b/)
  await expect(page.locator('#pocket-canvas')).toBeVisible()
  await expect(page.locator('#pocket-canvas')).toBeInViewport({ ratio: 1 })
  const game = () => page.evaluate(() => {
    const g = window.__126.pocket.game
    return { phase: g.phase, catX: g.catX, time: g.time }
  })
  expect((await game()).phase).toBe('title')
  // A lance la partie (le bouton à l'écran, ou Entrée au clavier)
  if (isMobile) await page.locator('.btn-a').tap()
  else await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__126.pocket.game.phase === 'play')
  // Moustache bouge vers la gauche
  const x0 = (await game()).catX
  if (isMobile) {
    const l = await page.locator('.dpad-l').boundingBox()
    await page.mouse.move(l!.x + l!.width / 2, l!.y + l!.height / 2)
    await page.locator('.dpad-l').dispatchEvent('pointerdown', { pointerId: 1 })
  } else await page.keyboard.down('ArrowLeft')
  // on attend que Moustache ait bougé (sur une machine lente, les images sont rares)
  await page.waitForFunction((x) => window.__126.pocket.game.catX < x, x0)
  if (isMobile) await page.locator('.dpad-l').dispatchEvent('pointerup', { pointerId: 1 })
  else await page.keyboard.up('ArrowLeft')
  expect((await game()).catX).toBeLessThan(x0)
  // la batterie ne joue pas pendant la partie
  expect(await page.evaluate(() => window.__126.store.getState().panel)).toBe('game')
  // on repose la console : la partie se met en pause, la pièce reprend
  if (isMobile) await page.locator('#pocket-close').tap()
  else await page.keyboard.press('Escape')
  await waitForPanel(page, 'none')
  await expect(pocket).not.toHaveClass(/\bon\b/)
  expect(await page.evaluate(() => window.__126.pocket.game.paused)).toBe(true)
  expect(await page.evaluate(() => window.__126.stage.running)).not.toBe(false)
  expect(realErrors(errors)).toEqual([])
})

test.describe('ordinateur uniquement', () => {
  test.skip(({ isMobile }) => isMobile, 'clavier et touches de batterie')

  test('Échap range le disque', async ({ page }) => {
    await enter(page)
    await press(page, 'vinyl:2')
    await waitForSleeve(page)
    await page.locator('#sleeve-title').click() // le focus quitte le bouton
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => window.__126.store.getState().playing === null)
  })

  test('après « Monter le son », Espace joue la grosse caisse sans couper le son', async ({ page }) => {
    const errors = await enter(page)
    await page.locator('#btn-sound').click()
    await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'true')
    for (const k of ['Space', 'KeyF', 'KeyJ', 'KeyL']) await page.keyboard.press(k)
    await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'true')
    expect((await state(page)).sound).toBe(true)
    expect(realErrors(errors)).toEqual([])
  })
})

test.describe('mobile uniquement', () => {
  test.skip(({ isMobile }) => !isMobile, 'mise en page téléphone')

  test('sur téléphone, la pochette s’ouvre de haut en bas et tient dans l’écran', async ({ page }) => {
    await enter(page)
    await press(page, 'vinyl:0')
    await waitForSleeve(page)
    const vp = page.viewportSize()!
    const fold = await page.locator('#sleeve .gatefold').boundingBox()
    expect(fold!.x).toBeGreaterThanOrEqual(-1)
    expect(fold!.y).toBeGreaterThanOrEqual(-1)
    expect(fold!.x + fold!.width).toBeLessThanOrEqual(vp.width + 1)
    expect(fold!.y + fold!.height).toBeLessThanOrEqual(vp.height + 1)
    // l'aperçu en haut, les notes et le bouton en dessous
    const preview = await page.locator('#sleeve-preview').boundingBox()
    const cta = await page.locator('#sleeve-cta').boundingBox()
    expect(preview!.y).toBeLessThan(cta!.y)
    await expect(page.locator('#sleeve-cta')).toBeInViewport()
  })
})

test('rien ne cache les pochettes depuis la vue d’accueil', async ({ page }) => {
  await enter(page)
  const hits = await page.evaluate(() => {
    const { stage, room, THREE } = window.__126
    return room.vinyls.map((v: any, i: number) => {
      const p = new THREE.Vector3()
      v.sleeve.getWorldPosition(p)
      p.project(stage.camera)
      const h = stage.pick({ clientX: ((p.x + 1) / 2) * innerWidth, clientY: ((1 - p.y) / 2) * innerHeight })
      return h?.kind === 'vinyl' && h.data.index === i
    })
  })
  expect(hits).toEqual(hits.map(() => true))
})

test('les cordes (basse, guitare) restent à un volume raisonnable et s’éteignent', async ({ page, isMobile }) => {
  test.skip(isMobile, 'même moteur audio que sur ordinateur')
  await enter(page)
  const levels = await page.evaluate(async () => {
    const out: Record<string, { peak: number; tail: number }> = {}
    for (const bass of [true, false]) {
      const ctx = new OfflineAudioContext(1, 44100 * 3, 44100)
      const a = new window.__126.Audio()
      a.init(ctx)
      a.pluck(0, bass)
      a.pluck(7, bass)
      const data = (await ctx.startRendering()).getChannelData(0)
      let peak = 0
      let tail = 0
      for (let i = 0; i < data.length; i++) {
        const v = Math.abs(data[i])
        if (v > peak) peak = v
        if (i > 44100 * 2.5 && v > tail) tail = v
      }
      out[bass ? 'basse' : 'guitare'] = { peak, tail }
    }
    return out
  })
  for (const [name, { peak, tail }] of Object.entries(levels)) {
    expect(peak, `${name} : pic`).toBeLessThan(0.6)
    expect(peak, `${name} : audible`).toBeGreaterThan(0.01)
    expect(tail, `${name} : la note s’éteint`).toBeLessThan(0.01)
  }
})
