import { idOf, makeKey, readKey } from '../../play/key.ts'
import type { SignedIn } from '../../server/app.ts'
import { type Api, ApiError } from '../api.ts'
import { canAdd, isAdded } from '../full-screen.ts'
import { profile } from '../profile.ts'
import { keep } from '../settings.ts'
import type { Provider } from './provider.ts'

/** The key to the game they played last. A key is the only way back to its game. */
const KEY = 'far-afield-guest'
/** Whose it is, as a key from before can't be read here */
const ID = 'far-afield-guest-id'
/** Every game that this browser has a key to. One only leaves here if it's deleted */
const ALL = 'far-afield-guests'
type Mine = { id: string; key: string; name: string }

const isMine = (each: unknown): each is Mine => {
  const { id, key, name } = (each ?? {}) as Partial<Mine>
  return [id, key, name].every((text) => typeof text === 'string')
}
const all = (): Mine[] => {
  try {
    const list = JSON.parse(keep.get(ALL) ?? '[]')
    return Array.isArray(list) ? list.filter(isMine) : []
  } catch {
    return []
  }
}
const put = (mine: Mine) => {
  keep.set(ALL, JSON.stringify([mine, ...all().filter(({ id }) => id !== mine.id)]))
  pack()
}

/**
 * On an iPhone, a page added to the Home Screen starts with nothing that the browser kept for it,
 * except its cookies. So the keys go in one, the last game first, and the cloud has the rest.
 */
const LUGGAGE = 'far-afield-luggage'
/** Browsers drop a cookie of more than 4 KB */
const ROOM = 3500

function setLuggage(text: string, seconds: number) {
  // biome-ignore lint/suspicious/noDocumentCookie: Safari has no other way to set one in time
  document.cookie = `${LUGGAGE}=${text}; Max-Age=${seconds}; Path=/; Secure; SameSite=Strict`
}

function pack() {
  if (!canAdd()) return
  const last = keep.get(KEY)
  const list = all().sort((a, b) => Number(b.key === last) - Number(a.key === last))
  let text = encodeURIComponent(JSON.stringify(list))
  while (text.length > ROOM) {
    list.pop()
    text = encodeURIComponent(JSON.stringify(list))
  }
  setLuggage(text, list.length ? 365 * 86_400 : 0)
}

/** The first time it's opened from the Home Screen, take out what came with it. */
function unpack() {
  if (!isAdded()) return
  const found = document.cookie.split('; ').find((each) => each.startsWith(`${LUGGAGE}=`))
  if (!found) return
  // Only once, or a game that's deleted here would come back
  setLuggage('', 0)
  if (keep.get(KEY) || all().length) return
  try {
    const list = JSON.parse(decodeURIComponent(found.slice(LUGGAGE.length + 1)))
    const mine = Array.isArray(list) ? list.filter(isMine) : []
    if (!mine[0]) return
    keep.set(ALL, JSON.stringify(mine))
    next(mine[0])
  } catch {}
}

/** Open this one next time. */
function next({ id, key, name }: Mine) {
  keep.set(KEY, key)
  keep.set(ID, id)
  profile.next(name)
  pack()
}

/** Load the page again with the game that this key is for, next to any others that are here. */
export async function moveTo(api: Api, text: string) {
  // The first keys were long notes that only the server can read
  const given = readKey(text) ?? text.trim()
  if (given.length < 20) throw new ApiError('bad_key')
  const asked = { provider: 'direct', key: given }
  const { copy, key = '', player } = await api.call<SignedIn>('session', asked)
  if (!copy) throw new ApiError('no_save')
  const name = all().find(({ id }) => id === player.id)?.name ?? ''
  const mine = { id: player.id, key, name }
  put(mine)
  next(mine)
  location.reload()
}

/** Playing on its own, with a key instead of an account. Each game has a key, and is its own player */
export function createDirect(): Provider {
  unpack()
  pack()
  // Another tab can have another game open, so this page goes by its own key and not the last one
  let key = keep.get(KEY) ?? ''
  let id = ''
  const known = all().find((each) => each.key === key)
  if (known) profile.use(known.name)
  async function whose(): Promise<string> {
    if (!key) key = makeKey()
    const own = readKey(key)
    id = own ? await idOf(own) : id || keep.get(ID) || ''
    return id
  }

  return {
    id: 'direct',
    platform: 'browser',
    signingIn: 'Loading…',
    async signIn() {
      await whose()
      return { key }
    },
    keep(given, whom) {
      const old = key
      key = given
      id = whom
      const mine = all().find((each) => each.id === id)
      if (mine) put({ ...mine, key })
      if ([null, old].includes(keep.get(KEY))) {
        keep.set(KEY, key)
        keep.set(ID, id)
      }
    },
    async whoHere() {
      const id = await whose()
      return id ? { id, displayName: '' } : undefined
    },
    games: {
      key: () => key,
      async list() {
        const here = all()
        const id = await whose()
        // Nobody had more than one before, so theirs may not be in there yet
        if (id && !here.some((each) => each.id === id))
          return [...here, { id, name: profile.name, isNew: true }]
        return here
      },
      use(whom) {
        const mine = all().find((each) => each.id === whom)
        if (!mine) return
        key = mine.key
        id = mine.id
        profile.use(mine.name)
      },
      fresh() {
        // Theirs may be from before there was a list, and this is the last chance to put it there
        if (id && key === keep.get(KEY) && !all().some((each) => each.id === id))
          put({ id, key, name: profile.name })
        key = makeKey()
        id = ''
        profile.use('')
      },
      async begun() {
        const mine = { id: await whose(), key, name: profile.name }
        profile.use(mine.name, (name) => put({ ...mine, key, name }))
        put(mine)
        next(mine)
      },
      forget() {
        const left = all().filter((each) => each.id !== id)
        keep.set(ALL, JSON.stringify(left))
        keep.remove(KEY)
        keep.remove(ID)
        profile.forget()
        if (left[0]) next(left[0])
        else pack()
      },
    },
  }
}
