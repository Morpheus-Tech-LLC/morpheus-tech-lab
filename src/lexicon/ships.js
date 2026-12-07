// SPDX-License-Identifier: Apache-2.0
//
// A Lexicon ship in flight (#108): the run behind an entry's 3D view, in one of three modes, as the
// Ship Log had them.
//
//   Leave the arena     walls round the ship's path, 3 cells clear of it and 20 ahead; when the ship
//                       reaches the wall, the engine's departure rule (departures.js, #100) tests it
//                       and deletes it, exactly as Classic Methuselah does. The view opens on this.
//   Open space          no walls: the ship flies on, brought home every 60 cells or so.
//   Slide along a wall  a wall along the ship's flight, where its sideways wobble crosses it: it is
//                       still a ship, but it doesn't move out through that wall, so the run ends at
//                       the edge, as it would in the contest. Only a ship that wobbles has it.
//
// Every generation comes from the lab's own engine (World, stepWithDepartures), not a copy. No DOM.

import { World } from '../unbounded/world.js';
import { step } from '../unbounded/step.js';
import { stepWithDepartures, departingIslands, shipTest, outward } from '../unbounded/departures.js';
import { contestById } from '../unbounded/contests.js';

/** The longest ship period the departure rule recognises: Classic Methuselah's. */
export const DEPARTURE_PERIOD = contestById('classic-methuselah-1').departures.period;

/** The modes, in the order the view offers them. */
export const MODES = Object.freeze([
  { id: 'leave', label: 'Leave the arena' },
  { id: 'open', label: 'Open space' },
  { id: 'slide', label: 'Slide along a wall' },
]);
export const DEFAULT_MODE = 'leave';

/** Cells of clearance round the ship, and of flight ahead of it, in an arena. */
const CLEARANCE = 3;
const RUNWAY = 20;
/** In open space, about how far a ship flies before it is brought home. */
const HOME_AFTER = 60;

const AXES = ['x', 'y', 'z'];

/** A world for a ship: small chunks and slabs, since a ship is small. */
function worldFor(rules, cells, options = {}) {
  const world = new World({ rules, chunkSize: 8, slabBytes: 1 << 20, ...options });
  world.setCells(triples(cells));
  return world;
}

function triples(flat) {
  return Array.from({ length: flat.length / 3 }, (_, i) => [flat[3 * i], flat[3 * i + 1], flat[3 * i + 2]]);
}

/** Cells sorted by z, then y, then x, so two generations compare as arrays. */
function sorted(flat) {
  return Int32Array.from(triples(flat).sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]).flat());
}

/** The bounding box of flat cells. */
export function extentOf(flat) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < flat.length; i += 3) {
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], flat[i + a]);
      max[a] = Math.max(max[a], flat[i + a]);
    }
  }
  return { min, max };
}

/**
 * A ship entry once formed: its cells at each generation of one period, from the generation it is
 * first a ship, each phase's bounding box, and the axes it wobbles along (it doesn't move along
 * them, but its box does).
 * @param {import('./entries.js').Entry} entry - a ship
 */
export function formShip(entry) {
  const { from, period, shift } = entry.ship;
  const world = worldFor(entry.rules, entry.cells);
  while (world.generation < from) {
    if (step(world)) throw new Error(`${entry.id} stopped before it formed`);
  }
  const phases = [];
  for (let k = 0; k < period; k++) {
    phases.push(sorted(world.cells()));
    if (step(world)) throw new Error(`${entry.id} stopped while flying`);
  }
  const extents = phases.map(extentOf);
  const wobble = [0, 1, 2].filter((a) => shift[a] === 0
    && new Set(extents.map((e) => `${e.min[a]},${e.max[a]}`)).size > 1);
  return { from, period, shift, phases, extents, wobble };
}

/**
 * Where a mode starts the ship, and the arena round it.
 * @param {ReturnType<typeof formShip>} form
 * @param {'leave' | 'open' | 'slide'} mode
 * @returns {{arena: {min: number[], max: number[]} | null, phase: number, wall: number | null}} the
 *   arena (none in open space), the phase it starts at, and for Slide the axis of its side wall
 */
export function arenaFor(form, mode) {
  if (mode === 'open') return { arena: null, phase: 0, wall: null };
  let phase = 0;
  let wall = null;
  if (mode === 'slide') {
    if (!form.wobble.length) throw new Error('This ship has no wobble to slide along a wall with');
    // The wall on the low side of the wobble, at the phase that reaches lowest least, so the
    // other phases cross it
    wall = form.wobble[0];
    const highest = Math.max(...form.extents.map((e) => e.min[wall]));
    phase = form.extents.findIndex((e) => e.min[wall] === highest);
  }
  const e = form.extents[phase];
  const arena = {
    min: e.min.map((c, a) => c - CLEARANCE + Math.min(0, Math.sign(form.shift[a])) * RUNWAY),
    max: e.max.map((c, a) => c + CLEARANCE + Math.max(0, Math.sign(form.shift[a])) * RUNWAY),
  };
  if (wall !== null) arena.min[wall] = e.min[wall];
  return { arena, phase, wall };
}

/** The faces a departing island leaves through: those its shift points out of, that it touches. */
function facesOf(cells, shift, arena) {
  const faces = [];
  for (let a = 0; a < 3; a++) {
    const side = Math.sign(shift[a]);
    if (!side) continue;
    const edge = side > 0 ? arena.max[a] : arena.min[a];
    if (cells.some((c) => c[a] === edge)) faces.push([a, side]);
  }
  return faces;
}

