# Music for a new country

Start from words, not notes. Answer the question below, then turn the answer into a recipe. It works the same for a person or for an AI, which can be given this page as its prompt.

## 1. Describe it

> How would you describe traditional music from **[place]** to someone who has never heard it? Say how it feels, what carries the tune, what plays underneath, how the rhythm moves and what shape the melodies have. Name real instruments and the people who play them. Look them up, and leave out anything you can't find a source for.

Put the answer in [`briefs.ts`](briefs.ts), with what it should **never** sound like: the film-score version, a neighbour's music, or one side of a conflict.

If parts of a country sound different, give each its own brief, by the start of its maps' ids. If many peoples live there, describe what they share, and say so.

## 2. Turn it into a recipe

Add it to [`traditions.ts`](traditions.ts). Every word in the brief should show up in the recipe:

| The brief says                             | The recipe has                          |
| ------------------------------------------ | --------------------------------------- |
| A melody in phrases                        | `kind: 'air'`                           |
| Patterns that go round and lock together   | `kind: 'round'`                         |
| What carries the tune, and what's under it | `lead`, `under`, `plucked`, `drone`     |
| One calls and others answer                | `answers`                               |
| Melodies that start high and fall          | `falls`                                 |
| Dotted, lilting, in threes, in sixes       | `bar`, `rhythms`, or `lows` and `highs` |
| Quick notes before the main ones           | `graces`                                |
| The scale                                  | `modes` and `pool`, or `low` and `high` |
| Drums that pull against each other         | `beat`, or `drum` and `bell`            |

If no voice in [`band.ts`](band.ts) sounds like the instrument, make one. Don't reach for the nearest plucked string.

## 3. Keep inside the guardrails

The tests check these for every place, landscape and time of day:

- Only the instruments in the brief play, and the first one has the tune.
- Every note is in one of the brief's scales.
- A bar lasts as long as the brief says.
- It never plays more than 5 notes a second, or a flute as high as the birds.
- A pattern isn't the same from one time round to the next.
- It lasts about a minute or a minute and a half.
- Two places never have the same instrument with the same rhythm.

They can't tell if it sounds right. Listen to it, and ask someone from there.
