// SPDX-License-Identifier: Apache-2.0
//
// The Lexicon's pages in the Atlas (#107, #108): the list of entries, each a card, and an entry's
// own page, with its facts, its 3D view (view.js) and Open in Explore. atlas.js shows them and
// moves between them; these only build them, with the DOM, setting only textContent.

import { ENTRIES, KINDS, dateText, creditText } from './entries.js';
import { ShipRun, formShip, shipFacts, MODES, DEFAULT_MODE } from './ships.js';
import { EntryView } from './view.js';
import { rulesText } from '../contests/format.js';
import { parseSeedFile } from '../explore/seed.js';
import { findInLexicon } from './match.js';
import { submissionLink, BLANK_FORM } from './submit.js';
import { REPO } from '../atlas/paper.js';

export const LEXICON_TITLE = 'The Lexicon';
export const LEXICON_SUMMARY = 'The creations found in the lab’s rules: who found each one and when, each ready to open in the simulator.';

const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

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
  out.push(list, submitPart());
  return out;
}

/** What a simulation file submits as, in a sentence, and the link to open, if any. */
export function submitFile(text) {
  let file;
  try {
    file = parseSeedFile(text);
  } catch (err) {
    return { message: err.message, url: null };
  }
  if (!file.rules) return { message: 'That’s a seed file, without rules. A discovery needs its rules: in Game of Life 3D (unbounded), use Save simulation, which keeps them.', url: null };
  if (!file.cells.length) return { message: 'That file has no live cells.', url: null };
  const known = findInLexicon(file);
  if (known) return { message: `Already in the Lexicon: ${known.name}, ${creditText(known).replace(/^D/, 'd')}. Nothing was sent.`, url: null, entry: known };
  const { url, seedInLink } = submissionLink(file);
  return {
    url,
    message: seedInLink
      ? 'The Lexicon’s discovery form opened on GitHub, in a new tab, with its rules and seed. Add the name to credit and what it does, then submit it there.'
      : 'The Lexicon’s discovery form opened on GitHub, in a new tab. This seed is too long for the link: paste the file’s text into the form’s Seed.',
  };
}

/** Submit a discovery (#109): a simulation file, checked against the Lexicon, then the form. */
function submitPart() {
  const part = make('div', 'lexicon-submit');
  part.append(make('h4', 'atlas-subhead', 'Submit a discovery'));
  const text = make('p', '', 'Found something new? Choose its simulation file, saved with Save simulation in Game of Life 3D (unbounded). The lab checks the Lexicon first, then opens its discovery form on GitHub, filled in. The first issue opened with a creation is credited with finding it. You can also ');
  const blank = make('a', '', 'open the form empty');
  blank.href = BLANK_FORM;
  blank.target = '_blank';
  blank.rel = 'noopener';
  text.append(blank, '.');
  const input = make('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  const choose = make('button', 'lexicon-button', 'Submit a simulation file…');
  choose.type = 'button';
  choose.dataset.action = 'submit-file';
  const status = make('p', 'lexicon-submit-status');
  status.setAttribute('role', 'status');
  choose.addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    const [file] = input.files;
    input.value = '';
    if (!file) return;
    const result = submitFile(await file.text());
    status.textContent = result.message;
    if (!result.url) return;
    // Opened after reading the file, so a browser may block the tab: then a link opens it
    const tab = window.open(result.url, '_blank');
    if (tab) {
      tab.opener = null;
      return;
    }
    const link = make('a', '', 'Open the Lexicon’s discovery form');
    link.href = result.url;
    link.target = '_blank';
    link.rel = 'noopener';
    status.replaceChildren(link, ' on GitHub, filled in: your browser blocked the new tab.');
  });
  part.append(text, choose, input, status);
  return part;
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
  if (entry.issue) {
    const dd = make('dd');
    const link = make('a', '', `Issue #${entry.issue}`);
    link.href = `${REPO}/issues/${entry.issue}`;
    link.target = '_blank';
    link.rel = 'noopener';
    dd.append(link);
    dl.append(make('dt', '', 'Submitted in'), dd);
  }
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
