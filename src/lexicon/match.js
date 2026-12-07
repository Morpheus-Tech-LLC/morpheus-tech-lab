// SPDX-License-Identifier: Apache-2.0
//
// Is it already in the Lexicon? (#109) Before a discovery is submitted, the lab checks it against
// the entries. Two creations are the same when their rules are, and their cells are after a
// translation and one of the cube's 48 symmetries: its rotations, and their mirror images. Since a
// rule in the lab counts neighbours without regard to direction, a turned or mirrored creation
// lives exactly as the original does. For a ship, any generation of its cycle counts too: a ship
// caught at another phase is the same ship. CONTRIBUTING.md judges "same" this way. No DOM.

import { ENTRIES } from './entries.js';
import { formShip } from './ships.js';
import { validateRules } from '../unbounded/rules.js';

/** The 48 symmetries of the cube: each a permutation of the axes and a sign for each. */
export const SYMMETRIES = (() => {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  const out = [];
  for (const perm of perms) {
    for (let signs = 0; signs < 8; signs++) out.push({ perm, sign: [0, 1, 2].map((a) => ((signs >> a) & 1 ? -1 : 1)) });
  }
  return Object.freeze(out);
})();

/**
 * Cells in a form that doesn't depend on where they are or which way they face: the least, as text,
 * of the 48 symmetric images, each moved so its lowest corner is at the origin and sorted.
 * @param {Int32Array | number[]} flat - x, y, z triples
 * @returns {string}
 */
export function canonical(flat) {
  const n = flat.length / 3;
  let best = null;
  for (const { perm, sign } of SYMMETRIES) {
    const cells = new Array(n);
    const min = [Infinity, Infinity, Infinity];
    for (let i = 0; i < n; i++) {
      const c = [0, 1, 2].map((a) => sign[a] * flat[3 * i + perm[a]]);
      for (let a = 0; a < 3; a++) min[a] = Math.min(min[a], c[a]);
      cells[i] = c;
    }
    const text = cells.map((c) => [c[0] - min[0], c[1] - min[1], c[2] - min[2]])
      .sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2])
      .map((c) => c.join(',')).join(';');
    if (best === null || text < best) best = text;
  }
  return best;
}

const rulesKey = (rules) => {
  const { birth, survival } = validateRules(rules);
  return `B${birth.join(',')}/S${survival.join(',')}`;
};

/** Each entry's forms, worked out once: its seed's, and for a ship each phase's. */
let forms = null;
function entryForms() {
  if (forms) return forms;
  forms = ENTRIES.map((entry) => {
    const shapes = new Set([canonical(entry.cells)]);
    if (entry.ship) for (const phase of formShip(entry).phases) shapes.add(canonical(phase));
    return { entry, rules: rulesKey(entry.rules), shapes };
  });
  return forms;
}

/**
 * The Lexicon entry a creation is, if any.
 * @param {{ rules: {birth: number[], survival: number[]}, cells: Int32Array | number[] }} creation
 * @returns {import('./entries.js').Entry | null}
 */
export function findInLexicon({ rules, cells }) {
  if (!cells.length) return null;
  const key = rulesKey(rules);
  const shape = canonical(cells);
  return entryForms().find((f) => f.rules === key && f.shapes.has(shape))?.entry ?? null;
}
