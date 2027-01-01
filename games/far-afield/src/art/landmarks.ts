import { box, CREAM, GLASS, INK, oval } from './built.ts'
import { dice, fill, line, type Mark, shade } from './pen.ts'

/** One famous building for each town, standing on 0 and drawn from its left edge. */

const arch = (x: number, y: number, w: number, h: number, colour: string): Mark =>
  fill(
    `M${x} ${y}V${y - h + w / 2}Q${x + 1} ${y - h + 4} ${x + w / 2} ${y - h}Q${x + w - 1} ${y - h + 4} ${x + w} ${y - h + w / 2}V${y}z`,
    colour,
  )
/** Battlements along the top of a wall */
const teeth = (x: number, y: number, w: number, colour: string, wide = 14): Mark => {
  const many = Math.max(2, Math.round(w / (wide * 1.8)))
  const step = (w - wide) / (many - 1)
  return fill(
    Array.from({ length: many }, (_, i) => `M${x + i * step} ${y + 1}v-13h${wide}v13z`).join(''),
    colour,
  )
}
/** Rough stones scattered over a wall that `inside` says is there */
function stones(
  seed: number,
  [x0, y0, x1, y1]: [number, number, number, number],
  many: number,
  colour: string,
  inside: (x: number, y: number) => boolean = () => true,
): Mark {
  const roll = dice(seed)
  let d = ''
  for (let i = 0; i < many; i++) {
    const [x, y] = [x0 + roll() * (x1 - x0), y0 + roll() * (y1 - y0)]
    const w = 9 + roll() * 11
    if (inside(x, y) && inside(x + w, y))
      d += `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v6h${(-w).toFixed(1)}z`
  }
  return { fill: colour, d, alpha: 0.32 }
}

/** The Elizabeth Tower, which people call Big Ben, and the end of the Palace of Westminster */
function clockTower(): Mark[] {
  const [stone, dark, deep] = ['#dcb977', '#b48f4f', '#8c6c3a']
  const [slate, gold] = ['#4f5a66', '#edc658']
  const face = (x: number, r: number): Mark[] => [
    box(x - r - 8, -452, r * 2 + 16, r * 2 + 16, gold),
    box(x - r - 4, -448, r * 2 + 8, r * 2 + 8, '#2f4a6b'),
    oval(x, -444 + r, r, r, gold),
    oval(x, -444 + r, r - 4, r - 4, '#fffdf4'),
    line(
      Array.from({ length: 12 }, (_, i) => {
        const [c, s] = [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]
        return `M${x + c * (r - 11)} ${-444 + r + s * (r - 11)}L${x + c * (r - 6)} ${-444 + r + s * (r - 6)}`
      }).join(''),
      INK,
      3,
    ),
    line(`M${x} ${-444 + r}V${-444 + 12}`, INK, 3.5),
    line(`M${x} ${-444 + r}l15 9`, INK, 4.5),
  ]
  const x = 74
  return [
    // The palace
    fill('M118 -148L128 -208H424L436 -148z', slate),
    line(
      'M150 -152l6 -52M190 -152l4 -52M230 -152l2 -52M270 -152v-52M310 -152l-2 -52M350 -152l-4 -52M390 -152l-6 -52',
      '#3e4752',
      3,
    ),
    box(112, -152, 328, 152, stone),
    box(112, -152, 328, 9, deep),
    teeth(114, -152, 324, stone, 11),
    ...[130, 176, 222, 268, 314, 360, 406].flatMap((at) => [
      box(at - 15, -166, 8, 166, dark),
      fill(`M${at - 17} -164L${at - 11} -192L${at - 5} -164z`, stone),
      arch(at, -84, 22, 50, '#3c5f6b'),
      line(`M${at + 11} -134V-84M${at} -106h22`, stone, 2.5),
      arch(at, -20, 22, 52, '#3c5f6b'),
      line(`M${at + 11} -72V-20M${at} -44h22`, stone, 2.5),
    ]),
    box(112, -79, 328, 6, dark),
    // The tower
    box(x - 48, -460, 96, 460, stone),
    box(x + 30, -460, 18, 460, dark),
    ...[-48, -24, 0, 24].map((dx) => box(x + dx, -360, 5, 346, dark)),
    ...[-330, -270, -210, -150, -90].flatMap((y) =>
      [-34, -11, 12].map((dx) => arch(x + dx, y + 40, 9, 34, deep)),
    ),
    ...[-364, -290, -230, -170, -110, -46].map((y) => box(x - 50, y, 100, 6, dark)),
    box(x - 54, -464, 108, 100, stone),
    box(x + 38, -464, 16, 100, dark),
    ...face(x, 34),
    // The belfry, and its two roofs
    box(x - 52, -500, 104, 38, stone),
    ...[-42, -25, -8, 9, 26].map((dx) => arch(x + dx, -466, 12, 30, INK)),
    box(x - 56, -504, 112, 7, gold),
    fill(`M${x - 54} -504L${x - 24} -546H${x + 24}L${x + 54} -504z`, slate),
    fill(`M${x + 24} -546L${x + 54} -504H${x + 22}L${x + 12} -546z`, shade(slate, -0.25)),
    box(x - 24, -560, 48, 15, gold),
    ...[-18, -6, 6].map((dx) => box(x + dx, -558, 8, 11, INK)),
    fill(`M${x - 24} -560L${x} -600L${x + 24} -560z`, slate),
    line(`M${x} -598V-616M${x - 5} -609h10`, gold, 3),
    arch(x - 15, 0, 30, 48, deep),
  ]
}

