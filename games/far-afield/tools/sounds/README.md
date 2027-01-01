# Sounds for more animals

Nobody records anything. Someone, or an AI, describes an animal's call in numbers, and the game plays the description with Web Audio. All of them are in [`sounds.csv`](../../seeds/base/sounds.csv), and [`voice.ts`](../../src/client/voices/voice.ts) plays them. An animal that isn't in there is silent.

## 1. Describe them

Give this to an AI with a list of ids, names and scientific names, about a hundred at a time. Ask what a spectrogram shows, not for an instrument: instruments pull every animal towards the middle of a piano.

> For each animal in your list, write down what a spectrogram of its best-known call would show, as if reading it off a sonogram in a field guide or a bioacoustics paper. Don't think of an instrument or a tune: that pulls every animal towards the middle of a piano.
>
> Work through these in order for each animal, before you write its numbers:
> 1. Which call? The one people know it by and record most often. If it makes no sound that a person a few metres away would notice, or only ultrasound, write just {"id": "...", "silent": true}. That's true of most reptiles, butterflies and many small mammals. Don't invent a call for an animal you don't know one for. If you know its relatives' calls well, use those and lower "sure".
> 2. "hz", the dominant frequency: the loudest band, through one syllable, evenly spaced in time. Check it against body size and against close relatives. Most small songbirds are at 2,500 to 8,000 Hz. Harsh voices such as parrots, crows, gulls and monkeys have their loudest band well above the pitch you'd hum, often at 1,500 to 3,000 Hz.
> 3. "base", the fundamental: the spacing between the harmonics. For a clean whistle it's the same as the dominant frequency. For a harsh, nasal or barking voice it's lower, often a half to a fifth. For a noise with no pitch, use 0.
> 4. The movement inside ONE syllable: up, down, an arch, flat or a zigzag. Give 2 to 6 points.
> 5. Time. "ms" for one syllable and "gap" for the silence after it. Count how many fit in a second and check it. Most bird syllables last 50 to 250 ms, and people tend to guess too long. Only hoots, howls and whistled songs go past 500.
> 6. Tone: "pure" from 0 (a hiss, click or rasp) through 0.5 (reedy or nasal) to 1 (a clean whistle), and "rough" from 0 (smooth) to 1 (a growl or a buzz). If it trills or pulses inside a syllable, give the rate in "flutter".
>
> Write one JSON array to your output file, one object per animal:
> {"id": "...", "call": "which call, in a few words",
>  "phrase": [{"say": "coo", "hz": [300, 340, 320], "ms": 400, "gap": 100, "loud": 0.5, "repeat": 1, "flutter": 0}],
>  "base": 300, "times": how often the phrase comes round, "rest": ms between phrases,
>  "pure": 0.9, "rough": 0.1, "varies": false, "sure": 0 to 1, how confident you are in "hz",
>  "far": how many metres away a person can hear it, if it stays below 1,400 Hz}
> "base" is the average fundamental over the call. "repeat" plays that syllable several times in a row, each followed by its gap. "varies" is true if it mixes up its notes as it goes, as a thrush or a warbler does, and false if it says the same thing each time. Keep the whole thing between 1 and 12 seconds.

## 2. Check them against real ones, if you can

AIs are good at rhythm and tone, and less good at pitch. Of the 391 animals with clear recordings, 281 descriptions were within half an octave, and 346 within an octave.

[`measure.py`](measure.py) finds the pitch in a folder of recordings. It needs NumPy, and at least five recordings of each animal, as 16-bit mono samples at 22,050 Hz in `recordings/<id>/*.raw`. Give it dozens of animals at once, because it finds the wind and the traffic by what they all share. Ours were from [iNaturalist](https://www.inaturalist.org). They were measured and thrown away, and none of them is in the game.

```sh
python measure.py measured.json recordings
```

## 3. Add them

```sh
node add.ts described.json measured.json
```

It moves the pitch to where the recordings have it. If the two are more than an octave apart, or half an octave when the description was sure, they're probably of different calls. It leaves those as described, and puts `check` under `pitch`. **Those need someone to listen.**

To change one by hand, edit its row. `300-340-320:400+100x2*.5~25` goes through 300, 340 and 320 Hz in 400 milliseconds, rests for 100, does it twice, at half the loudness, and flutters 25 times a second. The last three are optional.

A few that people know best are tuned by ear in [`tuned.ts`](../../src/client/voices/tuned.ts), and it wins over `sounds.csv`. The lion is there too. It has a [throat](../../src/client/voices/throat.ts) of its own, because no instrument roars.
