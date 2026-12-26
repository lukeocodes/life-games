/**
 * The court cards are Dot, Life's mascot, as twelve people. The rank says what Dot wears,
 * and the suit says its trimmings and expression. The body, limbs and face follow
 * Life's own drawings of Dot.
 */

export type CourtProps = {
  rank: 'jack' | 'queen' | 'king'
  suit: Suit
  /** The suit's shape, as a path on a 24 by 24 grid. */
  shape: string
  className?: string
}
type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds'
type Rank = CourtProps['rank']

const INK = '#0a0a0a'
/** Dot is always this red, with ink limbs, whatever the suit. */
const RED = '#ff3c30'
const GOLD = '#ffb020'

type Look = {
  /** The suit itself, as it's printed on the card. */
  colour: string
  /** Cloth, feathers and jewels. */
  trim: string
  mood: 'calm' | 'laughing' | 'smiling' | 'winking'
}

const LOOKS: Record<Suit, Look> = {
  spades: { colour: INK, trim: INK, mood: 'calm' },
  hearts: { colour: RED, trim: '#9b4dff', mood: 'laughing' },
  clubs: { colour: INK, trim: '#00c270', mood: 'smiling' },
  diamonds: { colour: RED, trim: '#5263ff', mood: 'winking' },
}

const outline = {
  stroke: INK,
  strokeWidth: 10,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
} as const

const Line = ({ d, colour, width }: { d: string; colour: string; width: number }) => (
  <path
    d={d}
    fill="none"
    stroke={colour}
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
  />
)

type SuitProps = { shape: string; colour: string; x: number; y: number; size: number }
const SuitAt = ({ shape, colour, x, y, size }: SuitProps) => (
  <path
    d={shape}
    fill={colour}
    transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`}
  />
)

function Face({ look, rank }: { look: Look; rank: Rank }) {
  const { mood } = look
  const [left, right] = [235, 309]
  return (
    <>
      <ellipse cx={left} cy="190" rx="17" ry="27" fill={INK} />
      {mood === 'winking' ? (
        <Line d="M288 194q21 -20 42 0" colour={INK} width={14} />
      ) : (
        <ellipse cx={right} cy="190" rx="17" ry="27" fill={INK} />
      )}
      {rank === 'queen' && (
        <Line
          d={`M216 176l-22 -14M222 162l-14 -20M${mood === 'winking' ? '330 180l22 -10M318 170l12 -20' : '328 176l22 -14M322 162l14 -20'}`}
          colour={INK}
          width={10}
        />
      )}
      {rank === 'king' && (
        <path
          d="M272 246C250 222 214 232 196 262C226 274 256 272 272 256C288 272 318 274 348 262C330 232 294 222 272 246Z"
          fill={INK}
        />
      )}
      {mood === 'laughing' ? (
        <path
          d="M232 252H312A40 44 0 0 1 232 252Z"
          fill={INK}
          transform={rank === 'king' ? 'translate(0 30)' : undefined}
        />
      ) : (
        <Line
          d={mood === 'calm' ? 'M250 292q22 10 44 0' : 'M240 278Q272 322 304 278'}
          colour={INK}
          width={14}
        />
      )}
    </>
  )
}

/** A crown, a tiara, or a cap with a feather. */
function Hat({ rank, look }: { rank: Rank; look: Look }) {
  if (rank === 'king')
    return (
      <>
        <path
          d="M150 62L128 -82L204 -26L260 -112L316 -26L392 -82L370 62Q260 24 150 62Z"
          fill={GOLD}
          {...outline}
        />
        <circle cx="260" cy="-14" r="20" fill={look.trim} {...outline} />
        <circle cx="186" cy="8" r="13" fill={look.trim} {...outline} />
        <circle cx="334" cy="8" r="13" fill={look.trim} {...outline} />
      </>
    )
  if (rank === 'queen')
    return (
      <>
        <path
          d="M158 58Q172 -6 204 6Q226 -62 260 -62Q294 -62 316 6Q348 -6 362 58Q260 14 158 58Z"
          fill={GOLD}
          {...outline}
        />
        <circle cx="260" cy="-66" r="22" fill={look.trim} {...outline} />
        <circle cx="200" cy="0" r="16" fill={look.trim} {...outline} />
        <circle cx="320" cy="0" r="16" fill={look.trim} {...outline} />
      </>
    )
  return (
    <>
      <path d="M352 6C372 -70 430 -112 494 -104C486 -44 440 6 372 26Z" fill={GOLD} {...outline} />
      <path
        d="M112 92C76 10 176 -50 270 -42C366 -34 420 24 402 78C312 22 206 30 112 92Z"
        fill={look.trim}
        {...outline}
      />
    </>
  )
}

/** A sceptre, a flower, or a flag, each carrying the suit. */
function Held({ rank, shape, look }: { rank: Rank; shape: string; look: Look }) {
  if (rank === 'king')
    return (
      <>
        <Line d="M520 440V150" colour={GOLD} width={22} />
        <SuitAt shape={shape} colour={look.colour} x={520} y={104} size={116} />
      </>
    )
  if (rank === 'queen')
    return (
      <>
        <Line d="M520 380V170" colour="#00a35e" width={16} />
        <path d="M520 316q40 -44 62 -12q-26 34 -62 12Z" fill="#00a35e" />
        <SuitAt shape={shape} colour={look.colour} x={520} y={128} size={112} />
      </>
    )
  return (
    <>
      <Line d="M508 520V96" colour={INK} width={18} />
      <path d="M508 100H396L424 150L396 200H508Z" fill={look.trim} {...outline} />
      <SuitAt shape={shape} colour={look.colour} x={508} y={60} size={84} />
    </>
  )
}

export function Court({ rank, suit, shape, className }: CourtProps) {
  const look = LOOKS[suit]
  return (
    <svg className={className} viewBox="-10 -124 610 664" aria-hidden="true">
      <Held rank={rank} shape={shape} look={look} />
      <Line d="M205 380V520h-38M315 380V520h38" colour={INK} width={30} />
      <Line
        d={rank === 'queen' ? 'M75 250C30 262 20 320 78 338' : 'M75 250C40 280 28 320 34 356'}
        colour={INK}
        width={30}
      />
      <circle cx="260" cy="222" r="200" fill={RED} />
      <Line d="M448 262C478 284 498 282 516 262" colour={INK} width={30} />
      <Face look={look} rank={rank} />
      <Hat rank={rank} look={look} />
    </svg>
  )
}