/** Edinburgh Castle, on what's left of a volcano */
function castleRock(): Mark[] {
  const [stone, dark, lit] = ['#a89a86', '#857866', '#c2b49d']
  const wall = (x: number, y: number, w: number, h: number): Mark[] => [
    box(x, y - h, w, h, stone),
    box(x + w * 0.84, y - h, w * 0.16, h, dark),
    teeth(x, y - h, w, stone, 11),
  ]
  const house = (x: number, y: number, w: number, h: number, up = 34): Mark[] => [
    box(x, y - h, w, h, lit),
    box(x + w * 0.82, y - h, w * 0.18, h, stone),
    fill(
      `M${x - 5} ${y - h + 2}L${x + 8} ${y - h - up}H${x + w - 8}L${x + w + 5} ${y - h + 2}z`,
      '#59616c',
    ),
  ]
  const slits = (xs: number[], y: number, w = 9, h = 16) =>
    fill(xs.map((x) => `M${x} ${y}h${w}v${h}h${-w}z`).join(''), '#3a3f48')
  return [
    // The rock
    fill(
      'M6 0L22 -46L14 -72L52 -104L60 -156L104 -176L122 -214L470 -222L508 -184L520 -128L566 -92L572 -40L596 0z',
      '#6f675f',
    ),
    fill(
      'M52 -104L60 -156L104 -176L122 -214L200 -216L168 -150L182 -96L140 -60L150 0H6L22 -46L14 -72z',
      '#857c71',
    ),
    fill('M250 -216L300 -218L282 -160L310 -110L276 -58L290 0H226L240 -70L214 -128z', '#857c71'),
    fill('M392 -220L440 -221L420 -170L448 -116L420 -60L436 0H372L384 -62L362 -122z', '#7d746a'),
    line(
      'M214 -196l-22 62l14 42M334 -206l-14 60l22 48l-16 50M470 -206l-8 52l24 46M88 -150l18 40l-20 40M540 -74l-26 22',
      '#57504a',
      4,
    ),
    fill(
      'M6 0Q40 -44 92 -34Q150 -52 210 -24Q300 -48 372 -26Q450 -50 520 -30Q570 -34 596 0z',
      '#6f8f4a',
    ),
    fill(
      'M14 -72L52 -104L80 -92L60 -70zM520 -128L566 -92L540 -86zM182 -96L206 -104L196 -82z',
      '#7fa052',
    ),
    line('M300 -2Q350 -26 420 -18Q500 -30 486 -74Q470 -112 420 -116', '#c9b48e', 11),
    // The castle
    ...wall(118, -206, 380, 42),
    ...house(150, -240, 92, 62),
    slits([162, 182, 202], -286),
    ...house(330, -240, 104, 74, 40),
    slits([344, 366, 388], -298),
    slits([344, 366, 388], -270),
    // The palace tower and its flag
    box(262, -354, 54, 116, lit),
    box(304, -354, 12, 116, stone),
    teeth(260, -354, 58, lit, 10),
    slits([274, 290], -334),
    slits([274, 290], -300),
    line('M288 -364V-420', '#d9dcd8', 4),
    box(290, -420, 44, 27, '#2a5fa8'),
    line('M292 -418L332 -395M332 -418L292 -395', '#ffffff', 5),
    // The half-moon battery
    fill('M402 -196V-252Q446 -240 494 -252V-196Q446 -182 402 -196z', stone),
    fill('M468 -188V-246Q482 -248 494 -252V-196Q482 -190 468 -188z', dark),
    teeth(404, -250, 88, stone, 11),
    slits([416, 438, 460], -232, 11, 9),
    // The gatehouse at the top of the path
    ...wall(392, -112, 62, 56),
    arch(410, -112, 26, 38, '#3a2f2a'),
    stones(5, [124, -246, 490, -210], 60, '#5f5548'),
  ]
}

