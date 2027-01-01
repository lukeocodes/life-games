/** What someone has set for this browser. None of it is anyone else's business, so it stays here. */

type Action = { id: string; name: string; group: string; key: string }
const actions = (group: string, text: string): Action[] =>
  text.split(', ').map((each) => {
    const [id = '', name = '', key = ''] = each.split('|')
    return { id, name, group, key }
  })

/** Everything a key can do. Arrow keys always walk and aim, and Escape always closes or opens the menu. */
export const ACTIONS: Action[] = [
  ...actions(
    'Moving',
    'up|Up|KeyW, down|Down|KeyS, left|Left|KeyA, right|Right|KeyD, run|Run|ShiftLeft, use|Use what’s in reach|KeyE',
  ),
  ...actions(
    'Kit',
    'camera|Raise your camera|KeyC, binoculars|Raise your binoculars|KeyB, fish|Fish|KeyF, shutter|Take the photo|Space, closer|Zoom in|Equal, wider|Zoom out|Minus, turn|Turn the camera on its side|KeyR',
  ),
  ...actions(
    'Slots',
    Array.from({ length: 8 }, (_, i) => `slot${i + 1}|Slot ${i + 1}|Digit${i + 1}`).join(', '),
  ),
  ...actions(
    'Screens',
    'kit|Kit|KeyI, quests|Quests|KeyQ, guide|Guidebook|KeyG, album|Album|KeyP, awards|Achievements|KeyT, map|Map of where you are|KeyM, wait|Wait|KeyZ',
  ),
]

export type Settings = {
  keys: Record<string, string>
  /** Out of 100. The first is everything, and the rest are parts of it */
  volume: number
  music: number
  ambience: number
  effects: number
  /** Running without holding a key */
  run: boolean
  arrow: boolean
  motion: 'system' | 'less' | 'full'
  text: 'normal' | 'large' | 'largest'
  /** How good the graphics are, from 1 to 5, or 0 to let the game choose. See `quality.ts` */
  quality: number
}

const KEY = 'far-afield-settings'
const starting = (): Settings => ({
  keys: Object.fromEntries(ACTIONS.map(({ id, key }) => [id, key])),
  volume: 60,
  music: 40,
  ambience: 100,
  effects: 100,
  run: false,
  arrow: true,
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
    for (const id of Object.keys(fresh.keys))
      if (typeof kept.keys?.[id] === 'string') fresh.keys[id] = kept.keys[id]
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

/** Give an action a key. If another had it, that one takes the old key, so none is ever left out. */
export function rebind(keys: Record<string, string>, id: string, key: string) {
  const next = { ...keys }
  const other = Object.keys(next).find((each) => next[each] === key)
  if (other && other !== id) next[other] = keys[id] ?? ''
  next[id] = key
  return next
}
export const resetKeys = () => change({ keys: starting().keys })

/** Keys that always do the same thing, so nothing else can have them */
export const FIXED = ['Escape', 'Tab', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function actionFor(event: KeyboardEvent): string {
  if (event.ctrlKey || event.metaKey || event.altKey) return ''
  const code = event.code === 'ShiftRight' ? 'ShiftLeft' : event.code
  const fixed = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    Escape: 'menu',
    NumpadAdd: 'closer',
    NumpadSubtract: 'wider',
  }[code]
  return fixed ?? Object.keys(settings.keys).find((id) => settings.keys[id] === code) ?? ''
}

// Keyboards differ, so ask this one what's printed on its keys, if the browser will say
let printed: Map<string, string> | undefined
type Layout = { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }
if (typeof navigator !== 'undefined')
  void (navigator as Layout).keyboard
    ?.getLayoutMap?.()
    .then((map) => (printed = map))
    .catch(() => {})

/** A key as it's written on a keyboard */
export function keyName(code: string): string {
  const known = printed?.get(code)
  if (known) return known.toUpperCase()
  return (
    { ShiftLeft: 'Shift', Equal: '+', Minus: '−', ControlLeft: 'Ctrl' }[code] ??
    code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ')
  )
}
export const keyFor = (id: string) => keyName(settings.keys[id] ?? '')

const less =
  typeof matchMedia === 'undefined' ? undefined : matchMedia('(prefers-reduced-motion: reduce)')
/** Whether to keep still: nothing sways, bobs or hops */
export const isCalm = () =>
  settings.motion === 'less' || (settings.motion === 'system' && less?.matches === true)
