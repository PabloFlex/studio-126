import { expect, type Page } from '@playwright/test'
import { PROJECTS } from '../../src/data/projects'

declare global {
  interface Window {
    // exposé par l'app avec ?debug
    __126: any
  }
}

/** Ouvre une page, passe l'intro et attend que la pièce soit prête. */
export async function enter(page: Page, path = '/') {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  // les sites des projets (dans la plongée) sont remplacés par une page minimale :
  // le test ne dépend ni du réseau, ni des messages console de ces sites
  for (const p of PROJECTS)
    await page.route(`${new URL(p.url).origin}/**`, (r) =>
      r.fulfill({ contentType: 'text/html', body: `<!doctype html><title>${p.slug}</title><h1>${p.title}</h1>` }),
    )
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}debug`)
  await page.waitForFunction(() => !!window.__126?.stage)
  await page.locator('#intro-skip').click()
  await expect(page.locator('body')).toHaveAttribute('data-ready', '1')
  await settled(page)
  return errors
}

/** Attend que la caméra soit posée (fin de rotation, de zoom et de décalage). */
export const settled = (page: Page) =>
  page.waitForFunction(() => {
    const s = window.__126.stage
    // en pause (pendant la plongée), la caméra est figée : on la considère posée
    if (s.running === false) return true
    return Math.abs(s.azTarget - s.azimuth) < 0.002 && Math.abs(s.zoomTarget - s.zoom) < 0.002 && Math.abs(s.velocity) < 0.0005
  })

export type Target = `vinyl:${number}` | 'cat' | 'gameboy'

/** Position à l'écran d'un objet de la pièce. */
export async function screenPoint(page: Page, target: Target) {
  return page.evaluate((t) => {
    const { stage, room, THREE } = window.__126
    const obj = t.startsWith('vinyl:') ? room.vinyls[Number(t.split(':')[1])].sleeve : t === 'gameboy' ? room.gameboy.children[2] : room.cat.head
    const v = new THREE.Vector3()
    obj.getWorldPosition(v)
    v.project(stage.camera)
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }
  }, target)
}

/** Clique (ou touche, sur mobile) un objet de la pièce. */
export async function press(page: Page, target: Target) {
  const { x, y } = await screenPoint(page, target)
  if (await page.evaluate(() => matchMedia('(pointer: coarse)').matches))
    await page.touchscreen.tap(x, y)
  else await page.mouse.click(x, y)
}

export const state = (page: Page) => page.evaluate(() => {
  const { playing, busy, panel, sound, light, catClicks } = window.__126.store.getState()
  return { playing, busy, panel, sound, light, catClicks }
})

export const waitForPanel = (page: Page, panel: 'none' | 'project' | 'contact' | 'game') =>
  page.waitForFunction((p) => window.__126.store.getState().panel === p && !window.__126.store.getState().busy, panel)

/** Les vraies erreurs (on ignore les avertissements de performance du WebGL logiciel). */
export const realErrors = (errors: string[]) => errors.filter((e) => !/GL Driver|GPU stall|swiftshader/i.test(e))

/** Attend que la pochette soit ouverte : le disque est posé, la pochette est au centre et dépliée. */
export const waitForSleeve = async (page: Page) => {
  await waitForPanel(page, 'project')
  await expect(page.locator('#sleeve')).toHaveClass(/\bopen\b/)
  await page.waitForTimeout(1100) // la fin de l'ouverture
}
