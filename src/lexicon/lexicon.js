// SPDX-License-Identifier: Apache-2.0
//
// The Lexicon's pages in the Atlas (#107, #108): the list of entries, each a card, and an entry's
// own page, with its facts, its 3D view (view.js) and Open in Explore. atlas.js shows them and
// moves between them; these only build them, with the DOM, setting only textContent.

import { ENTRIES, KINDS } from './entries.js';
import { ShipRun, formShip, shipFacts, MODES, DEFAULT_MODE } from './ships.js';
import { EntryView } from './view.js';
import { rulesText } from '../contests/format.js';

export const LEXICON_TITLE = 'The Lexicon';
export const LEXICON_SUMMARY = 'The creations found in the lab’s rules: who found each one and when, each ready to open in the simulator.';

const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-11-19 as "19 November 2026", the same in every browser. */
export function dateText(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Discovered by …, date", as a card and an entry say it. */
export const creditText = (entry) => `Discovered by ${entry.discoveredBy}, ${dateText(entry.discovered)}`;

/**
 * The Lexicon's list page.
 * @param {(id: string) => void} open - opens an entry's page
 * @returns {HTMLElement[]}
 */
export function listPage(open) {
  const out = [make('h3', 'atlas-title', LEXICON_TITLE)];
  out.push(make('p', 'atlas-abstract', 'The Lexicon records what has been found living in the lab’s rules, and who found it first. It opens with nine ships, found by the lab in a random search while it built Classic Methuselah’s rule that lets ships leave. Open one to watch it fly, in its own view, and to start it in Game of Life 3D (unbounded).'));
  const list = make('ul', 'lexicon-list');
  for (const entry of ENTRIES) {
    const li = make('li');
    const card = make('button', 'lexicon-card');
    card.type = 'button';
    card.dataset.entry = entry.id;
    const top = make('span', 'lexicon-card-top');
    top.append(make('span', 'lexicon-card-name', entry.name), make('span', 'lexicon-kind', KINDS[entry.kind]));
    card.append(top,
      make('span', 'lexicon-card-line', entry.description),
      make('span', 'lexicon-card-rules', rulesText(entry.rules)),
      make('span', 'lexicon-credit', creditText(entry)));
    card.addEventListener('click', () => open(entry.id));
    li.append(card);
    list.append(li);
  }
  out.push(list);
  return out;
}

/** The entry's facts, as a description list: rules, kind, and for a ship its motion. */
function facts(entry, form) {
  const dl = make('dl', 'lexicon-facts');
  const add = (term, value) => dl.append(make('dt', '', term), make('dd', '', value));
  add('Rules', rulesText(entry.rules));
  add('Kind', KINDS[entry.kind]);
  add('Seed', `${entry.cells.length / 3} cells`);
  if (form) {
    const f = shipFacts(form);
    add('A ship from', `generation ${form.from}`);
    add('Period', String(form.period));
    add('Moves', `${f.moves} each period`);
    add('Speed', f.speed);
    add('As a ship', `${f.cells} cells`);
    if (f.wobble.length) add('Wobbles in', f.wobble.join(' and '));
  }
  add('Discovered by', entry.discoveredBy);
  add('Found', dateText(entry.discovered));
  return dl;
}

/**
 * An entry's page: its name, kind and credit, its 3D view with its modes and play controls, its
 * facts, and Open in Explore.
 * @param {import('./entries.js').Entry} entry
 * @param {{ openInExplore: (id: string) => void, reducedMotion?: boolean, citedIn?: HTMLElement[] }} hooks -
 *   citedIn: links to the paper's sections that cite the entry (#188), which the Atlas makes
 * @returns {{ elements: HTMLElement[], dispose: () => void }}
 */
export function entryPage(entry, { openInExplore, reducedMotion = false, citedIn = [] }) {
  const out = [make('h3', 'atlas-title', entry.name)];
  const credit = make('p', 'lexicon-credit lexicon-credit--entry', `${KINDS[entry.kind]} · ${creditText(entry)}`);
  out.push(credit, make('p', 'lexicon-line', entry.description));

  const form = entry.ship ? formShip(entry) : null;
  const run = form ? new ShipRun(entry, DEFAULT_MODE, form) : null;
  let view = null;

  if (run) {
    const box = make('div', 'lexicon-viewer');
    const stage = make('div', 'lexicon-stage');
    const readout = make('div', 'lexicon-readout');
    readout.setAttribute('aria-hidden', 'true');
    stage.append(readout);

    const modes = make('div', 'lexicon-modes');
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', 'Where it flies');
    const modeButtons = MODES.map(({ id, label }) => {
      const b = make('button', 'lexicon-mode', label);
      b.type = 'button';
      b.dataset.mode = id;
      if (id === 'slide' && !run.canSlide) {
        b.disabled = true;
        b.title = 'This ship doesn’t wobble sideways, so it never crosses a wall it flies along.';
      }
      b.addEventListener('click', () => view?.setMode(id));
      modes.append(b);
      return b;
    });

    const controls = make('div', 'lexicon-controls');
    const play = make('button', 'lexicon-button', 'Pause');
    play.type = 'button';
    play.dataset.action = 'play';
    const stepButton = make('button', 'lexicon-button', 'Step');
    stepButton.type = 'button';
    stepButton.dataset.action = 'step';
    const restart = make('button', 'lexicon-button', 'Restart');
    restart.type = 'button';
    restart.dataset.action = 'restart';
    controls.append(play, stepButton, restart);
    const status = make('p', 'lexicon-status');
    status.setAttribute('role', 'status');

    const update = () => {
      if (!view) return;
      play.textContent = view.playing ? 'Pause' : 'Play';
      play.setAttribute('aria-pressed', String(!view.playing));
      for (const b of modeButtons) b.setAttribute('aria-pressed', String(b.dataset.mode === run.mode));
      const cells = run.cells().length / 3;
      readout.textContent = `${rulesText(entry.rules)} · generation ${run.generation} · ${cells} cells${run.event ? '' : ` · phase ${run.phase}/${run.form.period}`}`;
      // The same sentence while it flies, so a screen reader hears only what changes
      const text = run.status();
      if (status.textContent !== text) status.textContent = text;
      status.dataset.state = run.event?.kind ?? 'flying';
    };
    play.addEventListener('click', () => view?.setPlaying(!view.playing));
    stepButton.addEventListener('click', () => view?.stepOnce());
    restart.addEventListener('click', () => view?.restart());

    box.append(stage, modes, controls, status);
    out.push(box);
    try {
      view = new EntryView(stage, run, { onChange: update, playing: !reducedMotion });
      update();
    } catch (err) {
      console.warn('The Lexicon’s 3D view needs WebGL.', err);
      stage.replaceChildren(make('p', 'lexicon-no-view', 'This view needs WebGL, which this browser doesn’t offer. The entry’s facts are below, and Open in Explore still works.'));
      for (const b of [...modeButtons, play, stepButton, restart]) b.disabled = true;
    }
  }

  out.push(facts(entry, form));
  if (citedIn.length) {
    const cited = make('p', 'lexicon-cited', 'Cited in the paper: ');
    citedIn.forEach((link, i) => cited.append(...(i ? [', ', link] : [link])));
    out.push(cited);
  }
  const open = make('button', 'lexicon-open', 'Open in Explore');
  open.type = 'button';
  open.dataset.action = 'open-in-explore';
  open.title = `Starts ${entry.name} in Game of Life 3D (unbounded), under its rules, and closes the Atlas.`;
  open.addEventListener('click', () => openInExplore(entry.id));
  out.push(open);
  return { elements: out, dispose: () => view?.dispose() };
}
