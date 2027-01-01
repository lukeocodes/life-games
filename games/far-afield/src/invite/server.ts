import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { type Files, guideOf, openBase } from '../base.ts'
import type { Letterings } from './lettering.ts'
import { drawInvite } from './picture.ts'
import { caughtWords, type Invite, inviteAt, pathOf } from './words.ts'

/**
 * Answers an invite's address. It's the game's own page, with what was caught in the tags that a
 * chat or a post reads, and in the words on the title. Its picture is drawn the first time anyone
 * asks, then the host keeps it until the next release.
 */

export type InviteSettings = {
  files: Files
  letterings: Letterings
  /** What turns an SVG into a PNG */
  wasm: Uint8Array
  /** The page as it was built, and the headers that go with it */
  page: { html: string; headers: Record<string, string> }
}

const ABOUT = 'Find real animals in the wild, and photograph them.'
const DAY = 24 * 3600
/** A new release clears what the host has kept */
const KEPT = `public, durable, max-age=${30 * DAY}`

export function createInvites({ files, letterings, wasm, page }: InviteSettings) {
  const base = openBase(files)
  const { animals } = guideOf(base)
  const plants = Object.values(base.places).flatMap((place) => (place.open ? place.plants : []))
  const art = { drawings: base.drawings, plants, letterings }
  let ready: Promise<unknown> | undefined

  async function picture(invite: Invite): Promise<Response> {
    const animal = animals.get(invite.id)
    if (!animal) return new Response('Not found', { status: 404, headers: page.headers })
    ready ??= initWasm(wasm as Uint8Array<ArrayBuffer>)
    await ready
    const drawing = new Resvg(drawInvite(animal, invite.how, art))
    const image = drawing.render()
    const png = image.asPng()
    image.free()
    drawing.free()
    return new Response(png as Uint8Array<ArrayBuffer>, {
      headers: {
        ...page.headers,
        'content-type': 'image/png',
        'cache-control': `public, max-age=${DAY}`,
        'netlify-cdn-cache-control': KEPT,
      },
    })
  }

  function invitation(invite: Invite | undefined, site: string): Response {
    const animal = invite && animals.get(invite.id)
    return new Response(
      animal ? pageFor(caughtWords(animal, invite.how), invite, site) : page.html,
      {
        status: animal ? 200 : 404,
        headers: {
          ...page.headers,
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'public, max-age=0, must-revalidate',
          'netlify-cdn-cache-control': KEPT,
        },
      },
    )
  }

  function pageFor(caught: string, invite: Invite, site: string) {
    const address = `${site}${pathOf(invite)}`
    const tags: Record<string, string> = {
      'og:title': `I caught a photo of ${caught}`,
      'og:description': `Come and play Far Afield. ${ABOUT}`,
      'og:url': address,
      'og:image': `${address}.png`,
      'og:image:alt': `A drawing of ${caught} in a camera’s viewfinder`,
    }
    let { html } = page
    for (const [name, content] of Object.entries(tags))
      html = html.replace(
        new RegExp(`(<meta property="${name}" content=")[^"]*`),
        (_, start) => start + content,
      )
    return html.replace(
      `<p>${ABOUT}</p>`,
      `<p>Someone caught a photo of ${caught}, and wants you to come and play.</p>`,
    )
  }

  return async function handle(request: Request): Promise<Response> {
    const { pathname, origin } = new URL(request.url)
    const invite = inviteAt(pathname)
    return invite?.picture ? picture(invite) : invitation(invite, origin)
  }
}