/** Clickimin Broch: a round tower with no mortar, built by someone two thousand years ago */
function broch(): Mark[] {
  const [stone, dark] = ['#a39c90', '#77716a']
  const sideAt = (y: number) => 66 + (-y / 170) * 26
  const inside = (x: number, y: number) => x > sideAt(y) + 4 && x < 360 - sideAt(y) - 4
  return [
    fill('M4 0Q10 -38 60 -40H300Q350 -38 356 0z', '#7fa055'),
    // The wall round it, and its gate
    fill('M10 0V-34Q60 -50 130 -42V0z', '#8b857b'),
    fill('M230 0V-42Q300 -50 350 -34V0z', '#8b857b'),
    stones(3, [12, -40, 126, -6], 34, '#5b5750'),
    stones(4, [234, -40, 344, -6], 34, '#5b5750'),
    // The tower, which was higher once
    fill(
      'M62 -8Q66 -96 92 -170L112 -186L150 -180L176 -196L214 -188L240 -176L268 -168Q294 -96 298 -8Q180 14 62 -8z',
      stone,
    ),
    fill('M268 -168Q294 -96 298 -8Q270 -1 236 1Q244 -96 226 -180L240 -176z', dark),
    fill('M100 -172Q180 -150 262 -170Q246 -184 214 -186L176 -192L150 -177L112 -183z', '#4b4742'),
    fill('M108 -174Q180 -156 252 -172Q180 -146 108 -174z', '#8b857b'),
    stones(7, [64, -164, 296, -12], 210, '#57524b', inside),
    stones(9, [64, -164, 240, -12], 150, '#d6d0c3', inside),
    line(
      'M78 -96Q180 -76 284 -96M70 -52Q180 -32 292 -52M88 -136Q180 -118 274 -136',
      '#6a645c',
      2.4,
    ),
    // The way in, where everyone has to stoop
    box(158, -62, 44, 64, '#2c2826', 3),
    box(148, -76, 64, 16, '#b8b1a4', 3),
    box(150, -62, 10, 64, '#8f897e', 2),
    box(200, -62, 10, 64, '#6a645c', 2),
  ]
}

