// SPDX-License-Identifier: Apache-2.0
//
// The Atlas's counting calculator (#187): every choice gives the count the paper's table gives,
// and that count agrees with a computation of its own here, from the class's formula.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allChoices, calculate, exponentOf, DEFAULT_CHOICE, MAX_EXACT_DIGITS } from '../../src/atlas/calculator.js';
import { NEIGHBOURHOODS, ruleCounts, offsets } from '../../src/atlas/counts.js';
import { SECTIONS, countCell } from '../../src/atlas/paper.js';
import { parseInline } from '../../src/atlas/markup.js';

test('it offers every neighbourhood of the paper, each with the four classes', () => {
  const choices = allChoices();
  assert.equal(choices.length, NEIGHBOURHOODS.length * 4);
  for (const hood of NEIGHBOURHOODS) {
    assert.equal(choices.filter((c) => c.d === hood.d && c.kind === hood.kind && c.r === hood.r).length, 4);
  }
});

test("each count is the paper's table's, for every choice", () => {
  const table = SECTIONS.find((s) => s.id === 'counting').blocks.find((b) => b.type === 'table');
  const column = { totalistic: 2, outerTotalistic: 3, isotropic: 4, general: 5 };
  for (const choice of allChoices()) {
    const row = table.rows[NEIGHBOURHOODS.findIndex((h) => h.d === choice.d && h.kind === choice.kind && h.r === choice.r)];
    const { n, e } = calculate(choice);
    assert.equal(String(n), row[1], `${JSON.stringify(choice)}: neighbours`);
    const cell = row[column[choice.cls]];
    if (choice.cls === 'general') assert.equal(cell, `2^{2^{${n + 1}}}`);
    else assert.equal(cell, countCell(e), JSON.stringify(choice));
    assert.equal(e, ruleCounts(choice)[choice.cls]);
  }
});

test('each count agrees with its formula, computed here from the neighbours', () => {
  for (const choice of allChoices()) {
    const n = offsets(choice).length;
    const { e, m } = calculate(choice);
    const expected = {
      general: 2n ** BigInt(n + 1),
      outerTotalistic: BigInt(2 * n + 2),
      totalistic: BigInt(n + 2),
      isotropic: 2n * (m ?? 0n),
    }[choice.cls];
    assert.equal(e, expected, JSON.stringify(choice));
    if (choice.cls === 'isotropic') assert.ok(m > 0n && m <= 2n ** BigInt(n));
    else assert.equal(m, null);
  }
});

test('a count is written out in full while short, and by its size after', () => {
  for (const choice of allChoices()) {
    const { e, digits, exact, lines } = calculate(choice);
    if (e < 5000n) assert.equal(digits, BigInt(String(2n ** e).length), 'its digits, counted');
    if (digits <= BigInt(MAX_EXACT_DIGITS)) {
      assert.equal(exact, 2n ** e);
      assert.equal(lines.at(-1).replaceAll(',', ''), `= ${2n ** e}`);
    } else {
      assert.equal(exact, null);
      assert.match(lines.at(-1), /digits/);
    }
  }
});

test('it opens on the lab’s own rules: 26 neighbours, 2^54 outer-totalistic rules', () => {
  const { n, lines } = calculate(DEFAULT_CHOICE);
  assert.equal(n, 26);
  assert.deepEqual(lines, [
    'Neighbours: *n* = 26',
    'Outer-totalistic rules: 2^{2*n*+2} = 2^{54}',
    '= 18,014,398,509,481,984',
  ]);
});

test('the general rules in space give their size, not their digits', () => {
  assert.deepEqual(calculate({ d: 3, kind: 'moore', r: 1, cls: 'general' }).lines.slice(1), [
    'General rules: 2^{2^{*n*+1}} = 2^{2^{27}} = 2^{134,217,728}',
    '≈ 1.20 × 10^{40,403,562}, a number with 40,403,563 digits',
  ]);
  assert.match(calculate({ d: 3, kind: 'moore', r: 2, cls: 'general' }).lines.at(-1),
    /^A number with about \d\.\d\d × 10\^\{37\} digits, too many to print$/);
});

test('every line it shows parses as the paper’s markup', () => {
  for (const choice of allChoices()) {
    for (const line of calculate(choice).lines) assert.doesNotThrow(() => parseInline(line), line);
  }
});

test('it refuses a choice it does not offer', () => {
  assert.throws(() => calculate({ d: 4, kind: 'moore', r: 1, cls: 'general' }));
  assert.throws(() => calculate({ d: 3, kind: 'hex', r: 1, cls: 'general' }));
  assert.throws(() => exponentOf({ d: 3, kind: 'moore', r: 1, cls: 'n' }));
});