/** A face as the view says it: "the +x wall". */
export function faceText([axis, side]) {
  return `the ${side > 0 ? '+' : '−'}${AXES[axis]} wall`;
}

/**
 * One run of a ship in one mode. step() advances it a generation; once it has ended (the ship
 * left, or the run ended at the edge) it stays ended until reset().
 */
export class ShipRun {
  /**
   * @param {import('./entries.js').Entry} entry - a ship
   * @param {'leave' | 'open' | 'slide'} [mode]
   * @param {ReturnType<typeof formShip>} [form] - formShip(entry), if already made
   */
  constructor(entry, mode = DEFAULT_MODE, form = formShip(entry)) {
    this.entry = entry;
    this.form = form;
    this.mode = mode;
    this.reset();
  }

  /** Whether the ship has a Slide along a wall mode: only one that wobbles sideways. */
  get canSlide() {
    return this.form.wobble.length > 0;
  }

  reset() {
    const { arena, phase, wall } = arenaFor(this.form, this.mode);
    this.arena = arena;
    this.wall = wall;
    this.startGeneration = this.form.from + phase;
    this.generation = this.startGeneration;
    this.world = worldFor(this.entry.rules, this.form.phases[phase],
      arena ? { arena, departures: { period: DEPARTURE_PERIOD } } : {});
    /** How the run ended: null while it flies */
    this.event = null;
  }

  /** @returns {Int32Array} the live cells, x, y, z triples */
  cells() {
    return this.world.cells();
  }

  /** @returns {boolean} whether this step ended the run */
  step() {
    if (this.event) return false;
    const departed = this.world.departed.length;
    const reason = (this.arena ? stepWithDepartures : step)(this.world);
    if (reason === 'arena-edge') {
      this.event = { kind: 'edge', generation: this.generation, ...this.whyEdge() };
      return true;
    }
    if (reason) {
      this.event = { kind: 'stopped', generation: this.generation, reason };
      return true;
    }
    this.generation++;
    if (this.world.departed.length > departed) {
      const d = this.world.departed[this.world.departed.length - 1];
      this.event = {
        // The world counts from the generation the run started at
        kind: 'left', generation: this.startGeneration + d.generation, period: d.period, shift: d.shift,
        faces: facesOf(d.cells, d.shift, this.arena),
      };
      return true;
    }
    if (!this.arena && this.generation - this.form.from >= this.homeAfter()) this.reset();
    return false;
  }

  /** Generations of open-space flight before the ship is brought home: whole periods. */
  homeAfter() {
    const most = Math.max(1, ...this.form.shift.map(Math.abs));
    return this.form.period * Math.ceil(HOME_AFTER / most);
  }

  /** Why the run ended at the edge: the island at the wall isn't a ship, or not an outward one. */
  whyEdge() {
    const [island] = departingIslands(this.world);
    if (!island) return { why: 'not a ship', faces: [] };
    const ship = shipTest(this.world, island.cells, DEPARTURE_PERIOD);
    if (!ship) return { why: 'not a ship', faces: island.faces };
    return { why: outward(ship.shift, island.faces) ? 'not a ship' : 'not outward', faces: island.faces, ...ship };
  }

  /** The phase of the ship's cycle it is in, 1 to its period. */
  get phase() {
    return ((this.generation - this.form.from) % this.form.period) + 1;
  }

  /** What the run is doing, in a sentence, for the view's status line; the same while it flies. */
  status() {
    const { event, form } = this;
    const shift = (d) => `(${d.join(', ')})`;
    if (event?.kind === 'left') {
      return `Left through ${event.faces.map(faceText).join(' and ')} at generation ${event.generation}: a ship of period ${event.period}, shift ${shift(event.shift)}. Deleted at the wall, as Classic Methuselah deletes it.`;
    }
    if (event?.kind === 'edge') {
      return event.why === 'not outward'
        ? `Ended at the edge, generation ${event.generation}: it is a ship (period ${event.period}, shift ${shift(event.shift)}), but it crosses ${event.faces.map(faceText).join(' and ')} without moving out through it, so it can’t leave.`
        : `Ended at the edge, generation ${event.generation}: what reached the wall isn’t a ship.`;
    }
    if (event) return `Stopped at generation ${event.generation} (${event.reason}).`;
    // While it flies the sentence stays the same, so a screen reader hears it once
    if (this.mode === 'slide') return `Flying along ${faceText([this.wall, -1])}, which its wobble crosses.`;
    if (this.arena) return 'Flying toward the wall, where the departure rule will test it.';
    return `Flying in open space: period ${form.period}, shift ${shift(form.shift)}.`;
  }
}

/** A ship's facts, as the entry lists them: period, shift, speed and cells. */
export function shipFacts(form) {
  const { period, shift, phases } = form;
  const most = Math.max(...shift.map(Math.abs));
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const [n, q] = [most / gcd(most, period), period / gcd(most, period)];
  const speed = `${n === 1 ? '' : n}c${q === 1 ? '' : `/${q}`}`;
  const moves = shift.map((v, a) => (v ? `${Math.abs(v)} along ${v > 0 ? '+' : '−'}${AXES[a]}` : null)).filter(Boolean);
  const counts = phases.map((p) => p.length / 3);
  const lo = Math.min(...counts), hi = Math.max(...counts);
  return {
    speed: shift.filter(Boolean).length > 1 ? `${speed}, diagonal` : speed,
    moves: moves.join(' and '),
    cells: lo === hi ? `${lo}` : `${lo} to ${hi}`,
    wobble: form.wobble.map((a) => AXES[a]),
  };
}
