import type { Where } from '../play/data.ts'
import { fearAfter } from '../play/fear.ts'
import { boxAt, FURTHEST, isTame, type Member, membersOf, sightOf } from '../play/meet.ts'
import type { Note } from '../play/nature.ts'
import type { Subject } from '../play/score.ts'
import { isSong, isWater, type Spot, type SpotKind, spotsOn } from '../play/spots.ts'
import type { AnimalSeed } from '../seeds/types.ts'
import { type Land, type Thing, TILE } from '../world/land.ts'
import type { Weather } from '../world/weather.ts'
import type { Context } from './context.ts'
import type { Answer } from './home.ts'
import { animalItem, clumpItems, type Item, type Scene, type View } from './scene.ts'
import { isCalm } from './settings.ts'
import { closeTo, drawBadge, drawBird, drawSplash, highOf, NEAR, NEEDS, rustle } from './signs.ts'
import { play } from './sound.ts'

/** What gives each kind of spot away, for the arrow at the edge of the screen */
const HINTS: Record<SpotKind, string> = {
  grass: 'Rustling grass',
  open: 'Fresh tracks',
  water: 'Something by the water',
  tree: 'Something in a tree',
  flowers: 'Something in the flowers',
  song: 'Birdsong',
  shore: 'Birds on the shore',
  river: 'Fish rising',
  surf: 'Fish in the surf',
  inshore: 'Something at the surface',
  offshore: 'Something at the surface',
  shoal: 'A shoal of fish',
  town: 'Something in the street',
  pen: 'Something in a field',
  pet: 'Something in the street',
}

export type Group = {
  spot: Spot
  seed: number
  note: Note
  animal: AnimalSeed
  members: Member[]
  since: number
  /** From 0, calm, to 1, when it runs */
  fear: number
  fled?: number
  away: number
  /** Whether the wind's giving them away to it, or hiding them */
  scent?: 'blown' | 'hidden'
  scentAt?: number
}

type Sign = {
  spot: Spot
  asked?: boolean
  tried?: number
  noticed?: boolean
  /** Which bird is singing, once they're near enough to hear it */
  singer?: AnimalSeed
  listened?: number
  /** How close they have to come to see what's there, once the page knows what it is */
  sight?: number
}
/** Which spots are busy, as the server says it */
export type Signs = Omit<Answer<'signs'>, 'me' | 'now' | 'build' | 'news'>
type Told = Pick<Answer<'find'>, 'note' | 'spot' | 'animal' | 'seed'>

/** How long they have to photograph something new before the server hears that they only saw it */
const ONLY_SEEN = 20_000

type Point = [number, number]

/** The animals on a map: what gives them away, what they do when they're found, and when they run. */
export class Field {
  /** Busy spots where nothing has been found yet */
  signs = new Map<number, Sign>()
  groups: Group[] = []
  /** The spot where a quest's animal is */
  lead: number | undefined
  readonly spots: Spot[]
  /** The tree at each spot that's in one */
  private readonly trees = new Map<number, Thing>()
  private until = 0
  /** What's at spots they haven't reached yet. It's true until everything moves on */
  private told = new Map<number, Told>()
  /** How far the wind has carried something light, and when that was worked out */
  private carried: [x: number, y: number, at: number] = [0, 0, 0]
  private loading = false
  private readonly context: Context
  private readonly where: Where
  private readonly land: Land
  private get calm() {
    return isCalm()
  }

  /** The weather now. It's the same for everyone here at this hour. */
  private readonly weather: () => Weather

  constructor(context: Context, where: Where, land: Land, weather: () => Weather, signs?: Signs) {
    this.weather = weather
    this.context = context
    this.where = where
    this.land = land
    this.spots = spotsOn(where, land)
    const tileOf = ({ x, y }: { x: number; y: number }) =>
      Math.floor(y / TILE) * land.size + Math.floor(x / TILE)
    const trees = new Map(land.things.map((each) => [tileOf(each), each]))
    for (const spot of this.spots) {
      const tree = trees.get(tileOf(spot))
      if (tree && (spot.kind === 'tree' || spot.kind === 'song')) this.trees.set(spot.i, tree)
    }
    if (signs) this.show(signs)
    else void this.load()
  }

