---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Have one walking speed for everyone, and let the ground, rain and kit change it

## Context and Problem Statement

On a phone, pushing the joystick further went faster than anyone could go on a computer. Meanwhile water and bushes were walls. How fast do people move, and what stops them?

## Decision Drivers

- The same speed on a phone and a computer, with a bicycle as the way to go faster (Luke, 2027-01-01).
- The ground should matter without trapping anyone.

## Considered Options

**Speed**

- One walking speed, and a bicycle
- Creeping, walking and running, by how far the joystick is pushed or with a key

**Shrubs and water**

- Slow people down
- Stop them

## Decision Outcome

Chosen options: "One walking speed, and a bicycle" ([#39](https://github.com/lukeocodes/life-games/pull/39)) and "Slow people down" ([#54](https://github.com/lukeocodes/life-games/pull/54)).

- Walking is 160 units a second, cycling 320 and boats 216 (`WALK`, `CYCLE` and `SAIL` in [`src/client/game.ts`](../../src/client/game.ts)).
- A shrub takes it to 50%, wading to 35%, or 60% in waders. Being soaked takes it to 60% on land ([`src/play/wet.ts`](../../src/play/wet.ts)).
- Wading and rain make people wet, and they dry on land. A rain jacket and waders prevent it while they're worn.
- Trees, rocks, deep water and the thick growth round the edge still stop everyone. Deep water is drawn darker.
- Nobody cycles in town, or through shrubs or water. Out in the wild they get off and back on by themselves.
- A bicycle frightens animals sooner.

### Consequences

- Good, because no device has an advantage.
- Good, because waders, a jacket and a bicycle are worth buying.
- Bad, because nobody can hurry for a few seconds without a bicycle.

### Confirmation

[`src/play/wet.test.ts`](../../src/play/wet.test.ts), [`src/client/stick.test.ts`](../../src/client/stick.test.ts), and [`src/world/land.test.ts`](../../src/world/land.test.ts) for where people can push through.

## Pros and Cons of the Options

### Creeping, walking and running

- Good, because it gave people more control.
- Bad, because the joystick reached speeds the keys couldn't.

### Stop them

- Good, because it was simple.
- Bad, because people had to go round every pond and bush.
