---

status: accepted
date: 2027-01-01
decision-makers: Luke Oliff
---

# Keep one MADR 4 record per subject in docs/decisions, and update it in place

## Context and Problem Statement

Far Afield was designed and built quickly, and its reasons are spread over pull requests and conversations. Someone joining later can read the code to learn what it does, but not why, or what else was tried. Where do we write that down, and in what shape?

## Decision Drivers

- The reasons should live beside the code, and move with the game if it moves.
- People and agents both read them, so they need plain Markdown and a predictable structure.
- A reader wants what holds today, not the story of how it got there.
- Luke already keeps records this way for Life, and asked for the same here (Luke, 2027-01-01).

## Considered Options

**Where decisions are written down**

- MADR 4 in `docs/decisions/`, inside the game's own folder
- The README and pull request descriptions, as before

**What the first records say**

- A baseline: what holds on 1 January 2027, flattened from everything before it
- A record for each step that led there

## Decision Outcome

Chosen option: "MADR 4 in `docs/decisions/`, inside the game's own folder", because it's the format Life uses, it has a place for the options we left, and the folder goes wherever the game goes.

Chosen option: "A baseline", because Luke asked for the existing state rather than the entire evolution (Luke, 2027-01-01).

Rules:

- Files are named `NNNN-short-title-in-kebab-case.md`, numbered in order from `0000`. Numbers are never reused.
- **One record for each subject.** A new record answers a question no other record answers.
- Every record starts with `status`, `date` and `decision-makers`. Status is one of `proposed`, `accepted`, `accepted, not built yet`, `rejected` or `deprecated`.
- **A changed decision changes its record.** Rewrite what's no longer true, set `date`, and keep the option we left under "Considered Options" with why we left it. Git keeps the earlier text. Don't write a second record to replace the first.
- A change that makes a decision worth recording brings its record, or its change to one, with it.
- Unfinished work and unanswered questions go under `## Still open`. To see all of them, run `grep -A 20 "^## Still open" docs/decisions/*.md`.
- A decision that Luke made himself has his name and the date beside it.
- **If nobody wrote a reason down, the record says so.** Don't make one up.

### How the baseline was made

The first records, 0000 to 0031, were written together from the code on `main` at `c8b5fa3`, pull requests 1 to 60, and the project's conversations. Where an old discussion and the code differ, they follow the code. They only list options that were really considered or used, so some have just one. Records 0032 to 0036 followed the same day, from questions the code left open and Luke then answered.

### Consequences

- Good, because what holds today is in one place for each subject.
- Good, because the options we left stay listed, so nobody has to try them again to find out.
- Bad, because a record goes stale if a change forgets it.
- Bad, because the README explains some of the same things. It says how to work on each part, and the records say why it's like that.

### Confirmation

Nothing checks this by machine. Whoever reviews a change asks whether it changes a record.

## Pros and Cons of the Options

### The README and pull request descriptions

- Good, because there's nothing extra to write.
- Bad, because the README has no place for what was turned down, and nobody reads old pull requests.

### A record for each step that led there

- Good, because it would show how the thinking changed.
- Bad, because much of it was replaced within a day, and a reader would have to follow the chain to learn what holds.

## More Information

The template is at https://adr.github.io/madr/.