  /** Ask which spots are busy. Everything there before has moved on. */
  async load() {
    if (this.loading) return
    this.loading = true
    const answer = await this.context.act('signs')
    this.loading = false
    // Try again in a while if it didn't work
    if (!answer) this.until = this.context.now() + 15_000
    if (answer) this.show(answer)
  }

  /** Put out what gives the animals away. */
  show(answer: Signs) {
    this.until = answer.until
    if (answer.place !== this.where.id) return
    this.told.clear()
    this.lead = answer.lead
    this.signs = new Map(
      this.spots.filter(({ i }) => answer.spots.includes(i)).map((spot) => [spot.i, { spot }]),
    )
    this.groups = this.groups.filter((group) => !group.fled && this.recent(group))
    for (const { spot } of this.groups) this.signs.delete(spot.i)
  }

  /** How close they have to come to see what's at a spot. It's the furthest until the page knows what it is. */
  private sightAt(sign: Sign): number {
    const told = sign.sight === undefined && this.told.get(sign.spot.i)
    const animal = told && this.animal(told.animal)
    if (animal) sign.sight = sightOf(animal.cm, sign.spot.kind)
    return sign.sight ?? FURTHEST
  }

  /** Whether there's anything to find at a spot now. Fish are only ever at some of the water */
  isLive({ i }: Spot): boolean {
    return this.signs.has(i)
  }

  /** They've caught everything at a spot, so there's nothing to show for it. */
  fishedOut({ i }: Spot) {
    this.signs.delete(i)
  }

  /** Whether they own what it takes to find what's at a kind of spot */
  isAble(kind: SpotKind): boolean {
    const needs = NEEDS[kind]?.kit
    return !needs || this.context.me.kit.some((id) => id === needs || id.endsWith(`-${needs}`))
  }

  /** What to say about the nearest badge they can see, if they haven't the kit for it */
  lacking(me: { x: number; y: number }): string {
    const near = this.nearest(me, (kind) => !this.isAble(kind))
    return (near && near.away < NEAR && NEEDS[near.spot.kind]?.words) || ''
  }

  private recent = ({ since }: Group) => performance.now() - since < 60_000

  /** Move time on. `speed` is how fast they're moving, from 0. */
  step(seconds: number, me: { x: number; y: number }, speed: number) {
    if (this.context.now() > this.until) void this.load()
    for (const sign of this.signs.values()) {
      const { spot } = sign
      if (sign.asked || isSong(spot.kind) || isWater(spot.kind)) continue
      if (Math.hypot(spot.x - me.x, spot.y - me.y) > this.sightAt(sign)) continue
      void this.find(sign, me)
    }
    const now = performance.now()
    for (const group of this.groups) {
      this.frighten(group, seconds, me, speed, now)
      this.smell(group, me, now)
    }
    this.notice(me, now)
    this.groups = this.groups.filter(({ fled }) => !fled || now - fled < 1600)
  }

  /** Say so when an animal begins to smell them, or when the wind starts to hide them. */
  private smell(group: Group, me: { x: number; y: number }, now: number) {
    if (group.fled || isTame(group.spot.kind) || group.away > 420 || this.where.kind === 'sea')
      return
    const down = this.downwind(group.spot, me)
    const scent = down > 0.3 ? 'blown' : down < -0.3 ? 'hidden' : undefined
    if (!scent || scent === group.scent || now - (group.scentAt ?? 0) < 8000) return
    group.scent = scent
    group.scentAt = now
    const { name } = group.animal
    if (scent === 'blown') this.context.log.add(`${name} can smell you`, 'risk')
    else this.context.log.add(`${name} can’t smell you. The wind’s hiding your scent`, 'sense')
  }

