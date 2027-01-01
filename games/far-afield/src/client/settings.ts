/** What someone has set for this browser. None of it is anyone else's business, so it stays here. */

type Action = { id: string; name: string; group: string; key: string; other: string }
/** Each is `id|Name|Key`, or `id|Name|Key/Other` if two keys do it from the start */
const actions = (group: string, text: string): Action[] =>
  text.split(/, (?=\w+\|)/).map((each) => {
    const [id = '', name = '', keys = ''] = each.split('|')
    const [key = '', other = ''] = keys.split('/')
    return { id, name, group, key, other }
  })

/** Everything a key can do. All of them can be changed, and any can have a second key. */
export const ACTIONS: Action[] = [
  ...actions(
    'Moving',
    'up|Up|KeyW/ArrowUp, down|Down|KeyS/ArrowDown, left|Left|KeyA/ArrowLeft, right|Right|KeyD/ArrowRight, bike|Get on or off your bicycle|KeyV, use|Use what’s in reach, or press what’s chosen|KeyE/Enter, port|Go back to port|KeyH',
  ),
  ...actions(
    'Kit',
    'camera|Raise your camera|KeyC, binoculars|Raise your binoculars|KeyB, fish|Fish|KeyF, shutter|Take the photo|Space, closer|Zoom in|Equal/NumpadAdd, wider|Zoom out|Minus/NumpadSubtract, turn|Turn the camera on its side|KeyR, lens|Change lens|KeyL',
  ),
  ...actions(
    'Slots',
    Array.from({ length: 8 }, (_, i) => `slot${i + 1}|Slot ${i + 1}|Digit${i + 1}`).join(', '),
  ),
  ...actions(
    'Screens',
    'kit|Kit|KeyI, quests|Quests|KeyQ, guide|Guidebook|KeyG, album|Album|KeyP, awards|Achievements|KeyT, map|Map of where you are|KeyM, world|World map|KeyN, wait|Wait|KeyZ, menu|Menu, or close what’s open|Escape',
  ),
  ...actions(
    'In a screen',
    'back|Back|Backspace, before|Tab before|BracketLeft, after|Tab after|BracketRight, pageup|Page up|PageUp, pagedown|Page down|PageDown, labels|Show a key on everything|KeyX',
  ),
  ...actions(
    'When it comes up',
    'photo|Open the photo you just took|KeyO, news|Open what you’ve just earned|KeyJ, renew|Load a new version|KeyU',
  ),
]

export type Settings = {
  /** The key for each action, and its second one, which can be empty, under `second(id)` */
  keys: Record<string, string>
  /** Out of 100. The first is everything, and the rest are parts of it */
  volume: number
  music: number
  ambience: number
  effects: number
  arrow: boolean
  /** A key on everything in a screen, for anyone without a mouse */
  labels: boolean
  motion: 'system' | 'less' | 'full'
  text: 'normal' | 'large' | 'largest'
  /** How good the graphics are, from 1 to 5, or 0 to let the game choose. See `quality.ts` */
  quality: number
}

const KEY = 'far-afield-settings'
/** Where an action's second key is kept */
export const second = (id: string) => `${id}:2`
const starting = (): Settings => ({
  keys: Object.fromEntries(
    ACTIONS.flatMap(({ id, key, other }) => [
      [id, key],
      [second(id), other],
    ]),
  ),
  volume: 60,
  music: 40,
  ambience: 100,
  effects: 100,
  arrow: true,
  labels: false,
  motion: 'system',
  text: 'normal',
  quality: 0,
})

