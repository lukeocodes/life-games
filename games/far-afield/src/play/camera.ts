import type { KitSeed } from '../seeds/types.ts'

/** How far an animal at their feet still is from the camera. Small, so that creeping up counts. */
const ARM = 24
const NARROWEST = 45
const WIDEST = 1100
/** A photo's shorter side, for each unit of its longer one */
export const PHOTO_SHAPE = 0.75

/** How wide and high a photo is, from its longer side and which way up the camera was. */
export const frameFor = (long: number, portrait: boolean) =>
  portrait ? { w: long * PHOTO_SHAPE, h: long } : { w: long, h: long * PHOTO_SHAPE }

export const isCloseUp = (lens: string) => lens === 'close-lens'

/** How much of the map fits along the longer side of a photo, for something this far away. */
export function widthAt(away: number, mm: number, closeUp: boolean): number {
  const wide = ((away + (closeUp ? 14 : ARM)) * 133.5) / mm
  return Math.max(closeUp ? 20 : NARROWEST, Math.min(WIDEST, wide))
}

/** The shortest and longest zoom of a camera with a lens on it, or without. */
export function zoomOf(kit: Map<string, KitSeed>, camera: string, lens: string): [number, number] {
  return (kit.get(lens) ?? kit.get(camera))?.mm ?? [28, 50]
}