  private noticedAt = 0
  /** Say what they can hear or see signs of, and which way it is. One at a time, nearest first. */
  private notice(me: { x: number; y: number }, now: number) {
    if (now - this.noticedAt < 3500) return
    const away = ({ x, y }: Spot) => Math.hypot(x - me.x, y - me.y)
    const [sign] = [...this.signs.values()]
      .filter(
        ({ spot, asked, noticed }) =>
          !asked && !noticed && this.isAble(spot.kind) && away(spot) < 640,
      )
      .sort((a, b) => away(a.spot) - away(b.spot))
    if (!sign) return
    sign.noticed = true
    this.noticedAt = now
    const { spot } = sign
    const quest = spot.i === this.lead ? '. It may be the one for your quest' : ''
    const way = wayOf(spot.x - me.x, spot.y - me.y)
    this.context.log.add(`${HINTS[spot.kind]} to the ${way}${quest}`, 'sense')
  }

  /** What's at a spot, if they were told on the way */
  private known(spot: Spot): Told | undefined {
    const told = this.told.get(spot.i)
    if (!told || this.context.now() > this.until) return
    const isNew = () => {
      const { best, met } = this.context.me
      return !best[told.animal] && !met.includes(told.animal)
    }
    // A photo says that they've seen it too, so most of the time there's no need to
    if (isNew())
      setTimeout(() => {
        if (isNew()) void this.context.act('meet', { note: told.note }, ['bad_request'])
      }, ONLY_SEEN)
    return told
  }

  private async ask(spot: Spot, me: { x: number; y: number }): Promise<Told | undefined> {
    const { until } = this
    const answer = await this.context.act('find', { spot: spot.i, x: me.x, y: me.y }, [
      'nothing_there',
      'too_fast',
      'too_far',
    ])
    // Unless everything moved on while it was asking
    if (answer && until === this.until)
      for (const each of [answer, ...answer.near]) this.told.set(each.spot, each)
    return answer
  }

  private animal = (id: string): AnimalSeed | undefined =>
    this.context.guide
      .animalsIn(this.context.guide.placeOf(this.where.id))
      .find((each) => each.id === id)

  /** Which bird is singing at a spot. It asks the first time, so it may not know yet. */
  singerAt(spot: Spot): AnimalSeed | undefined {
    const sign = this.signs.get(spot.i)
    if (!sign) return
    const now = performance.now()
    if (!sign.singer && now - (sign.listened ?? -Infinity) > 4000) {
      sign.listened = now
      void this.context.act('hear', { spot: spot.i }, ['nothing_there']).then((answer) => {
        const singer = answer && this.animal(answer.animal)
        if (singer) sign.singer = singer
      })
    }
    return sign.singer
  }

  /** See what's at a spot. */
  async find(sign: Sign, me: { x: number; y: number }): Promise<Group | undefined> {
    if (sign.asked) return
    sign.asked = true
    const { spot } = sign
    const away = Math.hypot(spot.x - me.x, spot.y - me.y)
    const answer = this.known(spot) ?? (await this.ask(spot, me))
    if (!answer) {
      // It may work from nearer, or a moment later, but don't keep asking
      sign.tried = (sign.tried ?? 0) + 1
      if (sign.tried > 2) this.signs.delete(spot.i)
      else setTimeout(() => (sign.asked = false), 1500)
      return
    }
    // Something small that they can't see from here. They will once they're closer
    if (!isSong(spot.kind) && away > this.sightAt(sign)) {
      sign.asked = false
      return
    }
    this.signs.delete(spot.i)
    const animal = this.animal(answer.animal)
    if (!animal) return
    const members = membersOf(animal, spot, answer.seed, this.land)
    const group: Group = {
      spot,
      note: answer.note,
      seed: answer.seed,
      animal,
      members,
      since: performance.now(),
      fear: 0,
      away: 0,
    }
    this.groups.push(group)
    play('found')
    const known = this.context.me.best[animal.id]
    this.context.log.add(
      `${isSong(spot.kind) ? 'Spotted' : 'Found'}: ${nameOf(animal, members.length)}${known ? '' : '. New to you!'}`,
      'found',
    )
    return group
  }