/** Browsers can refuse to keep anything, and the game works all the same. */
export const keep = {
  get(name: string): string | null {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  set(name: string, value: string) {
    try {
      localStorage.setItem(name, value)
    } catch {}
  },
  remove(name: string) {
    try {
      localStorage.removeItem(name)
    } catch {}
  },
}

/** A key that nothing uses */
const spare = (keys: Record<string, string>) =>
  [...'KYVHJLNOUXTZQFRBCGIPMEWASD']
    .map((each) => `Key${each}`)
    .find((each) => !Object.values(keys).includes(each)) ?? ''

export function settingsFrom(text: string | null): Settings {
  const fresh = starting()
  try {
    const kept = JSON.parse(text ?? '{}')
    // These two were only on or off at first
    for (const name of ['effects', 'ambience'])
      if (typeof kept[name] === 'boolean') kept[name] = kept[name] ? 100 : 0
    // At first there was only a switch to run cooler
    if (kept.cool === true) kept.quality ??= 2
    for (const name of Object.keys(fresh) as (keyof Settings)[])
      if (name !== 'keys' && typeof kept[name] === typeof fresh[name])
        Object.assign(fresh, { [name]: kept[name] })
    const chosen = Object.keys(fresh.keys).filter((id) => typeof kept.keys?.[id] === 'string')
    for (const id of chosen) fresh.keys[id] = kept.keys[id]
    // Something new may start with a key they've already given to something else
    const taken = new Set(chosen.map((id) => fresh.keys[id]))
    for (const id of Object.keys(fresh.keys)) {
      if (chosen.includes(id) || !fresh.keys[id]) continue
      if (taken.has(fresh.keys[id])) fresh.keys[id] = id.endsWith(':2') ? '' : spare(fresh.keys)
      taken.add(fresh.keys[id])
    }
  } catch {}
  return fresh
}

export const settings = settingsFrom(keep.get(KEY))
const listeners = new Set<() => void>()
export const onSettings = (listener: () => void) => listeners.add(listener)

export function change(some: Partial<Settings>) {
  Object.assign(settings, some)
  keep.set(KEY, JSON.stringify(settings))
  for (const each of listeners) each()
}

/**
 * Give an action a key. If another had it, that one takes the old key, so none is ever left out.
 * With no old key to give, nothing changes, and it says so by giving nothing back.
 */
export function rebind(
  keys: Record<string, string>,
  id: string,
  key: string,
): Record<string, string> | undefined {
  const other = Object.keys(keys).find((each) => keys[each] === key)
  if (!other || other === id) return { ...keys, [id]: key }
  const old = keys[id] ?? ''
  if (!old && !other.endsWith(':2')) return
  return { ...keys, [id]: key, [other]: old }
}
export const resetKeys = () => change({ keys: starting().keys })

/** Keys that belong to the browser and the computer, so nothing here can have them */
export const isFixed = (code: string) => !code || /^(Tab|Control|Alt|Meta|OS|Fn)/.test(code)
/** Either Shift is the same key */
export const codeOf = ({ code }: KeyboardEvent) => (code === 'ShiftRight' ? 'ShiftLeft' : code)

export function actionFor(event: KeyboardEvent): string {
  if (event.ctrlKey || event.metaKey || event.altKey) return ''
  const code = codeOf(event)
  if (!code) return ''
  const id = Object.keys(settings.keys).find((each) => settings.keys[each] === code)
  return id?.replace(/:2$/, '') ?? ''
}

// Keyboards differ, so ask this one what's printed on its keys, if the browser will say
let printed: Map<string, string> | undefined
type Layout = { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }
if (typeof navigator !== 'undefined')
  void (navigator as Layout).keyboard
    ?.getLayoutMap?.()
    .then((map) => (printed = map))
    .catch(() => {})

const NAMES: Record<string, string> = {
  ShiftLeft: 'Shift',
  Equal: '+',
  Minus: '−',
  Escape: 'Esc',
  Backspace: 'Bksp',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: '’',
  Backquote: '`',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num −',
}
/** A key as it's written on a keyboard */
export function keyName(code: string): string {
  const known = printed?.get(code)
  if (known) return known.toUpperCase()
  return (
    NAMES[code] ??
    code
      .replace(/^(Key|Digit)/, '')
      .replace(/^Numpad/, 'Num ')
      .replace(/(?<=[a-z])(?=[A-Z])/g, ' ')
  )
}
export const keyFor = (id: string) => keyName(settings.keys[id] ?? '')

const SIGNS: Record<string, string> = {
  Equal: '=',
  Minus: '-',
  Quote: "'",
  Add: 'Plus',
  Subtract: '-',
  Multiply: '*',
  Divide: '/',
  Decimal: '.',
}
/** A key as screen readers and voice control expect it, such as Escape rather than Esc */
export function ariaKey(code: string): string {
  const known = printed?.get(code)?.trim()
  if (known) return known === '+' ? 'Plus' : known.toUpperCase()
  const key = code
    .replace(/^(Key|Digit|Numpad)/, '')
    .replace(/(Left|Right)$/, (side, _, at) =>
      /^(Shift|Control|Alt|Meta)$/.test(code.slice(0, at)) ? '' : side,
    )
  const name = NAMES[key]
  return SIGNS[key] ?? (name && /^[^\w\s↑↓←→−’+]$/.test(name) ? name : key)
}
export const ariaKeyFor = (id: string) => ariaKey(settings.keys[id] ?? '')

const less =
  typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-reduced-motion: reduce)')
/** Whether to keep still: nothing sways, bobs or hops */
export const isCalm = () =>
  settings.motion === 'less' || (settings.motion === 'system' && less?.matches === true)
