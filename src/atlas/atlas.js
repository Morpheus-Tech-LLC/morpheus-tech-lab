// SPDX-License-Identifier: Apache-2.0
//
// The Atlas (#185, #186): the lab's working paper on Game of Life 3D, opened by the Atlas button
// between Guide and the Contests banner. It opens on its contents; each section is a page of its
// own, with Back and Next between them, and the last page lists every source the paper cites. The
// Lexicon (#108, src/lexicon/) follows part II: its list, and a page for each entry, whose 3D view
// this frees when it leaves the page. Like the guide, it covers the lab, which waits behind it paused;
// the Atlas button stays above it, pressed, and closes it, as do Close and Esc. The words are
// paper.js's, built with the DOM from markup.js's tree: it sets only textContent.

import {
  SECTIONS, PARTS, READABLE, SOURCES, TITLE, SUBTITLE, REVISION, ABSTRACT, HOW_TO_CITE, SITE, REPO,
  sourcesInOrder, citation, sectionsCiting,
} from './paper.js';
import { parseInline } from './markup.js';
import { DIMENSIONS, KINDS, RANGES, CLASSES, DEFAULT_CHOICE, calculate } from './calculator.js';
import { listPage, entryPage, LEXICON_TITLE, LEXICON_SUMMARY } from '../lexicon/lexicon.js';
import { ENTRIES, entryById } from '../lexicon/entries.js';

const CONTENTS = 'contents';
const SOURCES_PAGE = 'sources';
/** The Lexicon's list (#108); an entry's page is `lexicon/<its id>` */
const LEXICON = 'lexicon';
const ENTRY_PREFIX = `${LEXICON}/`;
/** Back and Next walk the pages in this order: the Lexicon after part II, as the contents list it */
const PAGES = [
  CONTENTS,
  ...READABLE.filter((s) => s.part <= 2).map((s) => s.id),
  LEXICON,
  ...READABLE.filter((s) => s.part > 2).map((s) => s.id),
  SOURCES_PAGE,
];
/** Sources comes after the last section, as its own numbered section */
const SOURCES_NUMBER = SECTIONS.length + 1;

let els = null;
let hooks = null;
let page = CONTENTS;
let open = false;
let labWasPlaying = false;
/** The open entry page's 3D view, freed when the Atlas leaves the page */
let entryView = null;

/** @returns {boolean} whether the Atlas is open; the lab skips drawing behind it */
export function isAtlasOpen() {
  return open;
}

/**
 * Wires the Atlas button and the Atlas.
 * @param {object} options
 * @param {() => boolean} options.pauseLab - pauses a playing simulation; true if it was playing
 * @param {() => void} options.resumeLab - plays it again
 * @param {() => void} [options.beforeOpen] - closes whatever else covers the lab (the guide)
 * @param {(id: string) => void} [options.openInExplore] - starts a Lexicon entry in Explore, under
 *   its rules; the Atlas has closed first
 */
export function initAtlas(options) {
  hooks = options;
  const $ = (id) => document.getElementById(id);
  els = {
    button: $('atlas-button'),
    atlas: $('atlas'),
    backdrop: $('atlas-backdrop'),
    count: $('atlas-count'),
    page: $('atlas-page'),
    back: $('atlas-back'),
    next: $('atlas-next'),
  };
  if (!els.button || !els.atlas) return;

  els.button.addEventListener('click', () => (open ? closeAtlas() : openAtlas()));
  $('atlas-close')?.addEventListener('click', () => closeAtlas());
  $('atlas-contents-button')?.addEventListener('click', () => go(CONTENTS));
  els.backdrop?.addEventListener('click', () => closeAtlas());
  els.back.addEventListener('click', () => go(els.back.dataset.to));
  els.next.addEventListener('click', () => go(els.next.dataset.to));
  // The other top-bar buttons stay clickable above the Atlas: Guide and Contests close it first.
  // In the capture phase, so it has closed before their own handlers run
  for (const id of ['info-button', 'contests-banner']) {
    $(id)?.addEventListener('click', () => open && closeAtlas(() => {}), true);
  }
  // In the capture phase, so Esc closes the Atlas before anything behind it hears the key
  document.addEventListener('keydown', onKey, true);
}

/**
 * Opens the Atlas, on its contents or the page given.
 * @param {string} [at] - a section's id, 'contents' or 'sources'
 */