  private frighten(
    group: Group,
    seconds: number,
    me: { x: number; y: number },
    speed: number,
    now: number,
  ) {
    if (group.fled) return
    group.away = Math.min(...group.members.map((each) => Math.hypot(each.x - me.x, each.y - me.y)))
    // Farm animals and pets know people, and a fence keeps them in
    if (isTame(group.spot.kind)) return
    const { kit, looks, off } = this.context.me
    const has = (id: string) => kit.includes(id) && !off.includes(id)
    const { animal } = group
    const { strong, rain, snow, fog } = this.weather()
    group.fear = fearAfter(group.fear, seconds, {
      shy: animal.shy,
      cm: animal.cm,
      singing: isSong(group.spot.kind),
      away: group.away,
      speed,
      downwind: this.downwind(group.spot, me),
      strong,
      hidden: Math.max(rain, snow, fog),
      boots: looks.feet === 'quiet-boots',
      camouflage: looks.coat === 'camouflage-jacket',
      hide: has('hide'),
    })
    // Nothing stays for ever
    const far = Math.max(260, sightOf(animal.cm, group.spot.kind) + 40)
    if (now - group.since > 120_000 && group.away > far) group.fear = 1
    if (group.fear < 1) return
    group.fled = now
    play('gone')
    const scent = this.downwind(group.spot, me) > 0.5 && speed < 200
    this.context.log.add(
      `${animal.name} scared off${scent ? '. The wind carried your scent' : ''}`,
      'risk',
    )
    // The one a quest is about comes back before long
    if (group.spot.i === this.lead) setTimeout(() => void this.load(), 20_000)
  }

  /** From −1, when their scent blows safely away from it, to 1, when the wind takes their scent to it */
  downwind(spot: { x: number; y: number }, me: { x: number; y: number }): number {
    // Nothing under the sea can smell them
    if (this.where.kind === 'sea') return 0
    const [wx, wy] = this.weather().way
    const away = Math.hypot(spot.x - me.x, spot.y - me.y) || 1
    return ((spot.x - me.x) * wx + (spot.y - me.y) * wy) / away
  }

  /** The animals near enough to be in a photo */
  subjects(): (Subject & { note: Note; spot: Spot; seed: number })[] {
    return this.groups
      .filter(({ fled }) => !fled)
      .map(({ animal, members, note, spot, seed }) => ({ animal, members, note, spot, seed }))
  }

  // Drawing

  items(scene: Scene, now: number): Item[] {
    const list: Item[] = []
    for (const spot of this.spots) {
      if (spot.kind !== 'grass' && spot.kind !== 'flowers') continue
      const busy = this.signs.has(spot.i)
      const sway = busy && !this.calm ? rustle(now, spot.i) * 0.13 : 0
      if (spot.kind === 'grass') {
        list.push(
          ...clumpItems(scene, 'grass', spot, spot.i % 3, spot.x - 26, spot.y - 10, sway),
          ...clumpItems(scene, 'grass', spot, (spot.i + 1) % 3, spot.x + 28, spot.y - 6, -sway),
        )
        if (busy)
          list.push(...clumpItems(scene, 'grass', spot, (spot.i + 2) % 3, spot.x, spot.y + 4, sway))
      } else list.push(...clumpItems(scene, 'flowers', spot, spot.i % 3, spot.x, spot.y - 6, sway))
    }
    for (const group of this.groups) list.push(...this.itemsOf(group, now))
    return list
  }

  /** How far each tree with something in it shakes, from −1 to 1 */
  shakes(now: number): Map<object, number> {
    const all = new Map<object, number>()
    if (!this.calm)
      for (const [i, tree] of this.trees) if (this.signs.has(i)) all.set(tree, rustle(now, i))
    return all
  }

