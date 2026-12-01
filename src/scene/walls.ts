// Quels murs se baissent ? Ceux qui se trouvent entre la caméra et la pièce.
// Pur calcul, sans three.js, pour pouvoir le tester.

export const WALL_OUTWARD = {
  N: { x: 0, z: -1 },
  E: { x: 1, z: 0 },
  S: { x: 0, z: 1 },
  W: { x: -1, z: 0 },
} as const

export type WallSide = keyof typeof WALL_OUTWARD

/** Seuil : en dessous, un mur vu presque de profil reste debout. */
export const FACING_THRESHOLD = 0.18

/**
 * La caméra est en (sin(azimut), cos(azimut)) autour de la pièce.
 * Un mur se baisse quand sa normale extérieure pointe vers la caméra.
 */
export function wallFacesCamera(outward: { x: number; z: number }, azimuth: number): boolean {
  return outward.x * Math.sin(azimuth) + outward.z * Math.cos(azimuth) > FACING_THRESHOLD
}

export function loweredWalls(azimuth: number): WallSide[] {
  return (Object.keys(WALL_OUTWARD) as WallSide[]).filter((w) => wallFacesCamera(WALL_OUTWARD[w], azimuth))
}
