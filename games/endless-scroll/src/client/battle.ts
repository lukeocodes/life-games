/** A fight, acted out from what the rules say happened. */
import type { Depth, Pose } from '@life-games/art/rpg'
import {
  BOOSTS,
  type Boost,
  ENEMIES,
  FIGHTS,
  type Intent,
  ITEM_IDS,
  ITEMS,
  SKILLS,
  type SkillId,
} from '../game/data.ts'
import { type Action, type Event, intentOf, known, stats } from '../game/rules.ts'
import { drawText, measure, wrap } from './font.ts'
import type { Play } from './play.ts'
import { HEIGHT, HUE, type Hue, type Screen, WIDTH } from './screen.ts'
import { bigDot, enemyFlash, enemy as enemySprite, hall, lookOf } from './sprites.ts'
import type { Layer, Stage } from './stage.ts'

export type Outcome = 'won' | 'fainted' | 'finished'

const NEXT: Record<Intent, string> = {
  hit: 'will hit you',
  flurry: 'three quick hits',
  windup: 'is winding up',
  heavy: 'a huge hit',
  steal: 'wants your gold',
  heal: 'will patch itself up',
  shield: 'will hide',
  burn: 'will burn you',
  copy: 'will copy you',
}
const DOES: Record<Intent, string> = {
  hit: 'hits out.',
  flurry: 'goes for three in a row.',
  windup: 'winds up for something big.',
  heavy: 'lets go.',
  steal: 'grabs at your gold.',
  heal: 'patches itself up.',
  shield: 'hides. Hits will do half until your next turn is over.',
  burn: 'breathes fire.',
  copy: 'does what you just did.',
}
const HUES: Hue[] = ['blue', 'purple', 'green', 'red', 'blue', 'orange', 'blue', 'purple']
const MENU = { x: 104, y: 150, w: 146, h: 68 }

type Float = { text: string; x: number; y: number; age: number; colour: string; size: number }

class Fight implements Layer {
  readonly id
  private pose: Pose = 'ready'
  private dotX = 0
  private foeX = 0
  private foeHurt = 0
  private dotHurt = 0
  private foeGone = 0
  private shake = 0
  private floats: Float[] = []
  private stop: { y: number } | undefined
  private words = ''
  private health: number
  private foeHealth: number
  private readonly foeMost: number
  private ink: number
  private angry = false
  private guarded = false
  private intent: string

  constructor(
    private readonly stage: Stage,
    private readonly play: Play,
    private readonly depth: Depth,
  ) {
    const battle = play.run.battle
    if (!battle) throw new Error('No fight to show')
    this.id = battle.enemy
    this.health = play.run.health
    this.ink = play.run.ink
    this.foeHealth = battle.health
    this.foeMost = ENEMIES[battle.enemy].health
    this.intent = NEXT[intentOf(battle)]
  }

  tick(): void {
    for (const float of this.floats) float.age++
    this.floats = this.floats.filter(({ age }) => age < 46)
    if (this.foeHurt > 0) this.foeHurt--
    if (this.dotHurt > 0) this.dotHurt--
    if (this.shake > 0) this.shake--
    if (this.foeGone > 0) this.foeGone++
    if (this.stop && this.stop.y < 0) this.stop.y += 11
    this.dotX *= 0.8
    this.foeX *= 0.8
  }

  private float(text: string, who: 'dot' | 'enemy', colour: string, size = 1, down = 0): void {
    const x = who === 'dot' ? 58 : 184
    this.floats.push({
      text,
      x: x + ((this.floats.length % 3) - 1) * 16,
      y: (who === 'dot' ? 70 : 78) + down,
      age: 0,
      colour,
      size,
    })
  }

  /** Words in the bottom card. They move on by themselves, or sooner if asked. */
  async line(text: string, linger = 26): Promise<void> {
    this.words = text
    this.stage.announce(text)
    const until = this.stage.time + linger + text.length * 0.8
    await this.stage.wait(8)
    while (this.stage.time < until) {
      await this.stage.wait(1)
      if (this.skip) break
    }
    this.skip = false
  }
  private skip = false
  update(): void {
    const { input } = this.stage
    if (input.pressed.has('ok') || input.tap) this.skip = true
  }

