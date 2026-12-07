// SPDX-License-Identifier: Apache-2.0
//
// The Lexicon's entries (#107, #108): the creations the lab features, each with who discovered it
// and when. A maintainer adds an entry in a pull request, as Hall of Fame entries are added;
// CONTRIBUTING.md will say how (#109). The Atlas's Lexicon lists them (src/lexicon/lexicon.js),
// and Explore's Ships presets are built from the ships among them (src/explore/presets.js), so a
// featured ship shows in both places from this one source. No DOM.
//
// The first entries are nine ships found by a random search on 2026-11-19, while building Classic
// Methuselah's departure rule (#100): a few cells in a 3×3×3 box, centred in the seed box, that
// become a ship, a pattern that returns to its own shape moved. Each one's `ship` says when, with
// what period and shift; a test checks it on the engine. Speeds are in Life's unit, c: one cell
// per generation, which no pattern can beat.

import { validateRules } from '../unbounded/rules.js';

/** The kinds of entry, as the Lexicon names them. */
export const KINDS = Object.freeze({
  ship: 'Ship',
  'still-life': 'Still life',
  oscillator: 'Oscillator',
  'long-lived': 'Long-lived',
  other: 'Other',
});

/** Who the lab's own finds are credited to. */
export const THE_LAB = 'Morpheus Tech Lab';

/**
 * @typedef {object} Entry
 * @property {string} id - stable: Explore's presets and links use it
 * @property {string} name
 * @property {keyof KINDS} kind
 * @property {string} description - one line
 * @property {{birth: number[], survival: number[]}} rules
 * @property {Int32Array} cells - the seed, x, y, z triples, in the seed box. Shared: copy before changing.
 * @property {string} discoveredBy - the name the finder chose to show
 * @property {string} discovered - the date the first submission was received, YYYY-MM-DD
 * @property {number} [issue] - the submission's issue number, for an entry submitted through the
 *   Lexicon discovery form (#109); the entry's page links to it
 * @property {{from: number, period: number, shift: number[]}} [ship] - a ship: the generation its
 *   whole pattern is first a ship, its period and its shift over one period
 */

/** A ship's seed, found in cells 0 to 2, centred in the seed box: cells -1 to 1. */
const shipSeed = (cells) => Int32Array.from(cells.flatMap(([x, y, z]) => [x - 1, y - 1, z - 1]));

