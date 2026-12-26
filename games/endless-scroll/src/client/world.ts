/** Walking about: the town and the floors of the Endless Scroll. */
import type { Facing } from '@life-games/art/rpg'
import { CHESTS, FIGHTS, GEAR, GEAR_IDS, ITEM_IDS, ITEMS, SKILLS } from '../game/data.ts'
import { known, stats } from '../game/rules.ts'
import { fight, levelUp } from './battle.ts'
import { measure } from './font.ts'
import { DIRECTIONS } from './input.ts'
import { type GameMap, isBoss, isOpen, MAPS, route, type Thing, thingAt } from './maps.ts'
import type { Play } from './play.ts'
import { HEIGHT, HUE, type Hue, type Screen, WIDTH } from './screen.ts'
import { ground, smallDot, thingSprite, tree } from './sprites.ts'
import type { Layer, Stage } from './stage.ts'

const T = 16
/** Ticks to walk one tile. */
const PACE = 11
const STEPS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const
const FOLK_HUES: Record<string, Hue> = {
  explore: 'orange',
  groups: 'green',
  chat: 'purple',
  notifications: 'red',
  seedling: 'red',
  halves: 'red',
  dog: 'blue',
}

export class World implements Layer {
  private map: GameMap
  private x: number
  private y: number
  private facing: Facing = 'down'
  /** How far through a step, from 0 to 1, and where it began. */
  private step = 1
  private from = { x: 0, y: 0 }
  private walked = 0
  private plan: { x: number; y: number }[] = []
  private goal: Thing | undefined
  private busy = false
  private title = 0
  private early: Facing | undefined
  /** Where things you can meet were last drawn, back to front. */
  private pictures: { thing: Thing; x: number; y: number; w: number; h: number }[] = []

  constructor(
    private readonly stage: Stage,
    private readonly play: Play,
    private readonly finished: () => void,
  ) {
    this.map = MAPS[play.place.map]
    this.x = play.place.x
    this.y = play.place.y
    this.from = { x: this.x, y: this.y }
    this.arrive()
    // The page was closed in the middle of a fight, or before a level was spent.
    const { battle, growing } = play.run
    if (battle || growing)
      void this.during(async () => {
        await stage.wait(20)
        if (growing) return levelUp(stage, play)
        const thing = this.map.things.find((t) => t.kind === 'enemy' && t.fight === play.run.won)
        if (thing?.kind === 'enemy') await this.battle(thing, true)
      })
  }

  private arrive(): void {
    this.stage.sound.music(this.map.depth === undefined ? 'town' : 'scroll')
    this.stage.screen.theme = this.map.depth === undefined ? 'light' : 'dark'
    this.title = 130
    this.stage.announce(this.map.name)
  }

  /** Run something the player can't walk away from. */
  async during(work: () => Promise<void>): Promise<void> {
    this.busy = true
    this.plan = []
    this.goal = undefined
    try {
      await work()
    } finally {
      this.busy = false
    }
  }

  tick(): void {
    if (this.title > 0) this.title--
    if (this.step < 1) {
      this.step = Math.min(1, this.step + 1 / PACE)
      if (this.step === 1) this.landed()
    }
  }

