---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Make every sound in the browser, from recipes and numbers, with no audio files

## Context and Problem Statement

Each country should have its own music, and hundreds of animals make sounds. Recordings are large, and each has its own licence. Where does the sound come from?

## Decision Drivers

- "Must be data-light. Open source. Maybe generated?" (Luke, 2026-12-31).
- Music should match the country and the landscape, without being a stereotype.
- It shouldn't be disruptive, and needs controls (Luke, 2026-12-31).
- A phone mustn't get hot making it.

## Considered Options

**The player**

- A small one of our own on Web Audio
- A library: Tone.js, ZzFX, Elementary or Pink Trombone

**Animals' calls**

- Described in numbers, as a spectrogram would show them
- Recordings
- A short recipe by hand for each of a few

## Decision Outcome

Chosen options: "A small one of our own" and "Described in numbers" ([#17](https://github.com/lukeocodes/life-games/pull/17), [#37](https://github.com/lukeocodes/life-games/pull/37)).

- **Music starts from words.** Each part of a country is described in [`briefs.ts`](../../src/client/music/briefs.ts), with what it should never sound like, and that becomes a recipe in [`traditions.ts`](../../src/client/music/traditions.ts). Tests hold the recipe to the description. Luke suggested starting from a description.
- **Someone from the place listens to it before it opens** (Luke, 2027-01-01). The guide in [`src/client/music`](../../src/client/music) already suggests it, and now it's a rule ([0006](0006-places-open-one-at-a-time.md)).
- It writes a new tune each time and then rests for a minute or more.
- **Calls are lines in [`sounds.csv`](../../seeds/base/sounds.csv).** An AI described 1,329 animals, and the pitch of 343 was moved to match real recordings. Those were only measured, and none is in the repository. A few that people know best are tuned by ear.
- A bird that can be found sings clearly from one side. Animals far off are faint and echoing and come from nowhere in particular, so nobody goes looking for them.
- Crickets, animals and music take turns. How loud each is next to the others is `BASE` in [`src/client/sound.ts`](../../src/client/sound.ts), set by Luke by ear ([#30](https://github.com/lukeocodes/life-games/pull/30)).
- Settings have sliders for everything, music, nature and weather, and effects.

### Consequences

- Good, because all of it is a few kilobytes of code and some numbers, and works offline.
- Good, because there's nobody else's recording to license or credit.
- Bad, because a made call is recognisable at best, and never the real thing.
- Bad, because tests can check a recipe but can't tell if it sounds right. Someone has to listen, ideally someone from there.

### Confirmation

[`src/client/music/music.test.ts`](../../src/client/music/music.test.ts), [`src/client/calls.test.ts`](../../src/client/calls.test.ts) and [`src/client/voices/voice.test.ts`](../../src/client/voices/voice.test.ts).

## Pros and Cons of the Options

### A library

- Good, because instruments and effects come ready made.
- Bad, because our own player was about 2 KB and already did what was needed.
- Bad, because Pink Trombone is under the GPL. We learned from its method and used none of its code.

### Recordings

- Good, because nothing sounds more like a lion.
- Bad, because of their size, and a licence and credit for each.

### A short recipe by hand for each of a few

- Good, because each can be tuned by itself.
- Bad, because it covered 25 animals, and every other bird had a made-up chirp.

## Still open

- 48 calls are marked `check` in `sounds.csv`, because the description and the recordings disagree. Someone needs to listen to them.