  async round(events: Event[]): Promise<void> {
    const { stage } = this
    const foe = ENEMIES[this.id].name
    this.guarded = false
    for (const event of events) {
      switch (event.type) {
        case 'say':
          await this.line(event.text, 40)
          break
        case 'move':
          if (event.who === 'dot') await this.dotMoves(event.move)
          else {
            await this.line(`${foe} ${DOES[event.move as Intent]}`)
            if (!['windup', 'heal', 'shield'].includes(event.move)) this.foeX = -26
          }
          break
        case 'hurt':
          await this.hurt(event)
          break
        case 'heal':
          if (event.who === 'dot') this.health += event.amount
          else this.foeHealth += event.amount
          this.float(`+${event.amount}`, event.who, HUE.green, 2)
          stage.sound.play('heal')
          await stage.wait(24)
          break
        case 'ink':
          this.ink += event.amount
          this.float(`+${event.amount} ink`, 'dot', '#8795ff')
          await stage.wait(10)
          break
        case 'gold':
          if (event.amount < 0) {
            this.float(`${event.amount} gold`, 'dot', HUE.orange, 1, 18)
            stage.sound.play('coin')
            await stage.wait(16)
          }
          break
        case 'status':
          await this.status(event.status)
          break
        case 'fainted':
          this.pose = 'asleep'
          stage.sound.music(undefined)
          stage.sound.play('faint')
          await this.line('Dot needs a lie down.', 80)
          break
        case 'won':
          this.foeGone = 1
          this.pose = 'cheer'
          stage.sound.play('coin')
          await this.line(`You find ${event.gold} gold.`, 34)
          break
        default:
          break
      }
    }
  }

  private async dotMoves(move: string): Promise<void> {
    const { stage } = this
    if (move === 'attack') {
      this.words = 'Dot attacks.'
      this.pose = 'swing'
      this.dotX = 34
      await stage.wait(9)
    } else if (move === 'guard') {
      this.pose = 'guard'
      this.guarded = true
      stage.sound.play('guard')
      await this.line('Dot tucks in and waits.', 12)
    } else if (move in ITEMS) {
      this.pose = 'drink'
      await this.line(`${ITEMS[move as keyof typeof ITEMS].name}. That helps.`, 14)
    } else {
      const { name } = SKILLS[move as SkillId]
      this.pose = 'cheer'
      this.ink = this.play.run.ink
      await this.line(`${name}.`, 12)
      if (move === 'fullstop') {
        this.stop = { y: -130 }
        stage.sound.play('windup')
        await stage.wait(12)
        this.shake = 16
      }
      if (move === 'question') this.float('?', 'enemy', HUE.orange, 5)
      if (move === 'comma') this.float(',', 'dot', HUE.green, 5)
      if (move === 'exclaim') {
        this.pose = 'swing'
        this.dotX = 40
        this.float('!!!', 'enemy', HUE.red, 5)
      }
      await stage.wait(6)
    }
  }

  private async hurt({ who, amount, critical, soft }: Event & { type: 'hurt' }): Promise<void> {
    const { stage } = this
    if (who === 'enemy') {
      this.foeHealth = Math.max(0, this.foeHealth - amount)
      this.foeHurt = 16
      this.foeX = 8
      stage.sound.play(critical ? 'crit' : 'hit')
      if (critical) this.shake = 12
    } else {
      this.health = Math.max(0, this.health - amount)
      this.dotHurt = 16
      this.dotX = -10
      if (!this.guarded) this.pose = 'hurt'
      stage.sound.play(soft ? 'guard' : 'hurt')
      if (amount > stats(this.play.run).health * 0.3) this.shake = 14
    }
    this.float(`${amount}${critical ? '!' : ''}`, who, critical ? HUE.orange : '#fafafa', 2)
    await stage.wait(critical ? 22 : 15)
    this.stop = undefined
    if (who === 'enemy' || !this.guarded) this.pose = this.guarded ? 'guard' : 'ready'
  }

  private async status(status: string): Promise<void> {
    const { stage } = this
    if (status === 'stunned') await this.line('They stop to think about it.', 24)
    if (status === 'burn') {
      this.float('Burning', 'dot', HUE.orange)
      await stage.wait(16)
    }
    if (status === 'windup') {
      stage.sound.play('windup')
      await stage.wait(18)
    }
    if (status === 'angry') {
      this.angry = true
      this.shake = 30
      stage.sound.play('crit')
      await stage.wait(34)
    }
  }

  /** The end of a round: show what's coming next, and make sure nothing has drifted. */
  settle(): void {
    const { run } = this.play
    this.pose = this.pose === 'asleep' || this.pose === 'cheer' ? this.pose : 'ready'
    this.words = ''
    if (!run.battle) return
    this.health = run.health
    this.ink = run.ink
    this.foeHealth = run.battle.health
    this.intent = NEXT[intentOf(run.battle)]
  }