  update(): void {
    if (this.busy) return
    const { input } = this.stage
    if (this.step < 1) {
      // A quick press while still walking is meant for the next step.
      this.early = DIRECTIONS.find((d) => input.pressed.has(d)) ?? this.early
      return
    }
    if (input.pressed.has('back')) {
      void this.during(() => this.openBag())
      return
    }
    if (input.tap) {
      const { ox, oy } = this.camera()
      const [x, y] = [input.tap.x + ox, input.tap.y + oy]
      // Tall things reach over the tiles behind them, so go by the picture first.
      const seen = this.pictures.findLast(
        (p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h,
      )
      const to = seen?.thing ?? { x: Math.floor(x / T), y: Math.floor(y / T) }
      this.plan = route(this.map, this.play.run.won, { x: this.x, y: this.y }, to) ?? []
      this.goal = thingAt(this.map, this.play.run.won, to.x, to.y)
      if (this.goal && this.plan.length === 0 && this.beside(this.goal)) {
        this.meetGoal()
        return
      }
    }
    const held =
      DIRECTIONS.find((d) => input.pressed.has(d)) ??
      this.early ??
      DIRECTIONS.find((d) => input.held.has(d))
    this.early = undefined
    if (held) {
      this.plan = []
      this.goal = undefined
      this.go(held)
      return
    }
    if (input.pressed.has('ok')) {
      const [dx, dy] = STEPS[this.facing]
      const thing = thingAt(this.map, this.play.run.won, this.x + dx, this.y + dy)
      if (thing) void this.meet(thing)
      return
    }
    const next = this.plan.shift()
    if (next) this.go(this.towards(next.x, next.y))
  }

  private towards(x: number, y: number): Facing {
    if (Math.abs(x - this.x) > Math.abs(y - this.y)) return x > this.x ? 'right' : 'left'
    return y > this.y ? 'down' : 'up'
  }

  private beside(thing: Thing): boolean {
    return DIRECTIONS.some(
      (d) =>
        thingAt(this.map, this.play.run.won, this.x + STEPS[d][0], this.y + STEPS[d][1]) === thing,
    )
  }

  private meetGoal(): void {
    const { goal } = this
    this.goal = undefined
    if (!goal) return
    for (const d of DIRECTIONS)
      if (thingAt(this.map, this.play.run.won, this.x + STEPS[d][0], this.y + STEPS[d][1]) === goal)
        this.facing = d
    void this.meet(goal)
  }

  private go(facing: Facing): void {
    this.facing = facing
    const [dx, dy] = STEPS[facing]
    const [x, y] = [this.x + dx, this.y + dy]
    const thing = thingAt(this.map, this.play.run.won, x, y)
    // Walking into a fight starts it. Anything else waits to be asked.
    if (thing?.kind === 'enemy') return void this.meet(thing)
    if (thing || !isOpen(this.map, x, y)) return
    this.from = { x: this.x, y: this.y }
    this.x = x
    this.y = y
    this.step = 0
    this.walked++
    if (this.walked % 2 === 0) this.stage.sound.play('step')
  }

  private landed(): void {
    const way = this.map.things.find((t) => t.kind === 'way' && t.x === this.x && t.y === this.y)
    if (way?.kind === 'way') {
      void this.during(async () => {
        await this.travel(way.to, way.at)
      })
      return
    }
    this.play.place = { map: this.map.id, x: this.x, y: this.y }
    this.play.save()
    if (this.plan.length === 0 && this.goal && this.beside(this.goal)) this.meetGoal()
  }

  private async travel(to: GameMap['id'], at: 'start' | 'end'): Promise<void> {
    this.stage.sound.play('back')
    await this.stage.fade(() => {
      this.map = MAPS[to]
      const spot = this.map[at]
      // Stand just inside, not on the stairs.
      const dy =
        at === 'start'
          ? this.map.depth === undefined
            ? 0
            : -1
          : this.map.depth === undefined
            ? 0
            : 1
      this.x = spot.x
      this.y = spot.y + dy
      this.from = { x: this.x, y: this.y }
      this.step = 1
      this.facing = at === 'start' ? 'up' : 'down'
      this.play.place = { map: to, x: this.x, y: this.y }
      this.play.save()
      this.arrive()
    })
  }

  private meet(thing: Thing): Promise<void> {
    return this.during(async () => {
      const { stage, play } = this
      switch (thing.kind) {
        case 'folk':
          for (const line of thing.says) await stage.say(line, thing.name, FOLK_HUES[thing.id])
          return
        case 'sign':
          for (const line of thing.says) await stage.say(line)
          return
        case 'statue':
          return stage.say(
            'A letter and a full stop, both very solid. Someone polishes the full stop.',
          )
        case 'house':
          if (!thing.bed) return stage.say(thing.says?.[0] ?? 'Nobody is in.')
          await stage.say('A bed, a kettle, and no screens at all.')
          return this.rest()
        case 'shop':
          return this.shop()
        case 'chest': {
          if (play.run.opened.includes(thing.id))
            return stage.say('Empty. You have had what was in it.')
          stage.sound.play('chest')
          play.do(`chest:${thing.id}`)
          const { gold, item, count = 1 } = CHESTS[thing.id]
          const found = item
            ? `${ITEMS[item].name}${count > 1 ? `, ${count} of them` : ''}`
            : `${gold} gold`
          return stage.say(`In the chest: ${found}.`)
        }
        case 'fire':
          await stage.say('A campfire. Someone else got this far, and then sat down for a while.')
          return this.rest()
        case 'enemy':
          return this.battle(thing)
        default:
          return
      }
    })
  }

  private async rest(): Promise<void> {
    const answer = await this.stage.choose([{ label: 'Rest' }, { label: 'Not now' }], {
      x: 160,
      y: 176,
      w: 88,
    })
    if (answer !== 0) return
    await this.stage.fade(() => {
      this.play.do('rest')
      this.stage.sound.play('heal')
    })
    await this.stage.say('Health and ink are full.')
  }

  private async battle(thing: Thing & { kind: 'enemy' }, again = false): Promise<void> {
    if (isBoss(thing) && !again) {
      await this.stage.say(
        'A great eye turns, and finds you. It has been expecting you. It expects everything.',
      )
      const ready = await this.stage.choose([{ label: 'Switch it off' }, { label: 'Step back' }], {
        x: 144,
        y: 176,
        w: 104,
      })
      if (ready !== 0) return
    }
    const outcome = await fight(this.stage, this.play, this.map.depth ?? 0)
    if (outcome === 'finished') return this.finished()
    this.stage.sound.music('scroll')
    if (outcome === 'won') return
    await this.travel(this.map.id, 'start')
    await this.stage.say(
      'You come round at the top of the stairs, rested. Whatever hit you is a little worn out too.',
    )
  }

  private async shop(): Promise<void> {
    const { stage, play } = this
    const keeper = (text: string) => stage.say(text, 'Seedling', 'red')
    await keeper(
      play.actions.some((a) => a.startsWith('buy:'))
        ? 'Back again. Have a look.'
        : 'Everything here is made to last. Have a look. You have enough for two good things.',
    )
    let start = 0
    while (true) {
      const { gold, gear, bag } = play.run
      const goods = [
        ...GEAR_IDS.map((id) => {
          const worn = gear[GEAR[id].slot] === id
          return {
            action: `buy:${id}` as const,
            label: GEAR[id].name,
            note: worn ? 'Yours' : `${GEAR[id].price}`,
            about: GEAR[id].about,
            again: 'Tap again to buy.',
            off: worn || GEAR[id].price > gold,
          }
        }),
        ...ITEM_IDS.map((id) => ({
          action: `buy:${id}` as const,
          label: `${ITEMS[id].name} (${bag[id]})`,
          note: `${ITEMS[id].price}`,
          about: ITEMS[id].about,
          again: 'Tap again to buy.',
          off: ITEMS[id].price > gold,
        })),
      ]
      const picked = await stage.choose(
        [...goods, { label: 'Leave', about: 'Back to the square.' }],
        {
          x: 48,
          y: 24,
          w: 160,
          title: `Stall: ${gold} gold`,
          start,
        },
      )
      const bought = goods[picked ?? -1]
      if (!bought) break
      start = picked ?? 0
      play.do(bought.action)
      stage.sound.play('coin')
    }
    await keeper(
      play.run.gear.pen
        ? 'Mind how you go.'
        : 'Going down there with a pencil. Well. Mind how you go.',
    )
  }

  private async openBag(): Promise<void> {
    const { stage, play } = this
    const sheet: Layer = { draw: (screen) => this.drawSheet(screen) }
    stage.push(sheet)
    while (true) {
      const { bag } = play.run
      const { on } = stage.sound
      const picked = await stage.choose(
        [
          {
            label: `Drink tea (${bag.tea})`,
            off: bag.tea < 1 || play.run.health >= stats(play.run).health,
          },
          {
            label: `Use ink pot (${bag.pot})`,
            off: bag.pot < 1 || play.run.ink >= stats(play.run).ink,
          },
          { label: on ? 'Turn sound off' : 'Turn sound on' },
          { label: 'Close' },
        ],
        { x: 128, y: 138, w: 112 },
      )
      if (picked === 0 || picked === 1) {
        play.do(picked === 0 ? 'use:tea' : 'use:pot')
        stage.sound.play('heal')
      } else if (picked === 2) stage.sound.toggle()
      else break
    }
    stage.remove(sheet)
  }

  private drawSheet(screen: Screen): void {
    const { run } = this.play
    const now = stats(run)
    screen.dim()
    screen.card(16, 14, 224, 118)
    screen.name(`Dot, level ${run.level}`, 26, 22, 'red')
    screen.right(`${run.gold} gold`, 230, 22)
    const row = (label: string, value: string, y: number) => {
      screen.text(label, 26, y, { colour: screen.look.quiet })
      screen.right(value, 114, y)
    }
    row('Health', `${run.health} / ${now.health}`, 42)
    screen.bar(26, 52, 88, run.health / now.health, HUE.red)
    row('Ink', `${run.ink} / ${now.ink}`, 62)
    screen.bar(26, 72, 88, run.ink / now.ink, HUE.blue)
    row('Attack', `${now.attack}`, 84)
    row('Defence', `${now.defence}`, 97)
    row('Fights won', `${run.won} of ${FIGHTS.length}`, 110)
    screen.text('Wearing', 130, 42, { colour: screen.look.quiet })
    const { pen, cover, charm } = run.gear
    const worn = [
      pen ? GEAR[pen].name : 'Pencil',
      cover && GEAR[cover].name,
      charm && GEAR[charm].name,
    ].filter(Boolean)
    screen.lines(worn as string[], 130, 54)
    screen.text('Skills', 184, 42, { colour: screen.look.quiet })
    const skills = known(run).map((id) => SKILLS[id].name)
    screen.lines(skills.length ? skills : ['None yet'], 184, 54)
  }

  private spot(): { x: number; y: number } {
    const part = this.step
    return {
      x: (this.from.x + (this.x - this.from.x) * part) * T,
      y: (this.from.y + (this.y - this.from.y) * part) * T,
    }
  }

  private camera(): { ox: number; oy: number } {
    const { x, y } = this.spot()
    const wide = (this.map.rows[0]?.length ?? 0) * T
    const high = this.map.rows.length * T
    const fit = (at: number, view: number, size: number) =>
      size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, at + 8 - view / 2))
    return { ox: Math.round(fit(x, WIDTH, wide)), oy: Math.round(fit(y, HEIGHT, high)) }
  }

  draw(screen: Screen): void {
    const { map, play, stage } = this
    const dark = map.depth !== undefined
    const { ox, oy } = this.camera()
    screen.fill(0, 0, WIDTH, HEIGHT, dark ? '#0a0a0a' : '#b0ecd0')
    screen.draw(ground(map, Math.floor(stage.time / 24) % 2), -ox, -oy)

    const { x, y } = this.spot()
    const items: { y: number; draw: () => void }[] = []
    const pictures: World['pictures'] = []
    const stand = (image: HTMLCanvasElement, cx: number, base: number, shadow: number) => {
      items.push({
        y: base,
        draw: () => {
          const { ctx } = screen
          ctx.fillStyle = dark ? '#00000066' : '#0a0a0a22'
          if (shadow)
            for (const [w, dy] of [
              [shadow, 0],
              [shadow - 4, 1],
              [shadow - 4, -1],
            ] as const)
              ctx.fillRect(cx - w / 2 - ox, base - 2 + dy - oy, w, 1)
          screen.draw(image, cx - image.width / 2 - ox, base - image.height - oy)
        },
      })
    }
    for (const thing of map.things) {
      const id = thing.kind === 'enemy' ? FIGHTS[thing.fight] : undefined
      if (thing.kind === 'enemy' && thing.fight < play.run.won) continue
      const opened = thing.kind === 'chest' && play.run.opened.includes(thing.id)
      const image = thingSprite(thing, id, opened, stage.time)
      if (!image) continue
      const hover =
        thing.kind === 'enemy' && !stage.calm
          ? Math.round(Math.sin(stage.time / 18 + thing.x) * 1.5)
          : 0
      const shadow =
        thing.kind === 'folk'
          ? 14
          : thing.kind === 'enemy'
            ? image.width * 0.6
            : thing.kind === 'chest'
              ? 18
              : 0
      if (thing.kind === 'shop') {
        // Whoever keeps the stall stands inside it.
        const keeper = thingSprite(
          { kind: 'folk', id: 'seedling', x: 0, y: 0, name: '', says: [] },
          undefined,
          false,
          stage.time,
        )
        if (keeper) stand(keeper, thing.x * T + 8, thing.y * T - 1, 0)
      }
      const [cx, base] = [thing.x * T + 8, thing.y * T + (thing.kind === 'cave' ? 16 : 15) + hover]
      stand(image, cx, base, Math.round(shadow))
      // The cave is a way in, so a tap on it is a tap on the ground.
      const { width: w, height: h } = image
      if (thing.kind !== 'cave') pictures.push({ thing, x: cx - w / 2, y: base - h, w, h })
    }
    if (!dark)
      map.rows.forEach((row, ty) => {
        ;[...row].forEach((letter, tx) => {
          if (letter === 'T') stand(tree(tx * 7 + ty * 3), tx * T + 8, ty * T + 15, 20)
        })
      })
    const frame = this.step < 1 ? (Math.floor(this.step * 2) + this.walked * 2) % 4 : 0
    stand(smallDot(this.facing, frame, dark), x + 8, y + 14, 14)
    for (const item of items.sort((a, b) => a.y - b.y)) item.draw()
    this.pictures = pictures.sort((a, b) => a.y + a.h - (b.y + b.h))

    if (dark) this.darkness(screen, x + 8 - ox, y + 4 - oy)
    this.drawTop(screen)
  }

  /** Light only reaches so far down here. */
  private darkness(screen: Screen, cx: number, cy: number): void {
    const { ctx } = screen
    for (const [radius, strength] of [
      [74, 0.22],
      [96, 0.26],
      [122, 0.32],
    ] as const) {
      ctx.fillStyle = `rgba(4,4,12,${strength})`
      for (let y = 0; y < HEIGHT; y += 4) {
        const dy = y + 2 - cy
        const half =
          Math.abs(dy) < radius ? Math.round(Math.sqrt(radius * radius - dy * dy) / 4) * 4 : 0
        const left = Math.round(cx - half)
        const right = Math.round(cx + half)
        if (half === 0) ctx.fillRect(0, y, WIDTH, 4)
        else {
          if (left > 0) ctx.fillRect(0, y, left, 4)
          if (right < WIDTH) ctx.fillRect(right, y, WIDTH - right, 4)
        }
      }
    }
  }

  private drawTop(screen: Screen): void {
    const { run } = this.play
    const now = stats(run)
    screen.card(6, 6, 100, 25)
    screen.text(`Level ${run.level}`, 13, 11, { bold: true })
    screen.right(`${run.gold} gold`, 99, 11, { colour: screen.look.quiet })
    screen.bar(13, 22, 86, run.health / now.health, HUE.red)
    screen.card(214, 6, 36, 18)
    screen.text('Bag', 224, 11)
    if (!this.busy)
      for (const [x, w] of [
        [6, 100],
        [210, 46],
      ] as const)
        screen.hit(x, 0, w, 34, () => void this.during(() => this.openBag()))
    if (this.title > 0) {
      const slide = Math.min(1, this.title / 12, (130 - this.title) / 12)
      const y = HEIGHT - 34 * slide
      const wide = measure(this.map.name, true) + 28
      screen.card(Math.round(128 - wide / 2), y, wide, 24)
      screen.centred(this.map.name, 128, y + 8, { bold: true })
    }
  }
}