/** The lab's ships: straight ones by period, then speed; then the diagonal ones by period. */
const SHIPS = [
  {
    id: 'ship-p1',
    name: 'Ship: period 1, c',
    description: '17 cells that shed to an 8-cell ship by generation 24, then fly along +x one cell a generation, the fastest any pattern can go.',
    rules: { birth: [4], survival: [6] },
    seed: [[1, 0, 0], [0, 1, 0], [2, 1, 0], [0, 0, 1], [2, 0, 1], [0, 1, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [0, 0, 2],
      [2, 0, 2], [0, 1, 2], [1, 1, 2], [2, 1, 2], [0, 2, 2], [1, 2, 2], [2, 2, 2]],
    ship: { from: 24, period: 1, shift: [1, 0, 0] },
  },
  {
    id: 'ship-p2-c',
    name: 'Ship: period 2, c',
    description: 'A ship by generation 10: 2 cells along +x every 2 generations, wobbling up and down in z as it goes.',
    rules: { birth: [4], survival: [7] },
    seed: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [2, 0, 1], [1, 1, 1], [0, 2, 1], [2, 2, 1], [0, 0, 2], [2, 0, 2], [1, 1, 2]],
    ship: { from: 10, period: 2, shift: [2, 0, 0] },
  },
  {
    id: 'ship-p2-c2',
    name: 'Ship: period 2, c/2',
    description: 'A ship by generation 3: one cell along -y every 2 generations, wobbling in x and z.',
    rules: { birth: [5, 6], survival: [1, 4, 9] },
    seed: [[1, 0, 0], [2, 0, 0], [1, 1, 0], [2, 1, 0], [0, 2, 0], [1, 2, 0], [2, 2, 0], [0, 0, 1], [2, 0, 1], [0, 1, 1], [1, 2, 1],
      [0, 0, 2], [1, 0, 2], [2, 0, 2], [0, 1, 2], [2, 1, 2], [1, 2, 2], [2, 2, 2]],
    ship: { from: 3, period: 2, shift: [0, -1, 0] },
  },
  {
    id: 'ship-p3',
    name: 'Ship: period 3, c',
    description: 'A ship by generation 19: 3 cells along +y every 3 generations.',
    rules: { birth: [4], survival: [7, 8, 11] },
    seed: [[2, 0, 0], [1, 1, 0], [2, 1, 0], [0, 2, 0], [2, 2, 0], [0, 1, 1], [1, 1, 1], [0, 2, 1], [2, 2, 1], [0, 0, 2], [2, 0, 2], [2, 1, 2], [1, 2, 2]],
    ship: { from: 19, period: 3, shift: [0, 3, 0] },
  },
  {
    id: 'ship-p4',
    name: 'Ship: period 4, c',
    description: 'A ship by generation 22: 4 cells down, along -z, every 4 generations, 17 and 13 cells by turns.',
    rules: { birth: [4], survival: [] },
    seed: [[1, 0, 0], [2, 0, 0], [1, 1, 0], [2, 1, 0], [0, 0, 1], [2, 0, 1], [2, 1, 1], [0, 2, 1], [2, 2, 1], [0, 0, 2], [0, 1, 2],
      [1, 1, 2], [2, 1, 2], [1, 2, 2], [2, 2, 2]],
    ship: { from: 22, period: 4, shift: [0, 0, -4] },
  },
  {
    id: 'ship-p6',
    name: 'Ship: period 6, c',
    description: 'A ship by generation 3: 6 cells along +x every 6 generations, between 8 and 11 cells on the way.',
    rules: { birth: [4], survival: [] },
    seed: [[1, 0, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0], [2, 2, 0], [0, 0, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1], [1, 0, 2], [0, 1, 2], [1, 1, 2]],
    ship: { from: 3, period: 6, shift: [6, 0, 0] },
  },
  {
    id: 'ship-p12',
    name: 'Ship: period 12, c/6',
    description: 'A ship by generation 6: only 2 cells along +y every 12 generations, wobbling in x and z on the way.',
    rules: { birth: [4], survival: [1, 5] },
    seed: [[0, 0, 0], [1, 0, 0], [2, 0, 0], [1, 2, 0], [1, 0, 1], [1, 1, 1], [2, 1, 1], [2, 2, 1], [0, 0, 2], [1, 0, 2], [2, 0, 2], [1, 1, 2], [1, 2, 2]],
    ship: { from: 6, period: 12, shift: [0, 2, 0] },
  },
  {
    id: 'diagonal-p4',
    name: 'Diagonal ship: period 4, c/4',
    description: 'A ship by generation 36: one cell along +x and one along -y every 4 generations.',
    rules: { birth: [6, 7], survival: [2, 4, 5, 7, 10] },
    seed: [[0, 0, 0], [2, 0, 0], [0, 1, 0], [1, 1, 0], [0, 2, 0], [1, 2, 0], [2, 2, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [2, 1, 1],
      [0, 2, 1], [1, 2, 1], [0, 0, 2], [2, 0, 2], [0, 1, 2], [2, 1, 2], [0, 2, 2], [1, 2, 2], [2, 2, 2]],
    ship: { from: 36, period: 4, shift: [1, -1, 0] },
  },
  {
    id: 'diagonal-p6',
    name: 'Diagonal ship: period 6, c/6',
    description: 'A ship by generation 2: one cell along -x and one along -y every 6 generations.',
    rules: { birth: [5, 6], survival: [5, 7, 10, 12] },
    seed: [[2, 0, 0], [0, 2, 0], [1, 2, 0], [2, 0, 1], [2, 1, 1], [0, 2, 1], [1, 2, 1], [2, 2, 1], [0, 2, 2], [2, 2, 2]],
    ship: { from: 2, period: 6, shift: [-1, -1, 0] },
  },
].map(({ seed, rules, ...entry }) => ({
  ...entry,
  kind: 'ship',
  rules: validateRules(rules),
  cells: shipSeed(seed),
  discoveredBy: THE_LAB,
  discovered: '2026-11-19',
}));

/** @type {Entry[]} Every entry, in the order the Lexicon lists them. */
export const ENTRIES = Object.freeze([...SHIPS]);

/** @returns {Entry | undefined} */
export function entryById(id) {
  return ENTRIES.find((entry) => entry.id === id);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-11-19 as "19 November 2026", the same in every browser. */
export function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Discovered by …, date", as a card, an entry and a match say it. */
export const creditText = (entry) => `Discovered by ${entry.discoveredBy}, ${dateText(entry.discovered)}`;