  draw(screen: Screen): void {
    const { stage } = this
    const { ctx } = screen
    const jolt =
      stage.calm || this.shake === 0
        ? 0
        : (this.shake % 4 < 2 ? 1 : -1) * Math.min(3, this.shake / 4)
    screen.fill(0, 0, WIDTH, HEIGHT, '#0a0a0a')
    ctx.save()
    ctx.translate(Math.round(jolt), 0)
    screen.draw(hall(this.depth), 0, 0)

    const shadow = (cx: number, y: number, w: number) => {
      ctx.fillStyle = '#00000066'
      for (const [dw, dy] of [
        [0, 0],
        [6, 1],
        [6, -1],
        [16, 2],
        [16, -2],
      ] as const)
        ctx.fillRect(cx - (w - dw) / 2, y + dy, w - dw, 1)
    }

    // The enemy, bobbing, flashing when hit, and scattering when beaten
    const boss = this.id === 'algorithm'
    const look = [0, 0, -2, -3, -2, 0][Math.floor(stage.time / 30) % 6] as number
    const image = enemySprite(this.id, this.angry, boss ? look : 0)
    const bob = stage.calm ? 0 : Math.round(Math.sin(stage.time / 20) * (boss ? 1 : 2))
    const ex = Math.round((boss ? 178 : 184) - image.width / 2 + this.foeX)
    const ey = 139 - image.height
    if (this.foeGone < 40) {
      if (!boss) shadow(ex + image.width / 2, 138, image.width * 0.7)
      const flash = this.foeHurt > 10 && !stage.calm
      const shown = flash ? enemyFlash(this.id) : image
      if (this.foeGone === 0) screen.draw(shown, ex, ey + bob - 2)
      else
        for (let y = 0; y < image.height; y += 2) {
          // Line by line, as if being scrolled away
          const away = this.foeGone * this.foeGone * 0.12 * (y % 4 === 0 ? 1 : -1)
          ctx.globalAlpha = Math.max(0, 1 - this.foeGone / 40)
          ctx.drawImage(image, 0, y, image.width, 2, Math.round(ex + away), ey + y, image.width, 2)
          ctx.globalAlpha = 1
        }
    }
    if (this.stop) {
      const r = 26
      const cy = 100 + Math.min(0, this.stop.y)
      ctx.fillStyle = HUE.red
      for (let y = -r; y <= r; y++) {
        const half = Math.round(Math.sqrt(r * r - y * y))
        ctx.fillRect(184 - half, cy + y, half * 2, 1)
      }
    }

    const dx = Math.round(4 + this.dotX)
    shadow(dx + 45, 137, 46)
    if (!(this.dotHurt > 0 && this.dotHurt % 4 < 2 && !stage.calm))
      screen.draw(bigDot(this.pose, lookOf(this.play.run)), dx, 60)

    for (const { text, x, y, age, colour, size } of this.floats) {
      const rise = Math.round(Math.min(18, age * 1.4))
      const tx = Math.round(x - (measure(text) * size) / 2)
      for (const [ox, oy] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
        [1, 1],
      ] as const)
        drawText(ctx, text, tx + ox * size, y - rise + oy * size, { colour: '#0a0a0a', size })
      drawText(ctx, text, tx, y - rise, { colour, size })
    }
    ctx.restore()
    this.drawCards(screen)
  }

  private drawCards(screen: Screen): void {
    const { run } = this.play
    const { name } = ENEMIES[this.id]
    screen.card(6, 6, 122, 38)
    screen.name(name, 14, 12, HUES[FIGHTS.indexOf(this.id)] ?? 'red')
    screen.bar(14, 26, 106, this.foeHealth / this.foeMost, HUE.red)
    if (this.foeGone === 0)
      screen.text(`Next: ${this.intent}`, 14, 33, { colour: screen.look.quiet })

    const most = stats(run)
    screen.card(6, 150, 94, 68)
    screen.name('Dot', 14, 157, 'red')
    screen.right(`Level ${run.level}`, 92, 157, { colour: screen.look.quiet })
    screen.text('Health', 14, 174)
    screen.right(`${this.health}/${most.health}`, 92, 174)
    screen.bar(14, 184, 78, this.health / most.health, HUE.red)
    screen.text('Ink', 14, 195)
    screen.right(`${this.ink}/${most.ink}`, 92, 195)
    screen.bar(14, 205, 78, this.ink / most.ink, HUE.blue)

    screen.card(MENU.x, MENU.y, MENU.w, MENU.h)
    screen.lines(wrap(this.words, MENU.w - 20).slice(0, 4), MENU.x + 10, MENU.y + 10)
  }
}

