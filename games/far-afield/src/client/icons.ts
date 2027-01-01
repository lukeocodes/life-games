import { type Mark, paint } from '../art/pen.ts'
import { kitPicture, wearPicture } from '../art/things.ts'
import type { Piece } from '../play/clothes.ts'
import { el } from './dom.ts'

/** Line drawings for buttons, in the colour of the words beside them. Each is 24 across. */
const LINES = {
  backup:
    'M7 18.500a4.500 4.500 0 0 1 -.5 -9a6 6 0 0 1 11.500 1a4 4 0 0 1 0 8M12 21v-8.500M9 15.500l3 -3l3 3',
  cog: 'M12 8.500a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0 -7M10.300 2.500h3.400l.6 2.700l1.900 .8l2.300 -1.500l2.400 2.400l-1.500 2.300l.8 1.900l2.700 .6v3.400l-2.700 .6l-.8 1.900l1.500 2.300l-2.400 2.400l-2.300 -1.500l-1.900 .8l-.6 2.700h-3.400l-.6 -2.700l-1.900 -.8l-2.300 1.500l-2.400 -2.400l1.500 -2.300l-.8 -1.900l-2.700 -.6v-3.400l2.700 -.6l.8 -1.900l-1.500 -2.300l2.400 -2.400l2.300 1.500l1.900 -.8z',
  kit: 'M5 9.500a7 6 0 0 1 14 0V20a1.500 1.500 0 0 1 -1.500 1.500h-11A1.500 1.500 0 0 1 5 20zM9 4.500a3 2.500 0 0 1 6 0M8 21v-6.500h8V21M8 11h8M11 14.500v2.500',
  quests:
    'M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 1 0 0 -19M15.800 8.200l-2.300 5.300l-5.300 2.300l2.300 -5.300z',
  guide:
    'M12 6.500q-4 -3 -9 -2v14.500q5 -1 9 2q4 -3 9 -2v-14.500q-5 -1 -9 2zM12 6.500v14.500M6 9q1.500 -.2 3 .4M6 12.500q1.500 -.2 3 .4M15 9.400q1.500 -.6 3 -.4M15 12.900q1.500 -.6 3 -.4',
  album:
    'M6.500 3.500h14v13h-14zM3.500 7.500v13h13M7 14l4 -4.500l3 3l2 -1.700l4 3.700M16.500 6.800a.8 .8 0 1 0 .1 0',
  awards:
    'M7 3h10v6a5 5 0 0 1 -10 0zM7 5H3.500q-.3 5 4 5.500M17 5h3.500q.3 5 -4 5.500M12 14v4M8 21h8M9.500 21q.3 -3 2.500 -3t2.500 3',
  map: 'M3 6l6 -2.500l6 2.500l6 -2.500v14.500l-6 2.500l-6 -2.500l-6 2.500zM9 3.500v14.500M15 6v14.500',
  wait: 'M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 1 0 0 -19M12 6.500v5.500l3.500 2.500',
  jobs: 'M5 4h14v17h-14zM9 2.500h6v3h-6zM8 10h8M8 13.500h8M8 17h5',
  board:
    'M4 21v-7h5v7M9.500 21v-12h5v12M15 21v-9h5v9M2.500 21h19M12 2.500l1 2l2 .3l-1.500 1.500l.4 2l-1.900 -1l-1.900 1l.4 -2l-1.500 -1.500l2 -.3z',
  help: 'M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 1 0 0 -19M9 9.500q0 -3 3 -3t3 2.700q0 1.600 -1.600 2.400q-1.400 .7 -1.400 2.400M12 17v.2',
  coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0 -18M12 6.500a5.500 5.500 0 1 0 0 11a5.500 5.500 0 1 0 0 -11',
  turn: 'M8 9.500h8v11h-8zM4.500 13a8 8 0 0 1 10 -9M11.500 2.500l3.500 1.300l-1.500 3.400',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  more: 'M4.500 7h15M4.500 12h15M4.500 17h15',
  camera:
    'M3 8h4l1.800 -3h6.400l1.800 3h4v11.500h-18zM12 9.800a3.700 3.700 0 1 0 0 7.400a3.700 3.700 0 1 0 0 -7.400',
  binoculars:
    'M7 12a4.300 4.300 0 1 0 0 8.600a4.300 4.300 0 1 0 0 -8.600M17 12a4.300 4.300 0 1 0 0 8.600a4.300 4.300 0 1 0 0 -8.600M3.200 14.500l2.300 -9.500h3.500v7.700M20.800 14.500l-2.300 -9.500h-3.500v7.700M9 9h6M11.300 16h1.400',
  close: 'M5 5l14 14M19 5l-14 14',
  to: 'M4 12h15M13.500 6l6 6l-6 6',
  back: 'M14.500 5l-7 7l7 7',
  share: 'M12 15v-12M7.500 7.500l4.500 -4.500l4.500 4.500M7.500 11h-2.500v10h14v-10h-2.500',
  phone: 'M7 2.500h10v19h-10zM10.500 18.500h3',
  port: 'M12 7v14M5 13q0 7 7 8q7 -1 7 -8M8 10.500h8M12 2.500a2.200 2.200 0 1 0 0 4.500a2.200 2.200 0 1 0 0 -4.500',
  sound: 'M4 9.500v5h3.500l5 4v-13l-5 4zM15.500 9q2 3 0 6M18 6.500q4 5.500 0 11',
  credits:
    'M12 20.500q-9 -6 -9 -11.500a4.700 4.700 0 0 1 9 -2a4.700 4.700 0 0 1 9 2q0 5.500 -9 11.500z',
  body: 'M12 3a3.500 3.500 0 1 0 0 7a3.500 3.500 0 1 0 0 -7M5 21v-2.500q0 -5.500 7 -5.500t7 5.500v2.500',
  hair: 'M3.500 6h17v4.500h-17zM5.500 10.500v8M8.800 10.500v8M12 10.500v8M15.200 10.500v8M18.500 10.500v8',
  face: 'M12 2.500a9.500 9.500 0 1 0 0 19a9.500 9.500 0 1 0 0 -19M8.700 9.500v1M15.300 9.500v1M8 14.500q4 4 8 0',
  outfit:
    'M12 9.500v-1.200a2.400 2.400 0 1 0 -2.400 -2.400M12 9.500l9 6.500q1 2.500 -1.500 2.500h-15q-2.500 0 -1.500 -2.500z',
  hat: 'M6.500 15v-3.500q0 -6 5.500 -6t5.500 6v3.500M6.500 12.500q5.500 2.500 11 0M6.500 14q-4 .8 -4 2.200q0 2.800 9.500 2.800t9.500 -2.800q0 -1.400 -4 -2.200',
  top: 'M8.500 4l-6 3.500l2 4.200l3 -1.200v9.500h9v-9.500l3 1.200l2 -4.200l-6 -3.500q-3.500 3 -7 0z',
  legs: 'M6.500 3.500h11l1.500 17h-4.800l-2.200 -11l-2.200 11h-4.800z',
  spin: 'M20 12a8 8 0 1 1 -2.500 -5.800M20.500 2.800v4.400h-4.400',
  undo: 'M8.500 4.500l-4.500 4.500l4.500 4.500M4 9h10a5.500 5.500 0 0 1 0 11h-4',
  dice: 'M4 4h16v16h-16zM8.500 8.500v.1M15.500 8.500v.1M12 12v.1M8.500 15.500v.1M15.500 15.500v.1',
} satisfies Record<string, string>
export type IconName = keyof typeof LINES