  private itemsOf(group: Group, now: number): Item[] {
    const { animal, members, fled, since, spot } = group
    return members.map((member, i) => {
      const item = animalItem(member, animal.colours, this.context.drawings)
      const out = Math.min(1, (now - since) / 500)
      item.alpha = out
      item.group = group
      if (fled) {
        const t = (now - fled) / 1600
        const way = member.flip ? -1 : 1
        const flies = animal.group === 'Bird' || spot.kind === 'song'
        item.x += way * t * 520
        item.up =
          (item.up ?? 0) + (flies ? t * 260 : this.calm ? 0 : Math.abs(Math.sin(t * 22)) * 7)
        item.alpha = 1 - t * t
      } else if (!this.calm) {
        // Breathing, and now and then a look round
        item.sway = Math.sin(now / 900 + i * 2) * 0.018
        if (spot.kind === 'inshore' || spot.kind === 'offshore')
          item.up = Math.sin(now / 700 + i) * 3 - 2
      }
      return item
    })
  }

  /** Signs that lie flat: tracks, and splashes on the water */
  drawFlat(context: CanvasRenderingContext2D, scene: Scene, now: number) {
    for (const { spot } of this.signs.values()) {
      const { kind, x, y } = spot
      if (kind === 'open' || kind === 'water' || kind === 'town' || kind === 'pet') {
        context.fillStyle = scene.palette.barkS ?? '#4a3a38'
        context.globalAlpha = 0.55
        for (let i = 0; i < 9; i++) {
          const along = i * 15 - 110
          const [px, py] = [x + along * 0.9, y + along * 0.42 + (i % 2 ? 5 : -5)]
          context.beginPath()
          context.ellipse(px, py, 4.2, 3, 0.4, 0, 7)
          for (const toe of [-1, 0, 1]) {
            context.moveTo(px + 6 + 1.6, py + toe * 3.4 + 2)
            context.arc(px + 6, py + toe * 3.4 + 2, 1.6, 0, 7)
          }
          context.fill()
        }
        context.globalAlpha = 1
      }
    }
    const colour = '#dcf0f3'
    for (const spot of this.spots) {
      const { kind, x, y, i } = spot
      const sea = kind === 'inshore' || kind === 'offshore'
      if ((!isWater(kind) && !sea) || !this.isLive(spot)) continue
      drawSplash(context, x, y, { now: this.calm ? undefined : now, i, fish: !sea, colour })
    }
  }

  /** Seeds and leaves on the wind, so that its way can be seen as well as read */
  drawWind(context: CanvasRenderingContext2D, view: View, now: number) {
    if (this.calm) return
    const { way, strong } = this.weather()
    const [wx, wy] = way
    // A little at a time, because the wind turns and what's already blown past doesn't
    const [cx, cy, at] = this.carried
    const seconds = Math.min(0.1, Math.max(0, now - at) / 1000) * (0.35 + 2.4 * strong)
    this.carried = [cx + wx * seconds, cy + wy * seconds, now]
    context.strokeStyle = '#fffdf7'
    context.lineCap = 'round'
    context.lineWidth = 2
    // Longer and faster the harder it blows
    const long = 14 + 34 * strong
    const wrap = (n: number, long: number) => ((n % long) + long) % long
    for (let i = 0; i < 6 + 22 * strong; i++) {
      const fast = 70 + (i % 5) * 16
      const x = view.x + wrap(i * 379 + this.carried[0] * fast - view.x, view.wide)
      const bob = Math.sin(now / 420 + i * 2) * 9
      const y = view.y + wrap(i * 523 + this.carried[1] * fast - view.y, view.tall) + bob
      // Each fades in and out, so none pops at the edge
      const edge = Math.min(x - view.x, view.x + view.wide - x, y - view.y, view.y + view.tall - y)
      context.globalAlpha = Math.max(0, Math.min(1, edge / 60)) * (0.25 + 0.3 * ((i % 3) / 2))
      context.beginPath()
      context.moveTo(x - wx * long, y - wy * long)
      context.quadraticCurveTo(x - (wx * long) / 2 - wy * 5, y - (wy * long) / 2 + wx * 5, x, y)
      context.stroke()
    }
    context.globalAlpha = 1
  }

