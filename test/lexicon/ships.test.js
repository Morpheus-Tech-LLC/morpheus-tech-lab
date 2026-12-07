// SPDX-License-Identifier: Apache-2.0
//
// A Lexicon ship in flight (src/lexicon/ships.js, #108): in Leave the arena the engine's departure
// rule deletes each ship at its wall, as Classic Methuselah does; in Slide along a wall a ship
// that wobbles ends at the edge, not leaving; in open space it flies on.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENTRIES } from '../../src/lexicon/entries.js';
import { ShipRun, formShip, arenaFor, shipFacts, MODES, DEFAULT_MODE, DEPARTURE_PERIOD } from '../../src/lexicon/ships.js';
import { contestById } from '../../src/unbounded/contests.js';

const SHIPS = ENTRIES.filter((e) => e.kind === 'ship');

/** Steps a run until it ends, or `limit` generations. */
function fly(run, limit = 400) {
  for (let i = 0; i < limit && !run.event; i++) run.step();
  return run.event;
}

test('the modes, opening on Leave the arena, with Classic Methuselah’s ship period', () => {
  assert.deepEqual(MODES.map((m) => m.id), ['leave', 'open', 'slide']);
  assert.equal(DEFAULT_MODE, 'leave');
  assert.equal(DEPARTURE_PERIOD, contestById('classic-methuselah-1').departures.period);
});

for (const entry of SHIPS) {
  test(`${entry.name}: formed, its phases are its cells moving by its shift`, () => {
    const form = formShip(entry);
    assert.equal(form.phases.length, entry.ship.period);
    const run = new ShipRun(entry, 'open', form);
    for (let k = 0; k < entry.ship.period; k++) run.step();
    // A period later the ship is its first phase, moved by its shift
    const back = [...run.cells()];
    const expected = [];
    for (let i = 0; i < form.phases[0].length; i += 3) expected.push(form.phases[0].slice(i, i + 3).map((c, a) => c + entry.ship.shift[a]));
    const key = (t) => t.join();
    const got = [];
    for (let i = 0; i < back.length; i += 3) got.push(back.slice(i, i + 3));
    assert.deepEqual(got.map(key).sort(), expected.map(key).sort());
  });

  test(`${entry.name}: Leave the arena deletes it at its wall, a ship of its period and shift`, () => {
    const run = new ShipRun(entry);
    assert.equal(run.mode, 'leave');
    const { arena } = run;
    const event = fly(run);
    assert.equal(event?.kind, 'left', run.status());
    assert.equal(event.period, entry.ship.period);
    assert.deepEqual(event.shift, entry.ship.shift);
    assert.ok(event.faces.length >= 1);
    for (const [axis, side] of event.faces) assert.equal(Math.sign(entry.ship.shift[axis]), side, 'out through a wall it flies toward');
    assert.equal(run.cells().length, 0, 'nothing is left in the arena');
    assert.equal(run.world.departed.length, 1);
    assert.match(run.status(), /^Left through the [+−][xyz] wall/);
    // It flew the runway first: at least 17 cells' worth of generations
    const most = Math.max(...entry.ship.shift.map(Math.abs));
    assert.ok(event.generation - run.startGeneration >= (17 / most) * entry.ship.period, `${event.generation}`);
    assert.ok(arena);
    // reset() flies it again from the start
    run.reset();
    assert.equal(run.event, null);
    assert.equal(fly(run).generation, event.generation);
  });

  test(`${entry.name}: Slide along a wall, if it wobbles, ends at the edge without leaving`, () => {
    const form = formShip(entry);
    if (!form.wobble.length) {
      assert.throws(() => arenaFor(form, 'slide'));
      assert.equal(new ShipRun(entry, 'leave', form).canSlide, false);
      return;
    }
    const run = new ShipRun(entry, 'slide', form);
    assert.ok(run.canSlide);
    const event = fly(run);
    assert.equal(event?.kind, 'edge', run.status());
    assert.equal(event.why, 'not outward');
    assert.deepEqual(event.shift, entry.ship.shift);
    assert.ok(event.faces.some(([axis]) => axis === run.wall));
    assert.match(run.status(), /^Ended at the edge, generation \d+: it is a ship/);
    assert.ok(run.cells().length > 0, 'the run ends with the ship still there');
  });

  test(`${entry.name}: in open space it flies on, and is brought home`, () => {
    const run = new ShipRun(entry, 'open');
    const home = run.homeAfter();
    assert.equal(home % entry.ship.period, 0, 'whole periods');
    for (let i = 0; i < 2 * home + 3; i++) assert.equal(run.step(), false);
    assert.equal(run.event, null);
    assert.ok(run.generation - entry.ship.from < home);
  });
}

test('the facts an entry lists', () => {
  const p1 = shipFacts(formShip(SHIPS.find((e) => e.id === 'ship-p1')));
  assert.deepEqual(p1, { speed: 'c', moves: '1 along +x', cells: '8', wobble: [] });
  const diagonal = shipFacts(formShip(SHIPS.find((e) => e.id === 'diagonal-p6')));
  assert.equal(diagonal.speed, 'c/6, diagonal');
  assert.equal(diagonal.moves, '1 along −x and 1 along −y');
});