const SVG = 'http://www.w3.org/2000/svg'
export function icon(name: IconName): SVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', 'icon')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(SVG, 'path')
  path.setAttribute('d', LINES[name])
  svg.append(path)
  return svg
}

/** A wind vane, whose arrow points to where the wind comes from. It's drawn pointing east. */
export function vane(): SVGElement {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '-32 -32 64 64')
  svg.setAttribute('aria-hidden', 'true')
  for (const [name, d] of [
    ['plate', 'M0 -31a31 31 0 1 0 0 62a31 31 0 1 0 0 -62z'],
    ['arms', 'M0 -17V17M-17 0H17'],
    // N, E, S and W on the ends of the arms
    [
      'points',
      'M-2.800 -20.500V-27.500L2.800 -20.500V-27.500M26.500 -3.500H22V3.500H26.500M22 0H25.500M2.500 21.300Q0 19.700 -1.900 21.300Q-3 23.300 0 24Q3 24.700 1.900 26.700Q0 28.300 -2.500 26.700M-28 -3.500L-26 3.500L-24 -2L-22 3.500L-20 -3.500',
    ],
    // A pointed head, a thin shaft and a broad tail for the wind to push
    [
      'arrow',
      'M23 0L10 -7.500L12.500 -1.800H-8L-13 -9H-23L-17.500 0L-23 9H-13L-8 1.800H12.500L10 7.500z',
    ],
    ['cap', 'M0 -4a4 4 0 1 0 0 8a4 4 0 1 0 0 -8z'],
  ] as const) {
    const path = document.createElementNS(SVG, 'path')
    path.setAttribute('class', name)
    path.setAttribute('d', d)
    svg.append(path)
  }
  return svg
}

function picture(marks: Mark[]): HTMLCanvasElement {
  const canvas = el('canvas', { width: 128, height: 128, className: 'thing' })
  canvas.setAttribute('aria-hidden', 'true')
  const context = canvas.getContext('2d') as CanvasRenderingContext2D
  context.scale(2, 2)
  paint(context, marks, {})
  return canvas
}
export const thingIcon = (id: string) => picture(kitPicture(id))
export const wearIcon = ({ part, looks }: Piece) =>
  picture(wearPicture(part, looks[part] ?? '', looks))
