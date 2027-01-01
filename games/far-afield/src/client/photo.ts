import { type Drawings, scaleOf } from '../art/beasts.ts'
import { frameFor, PHOTO_SHAPE } from '../play/camera.ts'
import { middleOf, poseOf } from '../play/catch.ts'
import { type Guide, landAt, type Where, whereIs } from '../play/data.ts'
import { membersOf } from '../play/meet.ts'
import type { Photo } from '../play/save.ts'
import type { SpotKind } from '../play/spots.ts'
import type { Land } from '../world/land.ts'
import { animalItem, catchItems, clumpItems, type Item, personItem, Scene } from './scene.ts'

/** How faintly a photo shows whatever the person taking it was under or behind */
export const FAINT = 0.16

/** Photos from before there was weather keep the fine day they had */
const WEATHER_BEGAN = Date.UTC(2026, 11, 31, 19, 40)

const scenes = new Map<string, Scene>()

/** A map ready to draw. The last few are kept, because growing one takes a moment. */
export function sceneOf(guide: Guide, id: string, edition?: number): Scene {
  const key = edition && whereIs(guide, id)?.edition !== edition ? `${id}@${edition}` : id
  let scene = scenes.get(key)
  if (!scene) {
    const where = whereIs(guide, id, edition) as Where
    scene = new Scene(where, landAt(guide, where) as Land)
  }
  scenes.delete(key)
  scenes.set(key, scene)
  for (const old of scenes.keys()) {
    if (scenes.size <= 4) break
    scenes.delete(old)
  }
  return scene
}

/** Draw a saved photo again. Only what was in it is saved, so the picture is made each time. */
export function drawPhoto(
  canvas: HTMLCanvasElement,
  photo: Photo,
  guide: Guide,
  drawings: Drawings,
  width: number,
) {
  const scene = sceneOf(guide, photo.map, photo.land ?? 1)
  const weather = photo.at >= WEATHER_BEGAN
  // What grows round an animal depends on the season, so put the map in the photo's first
  scene.dress(photo.day, weather)
  const animals = new Map(
    guide.animalsIn(guide.placeOf(photo.map)).map((animal) => [animal.id, animal]),
  )
  const portrait = Boolean(photo.portrait)
  const w = photo.w
  const tall = portrait ? w / PHOTO_SHAPE : w * PHOTO_SHAPE
  const size = frameFor(width, portrait)
  canvas.width = Math.round(size.w)
  canvas.height = Math.round(size.h)
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  const dots = canvas.width / w
  const items: Item[] = []
  let [x, y] = [photo.x, photo.y]
  const from = photo.from && { x: photo.from[0], y: photo.from[1] }
  let clear: { x: number; y: number } | undefined
  if (photo.fish) {
    const fish = animals.get(photo.seen[0]?.id ?? '')
    const { cm, looks, at } = photo.fish
    clear = at ? { x: at[0], y: at[1] } : { x, y }
    if (fish) {
      const size = guide.seas.get(photo.map)?.boat
      items.push(
        ...catchItems(
          scene,
          looks,
          { ...fish, cm },
          clear,
          isCold(scene, photo.day),
          drawings,
          size,
        ),
      )
      // Before people took these photos themselves, they were always of everything
      if (!at) ({ x, y } = middleOf(poseOf(fish, cm, x, y).all))
    }
  } else
    for (const { id, seed, spot } of photo.seen) {
      const animal = animals.get(id)
      if (!animal) continue
      const [kind, sx, sy] = spot as [SpotKind, number, number]
      for (const member of membersOf(animal, { kind, x: sx, y: sy }, seed, scene.land))
        items.push(animalItem(member, animal.colours, drawings))
      if (kind === 'grass')
        items.push(
          ...clumpItems(scene, 'grass', { x: sx, y: sy }, 0, sx - 26, sy - 10, 0),
          ...clumpItems(scene, 'grass', { x: sx, y: sy }, 1, sx + 28, sy - 6, 0),
        )
      if (kind === 'flowers')
        items.push(...clumpItems(scene, 'flowers', { x: sx, y: sy }, 0, sx, sy - 6, 0))
    }
  const view = { x: x - w / 2, y: y - tall / 2, wide: w, tall }
  context.setTransform(dots, 0, 0, dots, -view.x * dots, -view.y * dots)
  scene.draw(context, view, dots, photo, items, {
    ...(clear ? { clear } : from ? { me: from } : {}),
    faint: FAINT,
    weather,
  })
  context.setTransform(1, 0, 0, 1, 0, 0)
  if (photo.film) warm(context, canvas.width, canvas.height)
}

/** The colours of film: warmer, with darker corners */
export function warm(context: CanvasRenderingContext2D, width: number, height: number) {
  context.save()
  context.globalCompositeOperation = 'multiply'
  context.fillStyle = '#ffe8c4'
  context.fillRect(0, 0, width, height)
  const [x, y] = [width / 2, height / 2]
  const shade = context.createRadialGradient(x, y, y * 0.8, x, y, x * 1.25)
  shade.addColorStop(0, 'rgb(90 50 30 / 0)')
  shade.addColorStop(1, 'rgb(90 50 30 / 0.45)')
  context.fillStyle = shade
  context.fillRect(0, 0, width, height)
  context.restore()
}

/** Snow calls for a warm coat. Anyone without one borrows it. */
export function isCold(scene: Scene, day: number): boolean {
  scene.dress(day)
  return scene.season === 'snow'
}

/** The picture on the title: someone photographing elephants and a giraffe at the end of the day */
export function drawPoster(canvas: HTMLCanvasElement, guide: Guide, drawings: Drawings) {
  const scene = sceneOf(guide, 'KE-15')
  const { x, y } = scene.land.start
  const wide = 620
  const view = { x: x - wide / 2, y: y - 210, wide, tall: (wide * canvas.height) / canvas.width }
  const put = (id: string, dx: number, dy: number, flip = false): Item[] => {
    const animal = guide.animals.get(id)
    if (!animal) return []
    const scale = scaleOf(animal.look, animal.colours, animal.cm)
    const member = { look: animal.look, x: x + dx, y: y + dy, up: 0, flip, scale }
    return [animalItem(member, animal.colours, drawings)]
  }
  const items = [
    ...put('masai-giraffe', 60, -40, true),
    ...put('african-elephant-savanna', 170, 20, true),
    ...put('plains-zebra', 10, 40, true),
    ...put('superb-starling', -90, 80, false),
    personItem({}, x - 190, y + 70, 'E', { arms: 'camera' }),
  ]
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  const dots = canvas.width / wide
  context.setTransform(dots, 0, 0, dots, -view.x * dots, -view.y * dots)
  scene.draw(context, view, dots, { day: 30, hour: 17.4 }, items, { weather: false })
}
