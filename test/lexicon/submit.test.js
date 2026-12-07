// SPDX-License-Identifier: Apache-2.0
//
// Submitting to the Lexicon (#109): the matcher recognises an entry up to translation, the cube's
// 48 symmetries and the phase of a ship's cycle, under the same rules only; and the link opens the
// Lexicon discovery form with its rules and seed, whose field ids are the form's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SYMMETRIES, canonical, findInLexicon } from '../../src/lexicon/match.js';
import { submissionLink, FORM, FIELDS, MAX_LINK, BLANK_FORM } from '../../src/lexicon/submit.js';
import { ENTRIES, entryById, creditText, dateText } from '../../src/lexicon/entries.js';
import { formShip } from '../../src/lexicon/ships.js';
import { parseSeedFile } from '../../src/explore/seed.js';
import { submitFile } from '../../src/lexicon/lexicon.js';

const triples = (flat) => Array.from({ length: flat.length / 3 }, (_, i) => [flat[3 * i], flat[3 * i + 1], flat[3 * i + 2]]);
const transform = (flat, { perm, sign }, shift = [0, 0, 0]) =>
  Int32Array.from(triples(flat).flatMap((c) => [0, 1, 2].map((a) => sign[a] * c[perm[a]] + shift[a])));

test('the cube has 48 symmetries, all different', () => {
  assert.equal(SYMMETRIES.length, 48);
  const probe = Int32Array.from([0, 0, 0, 1, 0, 0, 1, 2, 0, 1, 2, 3]); // no symmetry of its own
  assert.equal(new Set(SYMMETRIES.map((s) => transform(probe, s).join())).size, 48);
});

test('the canonical form ignores position, turning, mirroring and order, and nothing else', () => {
  const ship = entryById('ship-p12').cells;
  const form = canonical(ship);
  for (const s of SYMMETRIES) assert.equal(canonical(transform(ship, s, [7, -40, 3])), form);
  const reversed = Int32Array.from(triples(ship).reverse().flat());
  assert.equal(canonical(reversed), form);
  const moved = Int32Array.from(ship);
  moved[0] += 5; // one cell elsewhere
  assert.notEqual(canonical(moved), form);
});

for (const entry of ENTRIES) {
  test(`${entry.name}: found from its seed or any phase, turned, mirrored and moved`, () => {
    assert.equal(findInLexicon(entry), entry);
    const s = SYMMETRIES[(entry.id.length * 7) % 48];
    assert.equal(findInLexicon({ rules: entry.rules, cells: transform(entry.cells, s, [100, -3, 12]) }), entry);
    if (entry.ship) {
      for (const phase of formShip(entry).phases) {
        assert.equal(findInLexicon({ rules: entry.rules, cells: transform(phase, SYMMETRIES[47], [-9, 9, 0]) }), entry);
      }
    }
    // Under other rules it is another creation
    const other = { birth: entry.rules.birth.map((b) => b + 1), survival: entry.rules.survival };
    assert.equal(findInLexicon({ rules: other, cells: entry.cells }), null);
  });
}

test('rules match in any order, and nothing is no match', () => {
  const e = entryById('diagonal-p4');
  assert.equal(findInLexicon({ rules: { birth: [...e.rules.birth].reverse(), survival: [...e.rules.survival].reverse() }, cells: e.cells }), e);
  assert.equal(findInLexicon({ rules: e.rules, cells: new Int32Array(0) }), null);
  assert.equal(findInLexicon({ rules: e.rules, cells: Int32Array.from([0, 0, 0]) }), null);
});

/** The ids of the form's fields, read from the YAML without a parser. */
const formText = readFileSync(new URL(`../../.github/ISSUE_TEMPLATE/${FORM}`, import.meta.url), 'utf8');
const formIds = [...formText.matchAll(/^\s+id: (\S+)$/gm)].map((m) => m[1]);

test('the form: its fields, and the ones the link fills', () => {
  assert.deepEqual(formIds, ['credit', 'kind', 'rules', 'seed', 'saw', 'terms']);
  for (const id of Object.values(FIELDS)) assert.ok(formIds.includes(id), `the link's ${id} is a field of the form`);
  assert.match(formText, /^labels: \["lexicon"\]$/m);
  assert.match(formText, /Apache-2\.0/);
  assert.equal(BLANK_FORM, `https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/new?template=${FORM}`);
});

test('the link opens the form with a title, the rules and the seed as a simulation file', () => {
  const rules = { birth: [5, 6], survival: [1, 4, 9] };
  const cells = Int32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 1]);
  const { url, seedInLink, fileText } = submissionLink({ rules, cells });
  assert.ok(seedInLink);
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, 'https://github.com/Morpheus-Tech-LLC/morpheus-tech-lab/issues/new');
  assert.equal(u.searchParams.get('template'), FORM);
  assert.equal(u.searchParams.get('title'), '[Lexicon] B5-6/S1,4,9, 3 cells');
  assert.equal(u.searchParams.get(FIELDS.rules), 'B5-6/S1,4,9');
  assert.equal(u.searchParams.get(FIELDS.seed), fileText);
  const back = parseSeedFile(fileText);
  assert.deepEqual(back.rules, rules);
  assert.deepEqual([...back.cells], [...cells]);
});

test('a seed too long for a link is left out, and its file is there to paste', () => {
  const cells = Int32Array.from({ length: 3 * 600 }, (_, i) => (i % 3 === 0 ? Math.floor(i / 3) : 0));
  const { url, seedInLink, fileText } = submissionLink({ rules: { birth: [4], survival: [6] }, cells });
  assert.equal(seedInLink, false);
  assert.ok(url.length <= MAX_LINK);
  assert.equal(new URL(url).searchParams.get(FIELDS.seed), null);
  assert.equal(parseSeedFile(fileText).cells.length, cells.length);
});

test('a simulation file in the Atlas: known, new, too long, or not one', () => {
  const ship = entryById('ship-p3');
  const known = submitFile(submissionLink(ship).fileText);
  assert.equal(known.url, null);
  assert.equal(known.entry, ship);
  assert.equal(known.message, `Already in the Lexicon: ${ship.name}, discovered by Morpheus Tech Lab, 19 November 2026. Nothing was sent.`);
  const fresh = submitFile(submissionLink({ rules: { birth: [4], survival: [6] }, cells: Int32Array.from([0, 0, 0, 1, 1, 1]) }).fileText);
  assert.match(fresh.url, /^https:\/\/github\.com\//);
  assert.match(fresh.message, /with its rules and seed/);
  const seedOnly = submitFile(JSON.stringify({ format: JSON.parse(submissionLink(ship).fileText).format, version: 1, cells: [[0, 0, 0]] }));
  assert.equal(seedOnly.url, null);
  assert.match(seedOnly.message, /without rules/);
  assert.equal(submitFile('not json').url, null);
});

test('credit reads the same everywhere', () => {
  assert.equal(dateText('2026-11-19'), '19 November 2026');
  assert.equal(dateText('2027-01-02'), '2 January 2027');
  assert.equal(creditText(entryById('ship-p1')), 'Discovered by Morpheus Tech Lab, 19 November 2026');
});
