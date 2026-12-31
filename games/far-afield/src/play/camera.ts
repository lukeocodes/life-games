import type { KitSeed } from '../seeds/types.ts'

/** Nobody can stand closer to an animal than this, except with a close-up lens. */
const ARM = 60
const NARROWEST = 45
const WIDEST = 1100
/** The round view through a camera shows this much of its photo's width on each side of the middle */
export const PHOTO_SHAPE = 0.75

export const isCloseUp = (lens: string) => lens === 'close-lens'

/** How much of the map fits across a photo, for something this far away. */
export function widthAt(away: number, mm: number, closeUp: boolean): number {
  const wide = ((away + (closeUp ? 14 : ARM)) * 133.5) / mm
  return Math.max(closeUp ? 20 : NARROWEST, Math.min(WIDEST, wide))
}

/** The shortest and longest zoom of a camera with a lens on it, or without. */
export function zoomOf(kit: Map<string, KitSeed>, camera: string, lens: string): [number, number] {
  return (kit.get(lens) ?? kit.get(camera))?.mm ?? [28, 50]
}
