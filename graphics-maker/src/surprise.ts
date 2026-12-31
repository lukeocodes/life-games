import { type Recipe, shapeOf } from './recipe.ts'

const hex = (parts: number[]) =>
  `#${parts.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`

/** The same colour further round the colour wheel, and as light or dark as it was */
function turned(colour: string, by: number): string {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((i) =>
    Number.parseInt(colour.slice(i, i + 2), 16),
  )
  const [most, least] = [Math.max(red, green, blue), Math.min(red, green, blue)]
  const wide = most - least
  if (!wide) return colour
  const hue =
    most === red
      ? (green - blue) / wide
      : most === green
        ? 2 + (blue - red) / wide
        : 4 + (red - green) / wide
  const part = (from: number) => {
    const at = (((from + hue + by * 6) % 6) + 6) % 6
    return most - wide * Math.max(0, Math.min(1, at < 3 ? at - 1 : 5 - at))
  }
  return hex([part(5), part(3), part(1)])
}

/**
 * The same shape with everything else left to chance. `roll` gives a number from 0 up to 1.
 * Some hand-drawn animals have nothing to choose, so they need `drawn`, the colours in them.
 */
export function surprise(
  shape: string,
  roll: () => number = Math.random,
  drawn: string[] = [],
): Recipe {
  const parts: Recipe['parts'] = {}
  const any = <T>(list: T[]) => list[Math.floor(roll() * list.length)] as T
  const colour = () => {
    const [hue, strength, light] = [roll() * 6, 0.2 + roll() * 0.6, 0.25 + roll() * 0.6]
    const part = (from: number) => {
      const at = (from + hue) % 6
      return light * (1 - strength * Math.max(0, Math.min(1, at < 3 ? at - 1 : 5 - at)))
    }
    return hex([part(5), part(3), part(1)].map((share) => share * 255))
  }
  const found = shapeOf(shape)
  for (const { word, range, choices, many, colour: tint } of found?.parts ?? []) {
    if (tint) parts[word] = colour()
    else if (range) {
      const [least, most, usual] = range
      // Nearer to usual than not, so most of them still look like something
      const end = roll() < 0.5 ? least : most
      parts[word] = String(Math.round((usual + (end - usual) * roll() * 0.6) * 20) / 20)
    } else if (many) {
      if (roll() < 0.4) parts[word] = any(choices ?? []).id
    } else if (choices) parts[word] = any(choices).id
    else if (roll() < 0.12) parts[word] = ''
  }
  const colours = (found?.colours ?? []).map(colour)
  const by = 0.1 + roll() * 0.8
  const swaps = Object.keys(parts).length || colours.length ? [] : drawn
  return {
    shape,
    parts,
    colours,
    swaps: Object.fromEntries(swaps.map((each) => [each, turned(each, by)])),
  }
}
