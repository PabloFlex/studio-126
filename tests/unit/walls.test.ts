import { describe, expect, it } from 'vitest'
import { loweredWalls, wallFacesCamera, WALL_OUTWARD } from '../../src/scene/walls'

const deg = (d: number) => (d * Math.PI) / 180

describe('les murs qui se baissent', () => {
  it('vue d’accueil (caméra au sud-ouest) : on voit la fenêtre avec la batterie et le mur aux vinyles', () => {
    expect(loweredWalls(deg(-45)).sort()).toEqual(['S', 'W'])
  })

  it('vue du bureau (caméra au nord-ouest) : on voit le bureau dev et la platine', () => {
    expect(loweredWalls(deg(-135)).sort()).toEqual(['N', 'W'])
  })

  it('caméra plein sud : seul le mur sud se baisse', () => {
    expect(loweredWalls(0)).toEqual(['S'])
  })

  it('jamais plus de deux murs baissés, jamais zéro, sur un tour complet', () => {
    for (let a = 0; a < 360; a += 5) {
      const n = loweredWalls(deg(a)).length
      expect(n).toBeGreaterThanOrEqual(1)
      expect(n).toBeLessThanOrEqual(2)
    }
  })

  it('un mur vu de profil reste debout', () => {
    expect(wallFacesCamera(WALL_OUTWARD.E, 0)).toBe(false)
    expect(wallFacesCamera(WALL_OUTWARD.E, deg(90))).toBe(true)
  })
})