export function openAtlas(at = CONTENTS) {
  if (!els) return;
  if (open) {
    go(at);
    return;
  }
  hooks.beforeOpen?.();
  open = true;
  labWasPlaying = hooks.pauseLab();
  document.body.classList.add('atlas-open');
  els.button.setAttribute('aria-expanded', 'true');
  els.button.setAttribute('aria-pressed', 'true');
  // Everything else on the page is out of reach while the Atlas is open, but the top bar
  for (const child of document.body.children) {
    if (child !== els.atlas && child !== els.backdrop && !child.contains(els.button) && child.tagName !== 'SCRIPT') {
      child.inert = true;
      child.dataset.atlasInert = '';
    }
  }
  els.backdrop.hidden = false;
  els.atlas.hidden = false;
  go(at);
}

/**
 * Closes the Atlas, and plays the lab again if it was playing.
 * @param {() => void} [then] - what to do once it has closed, in place of focusing its button
 */
export function closeAtlas(then) {
  if (!open) return;
  open = false;
  leaveEntry();
  els.atlas.hidden = true;
  els.backdrop.hidden = true;
  for (const child of document.querySelectorAll('[data-atlas-inert]')) {
    child.inert = false;
    delete child.dataset.atlasInert;
  }
  document.body.classList.remove('atlas-open');
  els.button.setAttribute('aria-expanded', 'false');
  els.button.setAttribute('aria-pressed', 'false');
  if (labWasPlaying) hooks.resumeLab();
  labWasPlaying = false;
  if (then) then();
  else els.button.focus();
}

function onKey(event) {
  if (!open || event.defaultPrevented) return;
  // A form control (the calculator's choices) keeps its own arrow keys
  const plain = !event.altKey && !event.metaKey && !event.ctrlKey && !event.shiftKey
    && !event.target.closest?.('select, input, textarea');
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closeAtlas();
  } else if (event.key === 'ArrowRight' && plain && !els.next.disabled) {
    event.preventDefault();
    els.next.click();
  } else if (event.key === 'ArrowLeft' && plain && !els.back.disabled) {
    event.preventDefault();
    els.back.click();
  }
}

function leaveEntry() {
  entryView?.dispose();
  entryView = null;
}

/**
 * Back and Next from a page: the pages in PAGES order, and among the Lexicon's entries, the entry
 * before or after, from the Lexicon's list and back to the page after it.
 * @returns {[string | null, string | null]}
 */
function neighbours(at) {
  if (at.startsWith(ENTRY_PREFIX)) {
    const i = ENTRIES.findIndex((e) => e.id === at.slice(ENTRY_PREFIX.length));
    const after = PAGES[PAGES.indexOf(LEXICON) + 1] ?? null;
    return [i > 0 ? ENTRY_PREFIX + ENTRIES[i - 1].id : LEXICON, i < ENTRIES.length - 1 ? ENTRY_PREFIX + ENTRIES[i + 1].id : after];
  }
  const i = PAGES.indexOf(at);
  return [PAGES[i - 1] ?? null, PAGES[i + 1] ?? null];
}

/** @param {string} to - a page of PAGES, or an entry's `lexicon/<id>` */
function go(to) {
  const entry = to?.startsWith(ENTRY_PREFIX) ? entryById(to.slice(ENTRY_PREFIX.length)) : null;
  if (!entry && !PAGES.includes(to)) to = CONTENTS;
  leaveEntry();
  page = to;
  const section = SECTIONS.find((s) => s.id === page);
  const [before, after] = neighbours(page);
  els.count.textContent = page === CONTENTS ? 'Contents'
    : page === LEXICON ? 'Lexicon'
      : entry ? `Lexicon · ${ENTRIES.indexOf(entry) + 1} / ${ENTRIES.length}`
        : `${section ? section.number : SOURCES_NUMBER} / ${SOURCES_NUMBER}`;
  els.back.disabled = !before;
  els.next.disabled = !after;
  els.back.dataset.to = before ?? '';
  els.next.dataset.to = after ?? '';
  els.back.textContent = before === CONTENTS ? 'Contents' : before === LEXICON && entry ? 'Lexicon' : 'Back';
  els.next.textContent = page === CONTENTS ? 'Start reading' : 'Next';
  els.atlas.dataset.page = entry ? LEXICON : page;
  let children;
  if (page === CONTENTS) children = contentsPage();
  else if (page === SOURCES_PAGE) children = sourcesPage();
  else if (page === LEXICON) children = listPage((id) => go(ENTRY_PREFIX + id));
  else if (entry) {
    const built = entryPage(entry, {
      citedIn: sectionsCiting(entry.id).map((s) => pageLink(s.id, `${s.number}. ${s.title}`)),
      openInExplore: (id) => closeAtlas(() => hooks.openInExplore?.(id)),
      reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    });
    entryView = built;
    children = built.elements;
  } else children = sectionPage(section);
  els.page.replaceChildren(...children);
  els.page.scrollTop = 0;
  // Keep focus inside: on Next, or Back on the last page
  const target = els.next.disabled ? els.back : els.next;
  if (!els.atlas.contains(document.activeElement) || document.activeElement.disabled) target.focus();
}

