import { expect, test } from '@playwright/test'
import { PROJECTS } from '../../src/data/projects'
import { enter, realErrors } from './helpers'

test('la page charge, la pièce s’allume, sans erreur', async ({ page }) => {
  const errors = await enter(page)
  await expect(page).toHaveTitle(/Studio 126/)
  await expect(page.locator('.logo')).toContainText('126')
  await expect(page.locator('#scene')).toBeVisible()
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', 'false')
  expect(realErrors(errors)).toEqual([])
})

test('la tracklist est servie dans le HTML, pour tous les projets', async ({ request }) => {
  const html = await (await request.get('/')).text()
  for (const p of PROJECTS) expect(html).toContain(`id="piste-${p.slug}"`)
})

test('les liens /piste/<projet> renvoient la page', async ({ request }) => {
  const res = await request.get(`/piste/${PROJECTS[0].slug}`)
  expect(res.status()).toBe(200)
  expect(await res.text()).toContain('id="tracklist"')
})

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false })
  test('la tracklist reste lisible', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('#tracklist')).toBeVisible()
    await expect(page.locator('.track')).toHaveCount(PROJECTS.length)
  })
})

test.describe('animations réduites', () => {
  test.use({ reducedMotion: 'reduce' })
  test('on arrive directement sur la tracklist', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('body')).toHaveClass(/light-on/)
    await expect(page.locator('#tracklist')).toBeVisible()
    await expect(page.locator('#btn-light')).toHaveAttribute('aria-pressed', 'true')
  })
})