/** The Norman keep in the middle of Cardiff Castle, on its mound */
function castleKeep(): Mark[] {
  const [stone, dark, lit] = ['#b0a693', '#8a8071', '#c8bfac']
  return [
    // The outer wall runs along behind
    box(0, -74, 600, 74, '#a59a86'),
    teeth(2, -74, 596, '#a59a86', 15),
    stones(2, [6, -68, 590, -8], 90, '#5d5346'),
    // The mound
    fill('M52 0Q96 -60 138 -138Q160 -186 210 -194H392Q440 -186 462 -138Q504 -60 548 0z', '#6f9a4a'),
    fill('M392 -194Q440 -186 462 -138Q504 -60 548 0H430Q420 -100 372 -194z', '#5a8440'),
    fill(
      'M150 -130Q190 -120 200 -150Q186 -170 166 -160zM96 -40Q150 -30 190 -52Q150 -70 110 -60z',
      '#83ab58',
    ),
    // The keep has twelve sides, and we see five of them
    fill('M176 -182V-318L214 -326V-176z', lit),
    fill('M214 -176V-326L272 -330V-172z', stone),
    fill('M272 -172V-330H330V-172z', lit),
    fill('M330 -172V-330L388 -326V-176z', stone),
    fill('M388 -176V-326L426 -318V-182z', dark),
    teeth(176, -322, 250, stone, 15),
    stones(6, [180, -312, 420, -184], 110, '#5d5346'),
    ...[190, 236, 358, 400].map((x) => box(x, -262, 7, 30, '#3a352f', 2)),
    // Its gate tower, and the steps up to it
    box(270, -372, 62, 204, lit),
    box(318, -372, 14, 204, dark),
    teeth(268, -372, 66, lit, 12),
    ...[284, 304].map((x) => box(x, -346, 8, 26, '#3a352f', 2)),
    box(293, -290, 9, 28, '#3a352f', 2),
    arch(284, -176, 32, 50, '#3a2f2a'),
    fill('M282 -172H318L332 0H268z', '#c9bda4'),
    line(
      Array.from({ length: 13 }, (_, i) => {
        const y = -162 + i * 13
        const half = 18 + ((y + 172) / 172) * 14
        return `M${300 - half} ${y}H${300 + half}`
      }).join(''),
      '#978b74',
      3,
    ),
    // The dragon flies from the top
    line('M300 -380V-440', '#d9dcd8', 4),
    box(302, -440, 48, 15, '#ffffff'),
    box(302, -425, 48, 15, '#2f8a4a'),
    fill(
      'M310 -422l5 -6l-2 -5l6 3l4 -6l3 7l10 -3l-3 5l7 4l5 -4l-2 7l-6 2l1 6l-5 -4l-7 0l-1 5l-4 -4l-6 1z',
      '#c8322b',
    ),
  ]
}

/** Samson and Goliath, the shipyard cranes that can be seen from all over Belfast */
function cranes(): Mark[] {
  const crane = (x: number, w: number, h: number, yellow: string): Mark[] => {
    const dark = shade(yellow, -0.26)
    const deep = h * 0.13
    return [
      // One leg's a frame, and the other's solid
      fill(
        `M${x + 14} ${-h + deep}L${x - 8} 0H${x + 10}L${x + 32} ${-h * 0.42}L${x + 54} 0H${x + 72}L${x + 50} ${-h + deep}z`,
        yellow,
      ),
      fill(`M${x + 32} ${-h * 0.42}L${x + 54} 0H${x + 72}L${x + 50} ${-h + deep}H${x + 38}z`, dark),
      fill(`M${x + w - 64} ${-h + deep}H${x + w - 8}L${x + w - 18} 0H${x + w - 50}z`, yellow),
      fill(`M${x + w - 30} ${-h + deep}H${x + w - 8}L${x + w - 18} 0H${x + w - 32}z`, dark),
      // The beam
      box(x - 14, -h, w + 28, deep, yellow),
      box(x - 14, -h + deep * 0.72, w + 28, deep * 0.28, dark),
      line(`M${x - 14} ${-h - 9}H${x + w + 14}`, dark, 3),
      line(
        Array.from(
          { length: Math.floor((w + 28) / 20) + 1 },
          (_, i) => `M${x - 14 + i * 20} ${-h - 9}v9`,
        ).join(''),
        dark,
        2.4,
      ),
      // The trolley, its ropes and its hook
      box(x + w * 0.5, -h - 20, 50, 20, '#4b525c', 3),
      line(
        `M${x + w * 0.5 + 12} ${-h + deep}V${-h * 0.5}M${x + w * 0.5 + 36} ${-h + deep}V${-h * 0.5}`,
        INK,
        2.4,
      ),
      box(x + w * 0.5 + 4, -h * 0.5, 40, 12, '#c8322b', 3),
      box(x - 14, -8, 92, 10, '#4b525c', 2),
      box(x + w - 62, -8, 56, 10, '#4b525c', 2),
    ]
  }
  return [
    ...crane(196, 340, 420, '#e2ac2c'),
    ...crane(22, 330, 352, '#f3c23a'),
    // A hull on the slip under them
    fill('M232 -2Q226 -50 212 -74Q330 -62 470 -74L456 -2z', '#a8402f'),
    fill('M216 -66Q330 -54 468 -66L470 -74Q330 -62 212 -74z', CREAM),
    box(300, -104, 92, 38, '#e9e2d2', 3),
    line('M310 -88H382', GLASS, 8),
    box(352, -130, 22, 28, '#3a4450', 2),
  ]
}

