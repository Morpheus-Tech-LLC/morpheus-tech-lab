// SPDX-License-Identifier: Apache-2.0
//
// The Lexicon's entries (src/lexicon/entries.js, #108): each is well formed, credited and dated,
// and each ship becomes the ship it says, on the lab's own engine (moved here from Explore's
// presets' tests, as the ships' data moved here).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENTRIES, KINDS, THE_LAB, entryById } from '../../src/lexicon/entries.js';
import { World } from '../../src/unbounded/world.js';
import { step } from '../../src/unbounded/step.js';
import { validateRules } from '../../src/unbounded/rules.js';

/** Cells as sorted "x,y,z" keys, to compare sets of cells whatever their order. */
function keys(flat) {
  const out = [];
  for (let i = 0; i < flat.length; i += 3) out.push(`${flat[i]},${flat[i + 1]},${flat[i + 2]}`);
  return out.sort();
}

test('every entry is well formed: an id, a name, a kind, rules, cells, a line, a finder and a date', () => {
  assert.equal(new Set(ENTRIES.map((e) => e.id)).size, ENTRIES.length, 'ids are distinct');
  assert.equal(new Set(ENTRIES.map((e) => e.name)).size, ENTRIES.length, 'names are distinct');
  for (const e of ENTRIES) {
    assert.match(e.id, /^[a-z0-9-]+$/, e.id);
    assert.ok(e.name && e.description && e.discoveredBy, e.id);
    assert.ok(e.kind in KINDS, `${e.id}: ${e.kind}`);
    assert.deepEqual(validateRules(e.rules), e.rules, `${e.id}: its rules are valid and in normal form`);
    assert.ok(e.cells instanceof Int32Array && e.cells.length > 0 && e.cells.length % 3 === 0);
    for (const c of e.cells) assert.ok(c >= -5 && c <= 4, `${e.id}: ${c} is outside the seed box`);
    assert.equal(new Set(keys(e.cells)).size, e.cells.length / 3, `${e.id}: no cell twice`);
    assert.match(e.discovered, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!Number.isNaN(Date.parse(e.discovered)));
    assert.equal(e.kind === 'ship', Boolean(e.ship), `${e.id}: a ship, and only a ship, has its motion`);
    assert.equal(entryById(e.id), e);
    if ('issue' in e) assert.ok(Number.isInteger(e.issue) && e.issue > 0, `${e.id}: its submission's issue number`);
  }
  assert.equal(entryById('no-such-entry'), undefined);
});

test('it opens with the nine ships, credited to the lab, found on 2026-11-19', () => {
  const ships = ENTRIES.filter((e) => e.kind === 'ship');
  assert.equal(ships.length, 9);
  assert.ok(ships.every((e) => e.discoveredBy === THE_LAB && e.discovered === '2026-11-19'));
  // Straight ships by period, then the diagonal ones by period
  const order = ships.map((e) => [e.ship.shift.filter(Boolean).length > 1 ? 1 : 0, e.ship.period]);
  assert.deepEqual(order, [...order].sort((a, b) => a[0] - b[0] || a[1] - b[1]));
});

/** The cells of a seed under its rules, every generation from 0 to `last`, as sorted keys. */
function generations(entry, last) {
  const world = new World({ rules: entry.rules, chunkSize: 8, slabBytes: 1 << 20 });
  world.setCells(Array.from({ length: entry.cells.length / 3 }, (_, i) => [...entry.cells.subarray(3 * i, 3 * i + 3)]));
  const out = [keys(world.cells())];
  while (world.generation < last) {
    assert.equal(step(world), null);
    out.push(keys(world.cells()));
  }
  return out;
}

const moved = (cellKeys, [dx, dy, dz]) => cellKeys.map((k) => {
  const [x, y, z] = k.split(',').map(Number);
  return `${x + dx},${y + dy},${z + dz}`;
}).sort();

/** The least s ≤ 32 at which generation g's cells come back moved by some d ≠ 0, and d; or null. */
function shipAt(all, g) {
  const first = all[g];
  const lowest = (cellKeys) => [0, 1, 2].map((a) => Math.min(...cellKeys.map((k) => Number(k.split(',')[a]))));
  for (let s = 1; s <= 32; s++) {
    const later = all[g + s];
    if (later.length !== first.length) continue;
    const d = lowest(later).map((c, a) => c - lowest(first)[a]);
    if (d.some(Boolean) && moved(first, d).join() === later.join()) return { period: s, shift: d };
  }
  return null;
}

for (const entry of ENTRIES.filter((e) => e.kind === 'ship')) {
  test(`${entry.name}: a ship from generation ${entry.ship.from}, with its period and shift`, () => {
    const { from, period, shift } = entry.ship;
    const all = generations(entry, from + 32);
    assert.deepEqual(shipAt(all, from), { period, shift });
    if (from > 0) assert.equal(shipAt(all, from - 1), null, `already a ship at generation ${from - 1}`);
    // Its seed sits in a 3×3×3 box centred in the seed box, and its description says when it forms
    for (const c of entry.cells) assert.ok(c >= -1 && c <= 1);
    assert.match(entry.description, new RegExp(`by generation ${from}\\b`));
    // Its speed in the name is the shift's largest step over the period, in c
    assert.match(entry.name, /^(Diagonal ship|Ship): period \d+, \d*c(\/\d+)?$/);
    const most = Math.max(...shift.map(Math.abs));
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    const [n, q] = [most / gcd(most, period), period / gcd(most, period)];
    assert.ok(entry.name.endsWith(`${n === 1 ? '' : n}c${q === 1 ? '' : `/${q}`}`), entry.name);
    assert.equal(entry.name.startsWith('Diagonal'), shift.filter(Boolean).length > 1);
  });
}
