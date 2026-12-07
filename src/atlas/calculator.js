// SPDX-License-Identifier: Apache-2.0
//
// The Atlas's counting calculator (#187), in section 3: choose the plane or space, a
// neighbourhood and its range, and a class of rules, and it gives the number of neighbours and
// the count of rules. The counts are counts.js's, the same that fill the paper's table. A count
// is printed exactly while it is short enough to read, and otherwise as a power of 2 with its
// size and number of digits. Its lines use markup.js's inline markup. No DOM.

import { neighbourCount, ruleCounts, digitsOfPowerOfTwo, scientific, grouped } from './counts.js';

/** The choices, in the order the calculator offers them. */
export const DIMENSIONS = [
  { value: 2, label: 'Plane (2D)' },
  { value: 3, label: 'Space (3D)' },
];
export const KINDS = [
  { value: 'vonNeumann', label: 'von Neumann' },
  { value: 'moore', label: 'Moore' },
];
export const RANGES = [
  { value: 1, label: '1' },
  { value: 2, label: '2' },
];
export const CLASSES = [
  { value: 'general', label: 'General', formula: '2^{2^{*n*+1}}' },
  { value: 'isotropic', label: 'Isotropic', formula: '2^{2*m*}' },
  { value: 'outerTotalistic', label: 'Outer-totalistic', formula: '2^{2*n*+2}' },
  { value: 'totalistic', label: 'Totalistic', formula: '2^{*n*+2}' },
];

/** What it opens on: the lab's own Game of Life 3D, 26 neighbours, outer totalistic. */
export const DEFAULT_CHOICE = Object.freeze({ d: 3, kind: 'moore', r: 1, cls: 'outerTotalistic' });

/** The longest count, in digits, printed in full; a longer one is given by its size. */
export const MAX_EXACT_DIGITS = 80;

const cache = new Map();
/** ruleCounts() for a neighbourhood, computed once: the isotropic count takes a moment. */
function countsFor(d, kind, r) {
  const key = `${d}/${kind}/${r}`;
  if (!cache.has(key)) cache.set(key, ruleCounts({ d, kind, r }));
  return cache.get(key);
}

/**
 * The exponent e of a class's count 2^e for a neighbourhood.
 * @param {{ d: 2 | 3, kind: 'vonNeumann' | 'moore', r: 1 | 2, cls: string }} choice
 * @returns {bigint}
 */
export function exponentOf({ d, kind, r, cls }) {
  const counts = countsFor(d, kind, r);
  if (!(cls in counts) || !CLASSES.some((c) => c.value === cls)) throw new Error(`Unknown class: ${cls}`);
  return counts[cls];
}

/** Digits as the calculator says them: in full while short, otherwise rounded. */
function digitsText(digits) {
  if (digits < 10n ** 15n) return grouped(digits);
  const s = String(digits);
  return `about ${s[0]}.${s.slice(1, 3)} × 10^{${s.length - 1}}`;
}

/**
 * What the calculator shows for a choice.
 * @param {{ d: 2 | 3, kind: 'vonNeumann' | 'moore', r: 1 | 2, cls: string }} choice
 * @returns {{ n: number, e: bigint, digits: bigint, exact: bigint | null, m: bigint | null,
 *   lines: string[] }} the neighbours, the exponent, the count's digits, the count itself if it
 *   is printed in full, the isotropic classes, and the lines to show, in markup
 */
export function calculate(choice) {
  const { d, kind, r, cls } = choice;
  if (![2, 3].includes(d) || ![1, 2].includes(r) || !KINDS.some((k) => k.value === kind)) {
    throw new Error(`No such neighbourhood: ${JSON.stringify(choice)}`);
  }
  const n = neighbourCount({ d, kind, r });
  const e = exponentOf(choice);
  const digits = digitsOfPowerOfTwo(e);
  const klass = CLASSES.find((c) => c.value === cls);
  const m = cls === 'isotropic' ? countsFor(d, kind, r).classes : null;
  const exact = digits <= BigInt(MAX_EXACT_DIGITS) ? 2n ** e : null;

  const lines = [`Neighbours: *n* = ${n}`];
  if (m !== null) lines.push(`Arrangements of the neighbours up to symmetry: *m* = ${grouped(m)}`);
  const power = cls === 'general' ? `2^{2^{${n + 1}}} = 2^{${grouped(e)}}` : `2^{${grouped(e)}}`;
  lines.push(`${klass.label} rules: ${klass.formula} = ${power}`);
  if (exact !== null) {
    lines.push(`= ${grouped(exact)}`);
  } else if (e < 10n ** 15n) {
    const { mantissa, exponent } = scientific(e);
    lines.push(`≈ ${mantissa} × 10^{${grouped(exponent)}}, a number with ${digitsText(digits)} digits`);
  } else {
    lines.push(`A number with ${digitsText(digits)} digits, too many to print`);
  }
  return { n, e, digits, exact, m, lines };
}

/** Every choice the calculator offers, for the tests. */
export function allChoices() {
  return DIMENSIONS.flatMap(({ value: d }) => KINDS.flatMap(({ value: kind }) => RANGES.flatMap(({ value: r }) =>
    CLASSES.map(({ value: cls }) => ({ d, kind, r, cls })))));
}