/** The Kenyatta International Convention Centre: a round tower, and a hall like a closed flower */
function roundTower(): Mark[] {
  const [clay, dark, lit] = ['#b56f4a', '#8c4f33', '#cd8a62']
  const x = 300
  return [
    box(40, -46, 420, 46, '#cbb396'),
    box(40, -52, 420, 9, '#e0ccae', 2),
    line('M70 -38V-4M100 -38V-4M130 -38V-4M396 -38V-4M426 -38V-4', '#a58c6c', 5),
    // The tower, with a fin between every window
    box(x - 66, -500, 132, 456, clay),
    box(x - 66, -500, 30, 456, lit),
    box(x + 30, -500, 36, 456, dark),
    line(
      Array.from({ length: 11 }, (_, i) => `M${x - 60 + i * 12} -496V-60`).join(''),
      '#4a2c20',
      3.4,
    ),
    line(
      Array.from({ length: 16 }, (_, i) => `M${x - 66} ${-478 + i * 27}q66 9 132 0`).join(''),
      '#e2b18c',
      3,
    ),
    // The restaurant at the top used to turn
    fill(`M${x - 66} -500L${x - 88} -522H${x + 88}L${x + 66} -500z`, dark),
    fill(`M${x - 92} -522Q${x} -508 ${x + 92} -522V-552Q${x} -566 ${x - 92} -552z`, lit),
    fill(`M${x + 40} -516Q${x + 72} -517 ${x + 92} -522V-552Q${x + 72} -558 ${x + 40} -560z`, clay),
    line(`M${x - 84} -538Q${x} -526 ${x + 84} -538`, '#3c5f6b', 11),
    fill(`M${x - 60} -556L${x - 40} -578H${x + 40}L${x + 60} -556z`, clay),
    line(`M${x} -578V-612`, '#d9dcd8', 5),
    line(`M${x - 18} -578V-594M${x + 20} -578V-592`, '#d9dcd8', 3),
    // The hall
    fill('M62 -44Q84 -150 138 -214Q192 -150 214 -44z', lit),
    fill('M138 -214Q192 -150 214 -44H160Q164 -140 138 -214z', dark),
    line('M138 -214Q104 -140 98 -44M138 -214V-44M138 -214Q172 -140 178 -44', '#7a432b', 3.4),
    fill('M54 -40Q138 -66 222 -40L214 -52Q138 -76 62 -52z', '#e0ccae'),
    box(x - 24, -46, 48, 46, '#3c5f6b', 2),
    line(`M${x} -46V0M${x - 24} -24h48`, '#e0ccae', 3),
  ]
}

/** The tusks over Moi Avenue, which make an M for Mombasa */
function tusks(): Mark[] {
  const pair = (x: number): Mark[] => {
    const tusk = (way: 1 | -1): Mark[] => {
      const foot = x + 92 - way * 74
      const at = (dx: number) => foot + way * dx
      const shape = `M${at(-15)} 0Q${at(-22)} -200 ${at(104)} -322Q${at(22)} -190 ${at(17)} 0z`
      return [{ fill: '#f4efe2', shade: '#c4bba6', body: [shape], dx: -3, dy: -3 }]
    }
    return [...tusk(-1), ...tusk(1)]
  }
  return [
    ...pair(0),
    ...pair(246),
    ...[18, 166, 264, 412].map((x) => box(x - 25, -12, 50, 14, '#a39a8c', 2)),
  ]
}

export const LANDMARKS: Record<string, () => Mark[]> = {
  'clock-tower': clockTower,
  'castle-rock': castleRock,
  broch,
  'castle-keep': castleKeep,
  cranes,
  'round-tower': roundTower,
  tusks,
}