// ---- Building the pages ----

const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

function externalLink(href, text, title) {
  const a = make('a', '', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  if (title) a.title = title;
  return a;
}

function pageLink(to, text, label) {
  const button = make('button', 'atlas-xref', text);
  button.type = 'button';
  if (label) button.setAttribute('aria-label', label);
  button.addEventListener('click', () => go(to));
  return button;
}

function sectionName(id) {
  const section = SECTIONS.find((s) => s.id === id);
  return section ? `section ${section.number}` : id;
}

/** The DOM for a line of the paper's markup. */
function inline(text) {
  const build = (nodes) => nodes.map((node) => {
    if (typeof node === 'string') return document.createTextNode(node);
    if (node.type === 'sup' || node.type === 'sub' || node.type === 'em') {
      const el = make(node.type);
      el.append(...build(node.children));
      return el;
    }
    if (node.type === 'cite') {
      const span = make('span', 'atlas-cite');
      span.append('(');
      node.keys.forEach((key, i) => {
        if (i) span.append('; ');
        const source = SOURCES[key];
        span.append(source.url ? externalLink(source.url, source.short, citation(source)) : source.short);
      });
      span.append(')');
      return span;
    }
    if (node.type === 'lexicon') {
      const entry = entryById(node.id);
      return pageLink(ENTRY_PREFIX + node.id, node.text ?? entry.name, `${node.text ?? entry.name}, in the Lexicon`);
    }
    return pageLink(node.id, node.text ?? sectionName(node.id));
  });
  return build(parseInline(text));
}

function paragraph(text, className = '') {
  const p = make('p', className);
  p.append(...inline(text));
  return p;
}

function block(b) {
  switch (b.type) {
    case 'p': return paragraph(b.text);
    case 'math': return paragraph(b.text, 'atlas-math');
    case 'h': return make('h4', 'atlas-subhead', b.text);
    case 'note': {
      const p = paragraph(b.text, 'atlas-note');
      p.prepend(make('strong', '', 'Note. '));
      return p;
    }
    case 'proof': {
      const div = make('div', 'atlas-proof');
      b.text.forEach((text, i) => {
        const p = paragraph(text);
        if (i === 0) p.prepend(make('em', 'atlas-proof-label', 'Proof. '));
        if (i === b.text.length - 1) p.append(make('span', 'atlas-qed', ' ∎'));
        div.append(p);
      });
      return div;
    }
    case 'table': {
      const wrap = make('div', 'atlas-table-wrap');
      wrap.tabIndex = 0; // a wide table scrolls on its own, by keyboard too
      const table = make('table', 'atlas-table');
      const caption = make('caption');
      caption.append(...inline(b.caption));
      const head = make('tr');
      head.append(...b.head.map((text) => {
        const th = make('th');
        th.scope = 'col';
        th.append(...inline(text));
        return th;
      }));
      const thead = make('thead');
      thead.append(head);
      const tbody = make('tbody');
      for (const row of b.rows) {
        const tr = make('tr');
        row.forEach((text, i) => {
          const cell = make(i === 0 ? 'th' : 'td');
          if (i === 0) cell.scope = 'row';
          cell.append(...inline(text));
          tr.append(cell);
        });
        tbody.append(tr);
      }
      table.append(caption, thead, tbody);
      wrap.append(table);
      return wrap;
    }
    case 'calculator': return calculator();
    default: throw new Error(`Unknown block type: ${b.type}`);
  }
}

/** The counting calculator (#187): four choices, and the count they give, kept between visits. */
let choice = { ...DEFAULT_CHOICE };
function calculator() {
  const form = make('form', 'atlas-calc');
  form.setAttribute('aria-label', 'Counting calculator');
  form.addEventListener('submit', (event) => event.preventDefault());
  const fields = make('div', 'atlas-calc-fields');
  const field = (name, label, options) => {
    const wrap = make('label', 'atlas-calc-field');
    const select = make('select');
    select.name = name;
    for (const { value, label: text } of options) {
      const option = make('option', '', text);
      option.value = String(value);
      option.selected = choice[name] === value;
      select.append(option);
    }
    select.addEventListener('change', () => {
      const picked = options.find((o) => String(o.value) === select.value);
      choice = { ...choice, [name]: picked.value };
      show();
    });
    wrap.append(make('span', 'atlas-calc-label', label), select);
    return wrap;
  };
  fields.append(
    field('d', 'Grid', DIMENSIONS),
    field('kind', 'Neighbourhood', KINDS),
    field('r', 'Range', RANGES),
    field('cls', 'Class', CLASSES),
  );
  const output = make('output', 'atlas-calc-result');
  output.setAttribute('aria-live', 'polite');
  const show = () => {
    output.replaceChildren(...calculate(choice).lines.map((line) => paragraph(line, 'atlas-calc-line')));
  };
  show();
  form.append(fields, output);
  return form;
}

function contentsPage() {
  const out = [];
  const title = make('h3', 'atlas-title', TITLE);
  const sub = make('p', 'atlas-subtitle', SUBTITLE);
  const rev = make('p', 'atlas-revision', `Revision ${REVISION.number} · ${REVISION.date}`);
  out.push(title, sub, rev, ...ABSTRACT.map((text) => paragraph(text, 'atlas-abstract')));

  const numerals = ['I', 'II', 'III', 'IV', 'V'];
  Object.entries(PARTS).forEach(([part, name], i) => {
    out.push(make('h4', 'atlas-part', `Part ${numerals[i]} · ${name}`));
    const list = make('ol', 'atlas-toc');
    for (const section of SECTIONS.filter((s) => s.part === Number(part))) {
      const li = make('li', section.comingSoon ? 'atlas-toc-item atlas-toc-item--soon' : 'atlas-toc-item');
      li.dataset.section = section.id;
      if (section.comingSoon) {
        li.append(make('span', 'atlas-toc-name', `${section.number}. ${section.title}`), make('span', 'atlas-soon', section.comingSoon));
      } else {
        li.append(pageLink(section.id, `${section.number}. ${section.title}`));
      }
      li.append(make('span', 'atlas-toc-summary', section.summary));
      list.append(li);
    }
    // The Lexicon (#108), after the section that cites it
    if (Number(part) === 2) {
      const lexicon = make('li', 'atlas-toc-item atlas-toc-item--lexicon');
      lexicon.dataset.section = LEXICON;
      lexicon.append(pageLink(LEXICON, LEXICON_TITLE), make('span', 'atlas-toc-summary', LEXICON_SUMMARY));
      list.append(lexicon);
    }
    // The sources close the last part
    if (i === Object.keys(PARTS).length - 1) {
      const sources = make('li', 'atlas-toc-item');
      sources.dataset.section = SOURCES_PAGE;
      sources.append(pageLink(SOURCES_PAGE, `${SOURCES_NUMBER}. Sources`), make('span', 'atlas-toc-summary', 'Every work the paper cites.'));
      list.append(sources);
    }
    out.push(list);
  });

  out.push(make('h4', 'atlas-part', 'How to cite this paper'));
  const cite = make('p', 'atlas-cite-as');
  cite.append(HOW_TO_CITE.replace(SITE, ''), externalLink(SITE, SITE.replace(/^https:\/\//, '')));
  out.push(cite);
  const invite = make('p', 'atlas-abstract');
  invite.append('To question this paper or improve it, start a Discussion or open a pull request on ',
    externalLink(REPO, 'GitHub'), '.');
  out.push(invite);
  return out;
}

function sectionPage(section) {
  return [make('h3', 'atlas-title', `${section.number}. ${section.title}`), ...section.blocks.map(block)];
}

function sourcesPage() {
  const out = [make('h3', 'atlas-title', `${SOURCES_NUMBER}. Sources`)];
  out.push(make('p', 'atlas-abstract', 'Every claim in this paper that isn’t worked out in it comes from the work below. The counts are proved in the paper, and the lab’s tests check each one by computation.'));
  const list = make('ol', 'atlas-sources-list');
  for (const key of sourcesInOrder()) {
    const source = SOURCES[key];
    const li = make('li');
    li.append(`${source.authors}${source.year ? ` (${source.year})` : ''}. `, make('cite', '', source.title), `. ${source.venue}.`);
    if (source.url) li.append(' ', externalLink(source.url, source.url.replace(/^https:\/\//, '')));
    const where = SECTIONS.filter((s) => sourcesInOrder([s]).includes(key));
    const cited = make('span', 'atlas-source-where', ` Cited in section${where.length > 1 ? 's' : ''} `);
    where.forEach((s, i) => {
      if (i) cited.append(', ');
      cited.append(pageLink(s.id, String(s.number), `Section ${s.number}, ${s.title}`));
    });
    cited.append('.');
    li.append(cited);
    list.append(li);
  }
  out.push(list);
  return out;
}
