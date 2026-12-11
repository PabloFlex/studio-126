import { expect, test } from '@playwright/test'
import { enter } from './helpers'

// Budget de rendu : le décor inerte est fusionné au chargement (src/scene/merge.ts).
// Mesuré dans ce test (scène seule, sans ombres) : 488 appels et 598 maillages avant la fusion ; 256 et 290 après.
// Si ce test casse, c'est qu'un ajout n'est pas fusionnable (matériau unique, texture, objet épinglé…) :
// partager le matériau via mat(), ou relever le budget en connaissance de cause.
const MAX_DRAW_CALLS = 280
const MAX_MESHES = 310

test('la pièce reste dans son budget d’appels de dessin', async ({ page }) => {
  await enter(page)
  const r = await page.evaluate(() => {
    const { stage } = window.__126
    const info = stage.renderer.info
    const auto = info.autoReset
    info.autoReset = false
    // la scène seule : sans le bloom, et sans les ombres (recalculées sur certaines images seulement,
    // elles rendraient le compte instable)
    const shadows = { auto: stage.renderer.shadowMap.autoUpdate, needs: stage.renderer.shadowMap.needsUpdate }
    stage.renderer.shadowMap.autoUpdate = false
    stage.renderer.shadowMap.needsUpdate = false
    info.reset()
    stage.renderer.render(stage.scene, stage.camera)
    const calls = info.render.calls
    info.autoReset = auto
    stage.renderer.shadowMap.autoUpdate = shadows.auto
    stage.renderer.shadowMap.needsUpdate = shadows.needs
    let meshes = 0
    stage.scene.traverse((o: { isMesh?: boolean }) => {
      if (o.isMesh) meshes++
    })
    return { calls, meshes }
  })
  console.log(`appels de dessin : ${r.calls}, maillages : ${r.meshes}`)
  expect(r.calls).toBeLessThanOrEqual(MAX_DRAW_CALLS)
  expect(r.meshes).toBeLessThanOrEqual(MAX_MESHES)
})
