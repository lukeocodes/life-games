---

status: accepted, not built yet
date: 2027-01-01
decision-makers: Luke Oliff
---

# Welcome fixes that come with a source, and say where AI was used

## Context and Problem Statement

The repository is public and the game is full of facts that someone may know better. Much of it was also made with AI. How does someone outside send a fix, who decides, and what do we say about AI?

## Decision Drivers

- It's open source, and the seeds are plain text so that anyone can correct them ([0004](0004-the-world-is-plain-text-seeds.md)).
- A merge goes live by itself ([0003](0003-host-on-netlify-with-one-project.md)).
- People should know how what they're looking at was made.

## Considered Options

- Welcome fixes that come with a source, and have Luke approve each one

No other option was written down.

## Decision Outcome

Chosen option: "Welcome fixes that come with a source, and have Luke approve each one" (Luke, 2027-01-01).

- A change to a fact says where it comes from, and its source has to allow it ([0004](0004-the-world-is-plain-text-seeds.md)).
- **Luke approves every merge.**
- **The credits say that AI helped to make the game.**

### Consequences

- Good, because people who know a place or an animal can put it right.
- Bad, because everything waits for one person.

### Confirmation

Nothing yet. It isn't built.

## Still open

- **Write the guide**, as a CONTRIBUTING file. There isn't one.
- **Add AI to the credits**, in [`src/client/options.ts`](../../src/client/options.ts). The graphics maker's licence already says its pictures were made with Claude, and the sounds' guide says an AI described the calls.
