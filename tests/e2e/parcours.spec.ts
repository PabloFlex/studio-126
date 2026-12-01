import { expect, test } from '@playwright/test'
import { PROJECTS } from '../../src/data/projects'
import { enter, press, realErrors, settled, state, waitForPanel } from './helpers'

test('un vinyle : le disque part sur la platine, la fiche s’ouvre, puis on le range', async ({ page }) => {
  const errors = await enter(page)
  const p = PROJECTS[1]
  await press(page, 'vinyl:1')
  await waitForPanel(page, 'project')
  await expect(page).toHaveURL(new RegExp(`/piste/${p.slug}`))
  await expect(page).toHaveTitle(new RegExp(p.title))
  const panel = page.locator('#panel')
  await expect(panel).toBeVisible()
  await expect(page.locator('#panel-title')).toHaveText(p.title)
  await expect(page.locator('#panel-term')).toContainText(`play ${p.slug}.flac`)
  await expect(page.locator('#panel-link')).toHaveAttribute('href', p.url)
  expect(await state(page)).toMatchObject({ playing: 1, panel: 'project' })

  await page.locator('#panel-close').click()
  await page.waitForFunction(() => window.__126.store.getState().playing === null)
  await expect(page).toHaveURL(/\/(\?debug)?$/)
  await settled(page)
  await expect(page.locator('#panel')).toHaveAttribute('aria-hidden', 'true')
  expect(realErrors(errors)).toEqual([])
})

test('lien direct vers une piste : la fiche s’ouvre toute seule', async ({ page }) => {
  const p = PROJECTS[0]
  await enter(page, `/piste/${p.slug}`)
  await waitForPanel(page, 'project')
  await expect(page.locator('#panel-title')).toHaveText(p.title)
})

test('le bouton retour du navigateur range le disque', async ({ page }) => {
  await enter(page)
  await press(page, 'vinyl:0')
  await waitForPanel(page, 'project')
  await page.goBack()
  await page.waitForFunction(() => window.__126.store.getState().playing === null)
  await expect(page.locator('#panel')).toHaveAttribute('aria-hidden', 'true')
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

test('Moustache répond quand on le caresse', async ({ page }) => {
  await enter(page)
  await press(page, 'cat')
  await expect.poll(async () => (await state(page)).catClicks).toBe(1)
  await expect(page.locator('#toast')).toContainText('Moustache')
})

test.describe('ordinateur uniquement', () => {
  test.skip(({ isMobile }) => isMobile, 'clavier et touches de batterie')

  test('Échap range le disque', async ({ page }) => {
    await enter(page)
    await press(page, 'vinyl:2')
    await waitForPanel(page, 'project')
    await page.locator('#panel-title').click() // le focus quitte le bouton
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

  test('la fiche monte en tiroir depuis le bas', async ({ page }) => {
    await enter(page)
    await press(page, 'vinyl:0')
    await waitForPanel(page, 'project')
    const box = await page.locator('#panel').boundingBox()
    const vh = page.viewportSize()!.height
    expect(box!.y).toBeGreaterThan(vh * 0.2)
    expect(Math.round(box!.y + box!.height)).toBeGreaterThanOrEqual(vh - 2)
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
