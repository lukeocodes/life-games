import { describe, expect, it } from 'vitest'
import { CHOICES } from '../art/person.ts'
import { DYES, wearPicture } from '../art/things.ts'
import { memoryDisk } from '../device/disk.ts'
import { createSaves } from '../device/saves.ts'
import { gameData, readSeeds } from '../seeds/read.ts'
import { countClothes, isOn, piecesIn, piecesOf, startersIn, UNDYED } from './clothes.ts'
import { guideTo } from './data.ts'
import { createPlay } from './play.ts'
import type { Looks, Save } from './save.ts'

const data = gameData(readSeeds())
const { kit, world } = guideTo(data)
const play = createPlay(data)
const clothes = world.kit.filter(({ kind }) => kind === 'wear')
const NOW = Date.UTC(2026, 5, 1, 12)
const YOU = 'guest-you'

async function playing(looks: Looks = {}, change: (save: Save) => void = () => {}) {
  const disk = memoryDisk()
  let now = NOW
  const saves = createSaves(disk, play, 'a-release', () => (now += 1000))
  await saves.begin(YOU, { town: 'GB-ENG-T1', looks })
  const name = `save/${YOU}`
  const edit = async (act: (save: Save) => void) => {
    const kept = (await disk.get(name)) as { save: Save }
    act(kept.save)
    await disk.write({ [name]: kept })
  }
  await edit(change)
  const act = (what: string, body = {}) => saves.act(YOU, what, body)
  return { act, edit }
}

describe('the clothes there are', () => {
  it('only have parts and colours that can be drawn', () => {
    for (const { id, wear } of clothes) {
      for (const [part, choice] of Object.entries(wear))
        expect(
          CHOICES[part]?.options.map((each) => each.id),
          `${id} ${part}`,
        ).toContain(choice)
      const pieces = piecesIn(wear)
      expect(Object.assign({}, ...pieces.map(({ looks }) => looks)), id).toEqual(wear)
      for (const { part, looks } of pieces)
        expect(wearPicture(part, looks[part] ?? '', looks).length, id).toBeGreaterThan(0)
      // Anything that comes in several colours says which
      for (const { part, looks } of pieces)
        if (DYES[part] && !UNDYED.includes(looks[part] ?? ''))
          expect(looks[DYES[part]], `${id} ${part}`).toBeDefined()
    }
  })

  it('are for sale, to start in, or come with an achievement', () => {
    const gifts = world.achievements.flatMap(({ gift }) => gift || [])
    expect(new Set(gifts).size).toBe(gifts.length)
    for (const gift of gifts) expect(kit.get(gift), gift).toMatchObject({ kind: 'wear', price: 0 })
    for (const { id, shop, price } of clothes) {
      if (shop === 'clothes' || shop === 'outdoor') expect(price, id).toBeGreaterThan(0)
      else if (shop !== 'start' && id !== 'glasses') expect(gifts, id).toContain(id)
    }
    // What's only for achievements looks like nothing in a shop
    const sold = clothes.filter(({ price }) => price).flatMap(({ wear }) => piecesIn(wear))
    for (const gift of gifts)
      for (const piece of piecesIn(kit.get(gift)?.wear ?? {}))
        expect(
          sold.some(({ looks }) => isOn(piece, looks)),
          gift,
        ).toBe(false)
  })

  it('are enough to earn everything there is for owning them', () => {
    const all = countClothes({ kit: clothes.map(({ id }) => id), clothes: {}, receipt: [] }, kit)
    expect(all).toBeGreaterThan(70)
  })
})

describe('getting dressed', () => {
  it('starts in the outfit they chose, and owns it', async () => {
    const safari = startersIn(world.kit).find(({ id }) => id === 'safari')
    const { act } = await playing({ hair: 'curly', ...safari?.wear, glasses: 'sunglasses' })
    const { me } = await act('signs')
    expect(me.looks).toMatchObject({ hair: 'curly', hat: 'sun-hat', glasses: 'none' })
    expect(me.kit).toEqual(['first-camera', 'glasses', 'safari'])
  })

  it('can change clothes, but not the rest of them, and only into what they own', async () => {
    const { act } = await playing({ hair: 'curly', skin: 'tone-5' }, (save) => {
      save.coins = 1000
    })
    const before = (await act('signs')).me.looks
    expect((await act('looks', { looks: { hair: 'bob', skin: 'tone-1' } })).me.looks).toEqual(
      before,
    )
    expect((await act('looks', { looks: { hat: 'cap', hatColour: 'red' } })).me.looks.hat).toBe(
      'none',
    )
    await act('buy', { id: 'cap-red' })
    const cap = { hat: 'cap', hatColour: 'red' }
    expect((await act('looks', { looks: cap })).me.looks).toEqual({ ...before, ...cap })
    // Another colour is another cap
    expect((await act('looks', { looks: { ...cap, hatColour: 'blue' } })).me.looks.hat).toBe('none')
  })

  it('takes off what goes back to the shop', async () => {
    const { act } = await playing({}, (save) => {
      save.coins = 1000
    })
    await act('buy', { id: 'rain-jacket' })
    const { wear = {} } = kit.get('rain-jacket') ?? {}
    expect((await act('looks', { looks: wear })).me.looks.coat).toBe('rain-jacket')
    const { me } = await act('refund', { id: 'rain-jacket' })
    expect(me.looks.coat).toBe('none')
    expect(me.coins).toBe(1000)
  })

  it('keeps what someone had on before clothes were things to own', async () => {
    const worn = {
      hat: 'cap',
      hatColour: 'purple',
      top: 'pink',
      coat: 'camouflage-jacket',
      coatColour: 'navy',
      legs: 'skirt',
      legsColour: 'orange',
      feet: 'quiet-boots',
      shoes: 'red',
      bag: 'none',
      bagColour: 'moss',
      glasses: 'sunglasses',
      hair: 'headscarf',
    }
    const { act } = await playing({}, (save) => {
      save.kit = ['first-camera', 'quiet-boots', 'camouflage']
      save.looks = { ...save.looks, ...worn }
      delete save.looks.scarfColour
      delete (save as Partial<Save>).clothes
    })
    const { me } = await act('signs')
    expect(me.looks).toMatchObject({ ...worn, scarfColour: 'purple' })
    // Taking off what came from the shop leaves something to wear
    const shoes = { feet: 'walking-boots', shoes: 'red' }
    expect((await act('looks', { looks: shoes })).me.looks).toMatchObject({ ...shoes, hat: 'cap' })
    expect(piecesOf(me, kit).map(({ name }) => name)).toContain('Purple cap')
  })
})

describe('clothes and achievements', () => {
  it('gives the clothes that come with one, even to someone who had it already', async () => {
    const { act } = await playing({}, (save) => {
      save.done['first-fish'] = 1
      save.earned = 20_000
    })
    const { me, news } = await act('wait', { hours: 1 })
    expect(me.kit).toEqual(expect.arrayContaining(['bucket-hat', 'gold-jacket']))
    expect(news).toContainEqual({ kind: 'achievement', id: 'earned', pay: 0, gift: 'gold-jacket' })
  })

  it('counts clothes once they can’t go back', async () => {
    const { act } = await playing({}, (save) => {
      save.coins = 5000
    })
    for (const id of ['seaside', 'midwinter']) await act('buy', { id })
    expect((await act('buy', { id: 'cap-red' })).me.done['clothes-15']).toBeUndefined()
    const { me } = await act('wait', { hours: 1 })
    expect(me.done['clothes-15']).toBeDefined()
    expect(me.kit).toContain('star-glasses')
  })
})