  /** Where the badge over a spot goes, so that it can be drawn and pressed */
  badgeAt({ kind, x, y, i }: Spot, now: number): Point {
    const bob = this.calm ? 0 : Math.sin(now / 600 + i) * 2.5
    return [x, y - highOf(kind) + bob]
  }

  /**
   * Signs in the air: a badge over each thing to find that's near enough, and how frightened each
   * animal is. Through binoculars, the birds that are singing can be seen too.
   */
  drawOver(
    context: CanvasRenderingContext2D,
    view: View,
    now: number,
    me: { x: number; y: number },
    looking = false,
  ) {
    context.lineCap = 'round'
    for (const spot of this.spots) {
      const { kind, x, y, i } = spot
      if (x < view.x - 80 || x > view.x + view.wide + 80 || !this.isLive(spot)) continue
      if (kind === 'shore' || (kind === 'song' && looking)) {
        const still = this.calm ? undefined : now
        drawBird(context, x, y - (kind === 'song' ? 88 : 4), { now: still, i, outlined: looking })
      }
      drawBadge(context, kind, ...this.badgeAt(spot, now), {
        shown: closeTo(Math.hypot(x - me.x, y - me.y), looking ? 2 * NEAR : NEAR),
        able: this.isAble(kind),
        wanted: i === this.lead,
      })
    }
    for (const { members, fear, fled, animal } of this.groups) {
      if (fled || fear < 0.15) continue
      const [first] = members
      if (!first) continue
      const y = boxAt(first, animal.colours)[1] - 12
      context.globalAlpha = 1
      context.font = '800 26px system-ui, sans-serif'
      context.textAlign = 'center'
      context.lineWidth = 5
      context.strokeStyle = '#fffdf7'
      const mark = fear > 0.65 ? '!' : '?'
      context.strokeText(mark, first.x, y)
      context.fillStyle = fear > 0.65 ? '#c8431f' : '#23302b'
      context.fillText(mark, first.x, y)
    }
    context.globalAlpha = 1
  }

  /** The nearest thing worth walking to, if it's out of view. */
  hint(
    me: { x: number; y: number },
    view: View,
  ): { text: string; x: number; y: number } | undefined {
    const inside = ({ x, y }: Spot) =>
      x > view.x + 30 &&
      x < view.x + view.wide - 30 &&
      y > view.y + 60 &&
      y < view.y + view.tall - 60
    if (this.groups.some(({ fled }) => !fled)) return
    const near = [...this.signs.values()]
      .map(({ spot }) => spot)
      .filter((spot) => this.isLive(spot) && this.isAble(spot.kind))
      .sort(
        (a, b) =>
          Number(b.i === this.lead) - Number(a.i === this.lead) ||
          Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y),
      )[0]
    if (!near || inside(near)) return
    return {
      text:
        near.i === this.lead ? `Your quest: ${HINTS[near.kind].toLowerCase()}` : HINTS[near.kind],
      x: near.x,
      y: near.y,
    }
  }

  /** The nearest spot of some kinds with anything to find, and how far it is */
  nearest(me: { x: number; y: number }, test: (kind: SpotKind) => boolean) {
    let best: Spot | undefined
    let least = Infinity
    for (const spot of this.spots) {
      if (!test(spot.kind) || !this.isLive(spot)) continue
      const away = Math.hypot(spot.x - me.x, spot.y - me.y)
      if (away < least) [best, least] = [spot, away]
    }
    return best && { spot: best, away: least }
  }
}

const WAYS = [
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
  'north',
  'north-east',
]
/** The nearest compass point to a direction */
export const wayOf = (x: number, y: number) =>
  WAYS[(Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8] as string

/** `Red deer, three together` or `Robin` */
export function nameOf(animal: AnimalSeed, many: number): string {
  const name = animal.name
  if (many < 2) return name
  const words = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']
  return `${name}, ${words[many] ?? many} together`
}
