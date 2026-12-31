import { type Recipe, shapeOf } from './recipe.ts'

/** The same shape with everything else left to chance. `roll` gives a number from 0 up to 1. */
export function surprise(shape: string, roll: () => number = Math.random): Recipe {
  const parts: Recipe['parts'] = {}
  const any = <T>(list: T[]) => list[Math.floor(roll() * list.length)] as T
  const found = shapeOf(shape)
  for (const { word, range, choices, many } of found?.parts ?? []) {
    if (range) {
      const [least, most, usual] = range
      // Nearer to usual than not, so most of them still look like something
      const end = roll() < 0.5 ? least : most
      parts[word] = String(Math.round((usual + (end - usual) * roll() * 0.6) * 20) / 20)
    } else if (many) {
      if (roll() < 0.4) parts[word] = any(choices ?? []).id
    } else if (choices) parts[word] = any(choices).id
    else if (roll() < 0.12) parts[word] = ''
  }
  const channel = (n: number) =>
    Math.round(n * 255)
      .toString(16)
      .padStart(2, '0')
  const colour = () => {
    const [hue, strength, light] = [roll() * 6, 0.2 + roll() * 0.6, 0.25 + roll() * 0.6]
    const part = (from: number) => {
      const at = (from + hue) % 6
      return light * (1 - strength * Math.max(0, Math.min(1, at < 3 ? at - 1 : 5 - at)))
    }
    return `#${channel(part(5))}${channel(part(3))}${channel(part(1))}`
  }
  return { shape, parts, colours: (found?.colours ?? []).map(colour), swaps: {} }
}
