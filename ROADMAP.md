# Morpheus Tech Lab roadmap

**Morpheus Tech Lab** is an open-source cellular-automata, math-engine and simulator project,
built with the community. Its live demos are free to use in your browser at
[lab.morpheustech.net](https://lab.morpheustech.net/). It began by re-imagining Conway's Game of
Life in three dimensions. As of 2.0 it holds Game of Life 3D, bounded and unbounded; Game of
Life 2D on a flat board; Rule 30, on the flat view or stacked in 3D; Wireworld 3D, with a Game
of Life computer built from its circuits; the Abelian sandpile, flat or in 3D; and a sine wave.
You can seed, play, rewind, slice and orbit them, and Game of Life 3D (bounded), Game of Life 2D
and Rule 30's stacked view compute on your GPU where your browser can. Everything runs on your
own computer; nothing is sent anywhere.

This roadmap is a direction, not a promise. Items may change order, change shape, or be dropped,
and none of them has a date. Work aimed at a particular release is in that release's milestone,
[below](#milestones).

- **Ideas and questions** go to
  [issues](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues) and
  [Discussions](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/discussions).
- **Work that is ready to pick up** is labelled
  [`ready`](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/labels/ready).
- **To build something**, read [CONTRIBUTING.md](CONTRIBUTING.md) first. Every issue goes from
  idea to planning to ready, and work starts from a ready one.

## Milestones

From 2.1.0 on, each planned release has a
[milestone](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestones) listing the issues it is aimed to ship. A
milestone has a target date: a target, not a promise, and an issue can move to a later one.
[RELEASING.md](RELEASING.md#milestones) says how they work. The first,
[2.1.0](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestone/1), shipped in full: the
Atlas's Lexicon and its last sections, with follow-ups and process.

| Milestone | Target | What it is for |
|---|---|---|
| [2.2.0](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestone/3) | 30 June 2027 | Rule 30's stacked view drawn from the flat run ([#227](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/227)), with a new way to draw a block of cells, and the ideas accepted for it |
| [Season 0 close](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestone/2) | 31 March 2027 | A patch that closes Season 0 on the site |

## Season 0 of the contests

Three contests on the unbounded engine, open to everyone in the lab's **Contests** banner:
**Speed**, **Methuselah** and **Classic Methuselah**. Entries close at **11:59 PM Central Time on
31 March 2027**. Every result is checked by replaying it from its seed, and verified entries
go into each contest's Hall of Fame. Season 0 runs on the CPU only, so every entrant runs the
same engine. Its close is a release of its own, the
[Season 0 close](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/milestone/2) milestone.

| # | Next | Description |
|---|------|-------------|
| [#42](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/42) | **Contained chaos** | A Discovery contest for a later season |

## The Atlas

*An atlas of Life in 3D* is the lab's working paper on Game of Life 3D: its rules and how many
there are, what has been found living in them, what is still unknown, and why the lab exists to
explore them. It
records what is found in the **Lexicon**, which the paper cites. The plan was
[#185](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/185), complete in 2.1.0; each
item below was one of its pieces. The paper is revised as the lab and its community find more, and
the Lexicon grows with every discovery featured.

| # | Item | Description |
|---|------|-------------|
| [#186](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/186) | **The page, and the paper's math** | The Atlas button, the contents, and the paper's counting of neighbourhoods and rule classes, with proofs (shipped in 1.9.0) |
| [#187](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/187) | **Counting calculator** | Pick a dimension, neighbourhood and rule class, and see how many rules there are (shipped in 2.1.0) |
| [#107](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/107) | **Lexicon** | The lab's book of creations inside the Atlas: patterns people found, with credit for who discovered them and when, each ready to open in the simulator. Its pieces: [#108](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/108), the Lexicon with the lab's ships (shipped in 2.1.0), and [#109](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/109), submitting a discovery (shipped in 2.1.0) |
| [#188](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/188) | **What lives in the space** | The paper's section on still lifes, oscillators, ships and methuselahs, citing the Lexicon (shipped in 2.1.0) |

## The engine

Built: an unbounded engine, where a pattern can grow without walls, and the contests on it. The
plan, with the decisions behind it, is [#44](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/44); each item below was one of its sub-issues.
Ideas for after it are talked through in [Discussion #45](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/discussions/45).

| # | Item | Description |
|---|------|-------------|
| [#35](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/35) | **Unbounded engine core** | Game of Life 3D without edges: chunks allocated where the cells are, one lockstep per generation, with tests |
| [#36](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/36) | **Engine in a Web Worker** | Timed and open-ended runs off the main thread, with live statistics |
| [#37](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/37) | **Game of Life 3D (unbounded)** | A mode for the unbounded world, run indefinitely, with no score (first called Explore) |
| [#38](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/38) | **Canonical state and replay** | A hash of the world's state, and a verifier that replays a result from its seed |
| [#39](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/39) | **Benchmarks** | Measurements that pin the chunk size and the contests' values |
| [#40](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/40) | **Contests and Speed** | A Contests view, the Speed contest and a Hall of Fame |
| [#41](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/41) | **Methuselah** | A Discovery contest: the longest-lived pattern that settles inside an arena |
| [#100](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/100) | **Classic Methuselah** | A Discovery contest: Methuselah with ships leaving at the edge, so a pattern that settles after sending off ships scores. It took Contained chaos's place in Season 0 |
| [#43](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/43) | **Bounded and unbounded** | The unbounded engine's arena can wrap around or have walls; the two Game of Life 3D modes are named bounded and unbounded, each saying what it computes on (GPU or CPU, talked through in [Discussion #122](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/discussions/122)); and the precomputed modes' size and generation caps become advice on the memory each run needs |

## New demos

Shipped since the lab began, each a mode of its own: Game of Life 3D (unbounded), Game of Life
2D, Rule 30 on the flat view, Wireworld 3D with its Game of Life computer, and the Abelian
sandpile in 3D. Next:

| # | Demo | Description |
|---|------|-------------|
| 1 | **Upload Starting Seed** | Start from your own seed in more formats: a CSV matrix, voxels, or a converted 3D file. Today Game of Life 3D takes the lab's own seed files, and Game of Life 2D takes RLE |
| 2 | **More automata** | New rule families, each a demo of its own |

New demos are written from scratch for the lab and run in the browser, on the CPU first.

## The brand restyle

[#127](https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/127): restyle the chrome, meaning the controls, panels and info displays around the simulation, to
the Morpheus Tech brand. The brand tokens are already in the repo at
[`src/brand/tokens.css`](src/brand/tokens.css), pinned by [`brand.lock`](brand.lock), but
nothing imports them yet. The restyle imports and uses them; it does not edit the pinned file.

## Community

- **GitHub Discussions**, for questions, ideas and showing what you made with the lab.