/** Ask for a move, going back up from the lists of skills and items. */
async function command(
  stage: Stage,
  play: Play,
  last: number,
): Promise<{ action: Action; at: number }> {
  while (true) {
    const { run } = play
    const skills = known(run)
    const at =
      (await stage.choose(
        [
          { label: 'Attack', about: 'Hit them with your pen.' },
          {
            label: 'Skill',
            about: skills.length ? 'Uses ink.' : 'You learn one at level 2.',
            off: skills.length === 0,
          },
          { label: 'Guard', about: 'Take far less harm, and get 3 ink back.' },
          {
            label: 'Item',
            about: `${run.bag.tea} tea, ${run.bag.pot} ink`,
            off: run.bag.tea + run.bag.pot === 0,
          },
        ],
        { ...MENU, columns: 2, start: last },
        false,
      )) ?? 0
    if (at === 0) return { action: 'attack', at }
    if (at === 2) return { action: 'guard', at }
    if (at === 1) {
      const picked = await stage.choose(
        skills.map((id) => ({
          label: SKILLS[id].name,
          note: `${SKILLS[id].ink}`,
          about: SKILLS[id].about,
          again: 'Tap again to use.',
          off: SKILLS[id].ink > run.ink,
        })),
        { ...MENU, columns: 2 },
      )
      const id = skills[picked ?? -1]
      if (id) return { action: `skill:${id}`, at }
    } else {
      const picked = await stage.choose(
        ITEM_IDS.map((id) => ({
          label: ITEMS[id].name,
          note: `${run.bag[id]}`,
          about: ITEMS[id].about,
          again: 'Tap again to use.',
          off: run.bag[id] < 1,
        })),
        { ...MENU },
      )
      const id = ITEM_IDS[picked ?? -1]
      if (id) return { action: `use:${id}`, at }
    }
    last = at
  }
}

/** Bars close over the screen, and open on the fight. */
async function wipe(stage: Stage, change: () => void): Promise<void> {
  let part = 0
  let way = 1
  const bars: Layer = {
    tick: () => {
      part = Math.max(0, Math.min(1, part + way * 0.05))
    },
    draw: (screen) => {
      for (let i = 0; i < 14; i++) {
        const w = Math.round(WIDTH * part)
        screen.fill(i % 2 ? 0 : WIDTH - w, i * 16, w, 16, '#0a0a0a')
      }
    },
  }
  stage.push(bars)
  await stage.wait(24)
  stage.remove(bars)
  change()
  stage.push(bars)
  way = -1
  await stage.wait(22)
  stage.remove(bars)
}

export async function fight(stage: Stage, play: Play, depth: Depth): Promise<Outcome> {
  stage.sound.music(undefined)
  stage.sound.play('encounter')
  const before = play.run.battle ? [] : play.do('fight')
  const layer = new Fight(stage, play, depth)
  await wipe(stage, () => stage.push(layer))
  stage.sound.music(layer.id === 'algorithm' ? 'boss' : 'battle')
  await layer.round(before)
  layer.settle()

  let last = 0
  while (play.run.battle) {
    const { action, at } = await command(stage, play, last)
    last = at
    await layer.round(play.do(action))
    layer.settle()
  }

  let outcome: Outcome = 'fainted'
  if (play.run.finished) outcome = 'finished'
  else if (play.run.growing) {
    outcome = 'won'
    await levelUp(stage, play)
  }
  await stage.fade(() => {
    stage.remove(layer)
  })
  return outcome
}

/** A level for every fight, and a choice of what to do with it. */
export async function levelUp(stage: Stage, play: Play): Promise<void> {
  const { run } = play
  stage.sound.music(undefined)
  stage.sound.play('level')
  const learned = known(run).find((id) => SKILLS[id].level === run.level)
  const card: Layer = {
    draw: (screen) => {
      screen.dim(0.5)
      screen.card(36, 34, 184, learned ? 58 : 34)
      screen.centred(`Level ${run.level}`, 128, 43, { size: 2 })
      if (learned) {
        screen.centred(`New skill: ${SKILLS[learned].name}`, 128, 65, { bold: true })
        screen.centred(SKILLS[learned].about, 128, 77, { colour: screen.look.quiet })
      }
    },
  }
  stage.push(card)
  stage.announce(
    `Level ${run.level}.${learned ? ` New skill: ${SKILLS[learned].name}. ${SKILLS[learned].about}` : ''}`,
  )
  await stage.wait(30)
  const boosts = Object.keys(BOOSTS) as Boost[]
  const picked = await stage.choose(
    boosts.map((id) => ({ label: BOOSTS[id].name, note: BOOSTS[id].about })),
    { x: 36, y: learned ? 100 : 76, w: 184, title: 'How do you want to grow?' },
    false,
  )
  play.do(`grow:${boosts[picked ?? 0] as Boost}`)
  stage.remove(card)
}
