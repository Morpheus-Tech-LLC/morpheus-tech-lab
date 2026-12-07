#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
//
// Collects the changelog fragments in changelog.d/ into CHANGELOG.md.
//
//   npm run changelog              move every fragment into ## [Unreleased], then delete them
//   npm run changelog -- --check   only check the fragments; change nothing
//
// A pull request doesn't edit CHANGELOG.md. It adds one file, changelog.d/<issue>.<group>.md
// (or <short-name>.<group>.md for a small fix with no issue), holding its changelog lines.
// Unique file names never conflict, so two pull requests' lines can't either. At release, this
// script files each fragment's lines under its group in ## [Unreleased], in issue order, adds the
// issue number to each line that doesn't already give it, and deletes the fragments.
// changelog.d/README.md explains the format for contributors.

import { readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Keep a Changelog's groups, in the order they appear in a version's section. */
export const GROUPS = ['added', 'changed', 'deprecated', 'removed', 'fixed', 'security'];

const HEADINGS = Object.fromEntries(GROUPS.map((g) => [g, g[0].toUpperCase() + g.slice(1)]));
const NAME = new RegExp(`^(?:(\\d+)|([a-z0-9][a-z0-9-]*))\\.(${GROUPS.join('|')})\\.md$`);

/** Files in changelog.d/ that aren't fragments. */
export const IGNORED = new Set(['README.md', '.gitkeep']);

/**
 * Reads a fragment's file name: `97.changed.md` gives { issue: 97, group: 'changed' },
 * `typo-in-manual.fixed.md` gives { issue: null, group: 'fixed' }. Null if it isn't a fragment's.
 */
export function parseName(name) {
  const m = NAME.exec(name);
  if (!m) return null;
  return { issue: m[1] ? Number(m[1]) : null, slug: m[2] ?? null, group: m[3] };
}

/** Splits a fragment's text into its bullets, each an array of lines. */
function bullets(text) {
  const out = [];
  for (const line of text.replace(/\s+$/, '').split('\n')) {
    if (line.startsWith('- ')) out.push([line]);
    else out.at(-1)?.push(line);
  }
  return out;
}

/** What is wrong with a fragment, as messages; empty if it is well formed. */
export function checkFragment(name, text) {
  if (!parseName(name)) {
    return [
      `${name}: not a fragment's name. Use <issue>.<group>.md or <short-name>.<group>.md, ` +
        `where <group> is one of ${GROUPS.join(', ')}`,
    ];
  }
  const errors = [];
  const lines = text.replace(/\s+$/, '').split('\n');
  if (lines.length === 1 && lines[0] === '') return [`${name}: empty`];
  if (!lines[0].startsWith('- ')) errors.push(`${name}: line 1 must start a bullet with "- "`);
  lines.forEach((line, i) => {
    if (line.trim() === '') errors.push(`${name}: line ${i + 1} is blank; a fragment has no blank lines`);
    else if (!/^- \S/.test(line) && !/^ {2}\S/.test(line)) {
      errors.push(`${name}: line ${i + 1} must start a bullet with "- " or continue one with two spaces`);
    }
  });
  return errors;
}

/** Adds ` (#N)` to a bullet that doesn't name its issue, before its closing full stop. */
function numbered(bullet, issue) {
  if (issue === null || new RegExp(`#${issue}\\b`).test(bullet.join('\n'))) return bullet;
  const last = bullet.at(-1);
  const tagged = last.endsWith('.') ? `${last.slice(0, -1)} (#${issue}).` : `${last} (#${issue})`;
  return [...bullet.slice(0, -1), tagged];
}

/** Fragments in the order their lines are filed: by issue number, then the unnumbered by name. */
function ordered(fragments) {
  return fragments
    .map((f) => ({ ...f, ...parseName(f.name) }))
    .sort((a, b) =>
      a.issue !== null && b.issue !== null
        ? a.issue - b.issue
        : a.issue !== null
          ? -1
          : b.issue !== null
            ? 1
            : a.name.localeCompare(b.name),
    );
}

/**
 * Files the fragments' lines into CHANGELOG.md's ## [Unreleased] section and returns the new text.
 * Lines already in a group stay first; groups that don't exist yet are added in Keep a
 * Changelog's order. Throws if a fragment is malformed or there is no ## [Unreleased].
 */
export function collect(changelog, fragments) {
  const errors = fragments.flatMap((f) => checkFragment(f.name, f.text));
  if (errors.length) throw new Error(errors.join('\n'));

  const lines = changelog.split('\n');
  const start = lines.findIndex((l) => /^## \[Unreleased\]\s*$/.test(l));
  if (start < 0) throw new Error('CHANGELOG.md has no "## [Unreleased]" heading');
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;

  // The section: any text before its first group, then its groups, in their order.
  const preamble = [];
  const groups = []; // { heading, key, lines }
  for (const line of lines.slice(start + 1, end)) {
    const h = /^### (.+?)\s*$/.exec(line);
    if (h) groups.push({ heading: h[1], key: h[1].toLowerCase(), lines: [] });
    else (groups.at(-1)?.lines ?? preamble).push(line);
  }
  const trim = (ls) => {
    while (ls.length && ls[0].trim() === '') ls.shift();
    while (ls.length && ls.at(-1).trim() === '') ls.pop();
    return ls;
  };

  for (const f of ordered(fragments)) {
    let group = groups.find((g) => g.key === f.group);
    if (!group) {
      group = { heading: HEADINGS[f.group], key: f.group, lines: [] };
      const rank = (g) => (GROUPS.includes(g.key) ? GROUPS.indexOf(g.key) : GROUPS.length);
      const at = groups.findIndex((g) => rank(g) > rank(group));
      groups.splice(at < 0 ? groups.length : at, 0, group);
    }
    trim(group.lines);
    for (const b of bullets(f.text)) group.lines.push(...numbered(b, f.issue));
  }

  const section = ['## [Unreleased]', ''];
  if (trim(preamble).length) section.push(...preamble, '');
  for (const g of groups) section.push(`### ${g.heading}`, ...trim(g.lines), '');
  return [...lines.slice(0, start), ...section, ...lines.slice(end)].join('\n');
}

/** Reads changelog.d/: its fragments, and the names of files that aren't fragments. */
export function readFragments(dir) {
  const fragments = [];
  const strays = [];
  for (const name of readdirSync(dir).sort()) {
    if (IGNORED.has(name)) continue;
    if (parseName(name)) {
      const text = readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n');
      fragments.push({ name, text });
    }
    else strays.push(name);
  }
  return { fragments, strays };
}

/** Every problem with changelog.d/ and CHANGELOG.md, as messages; empty if all is well. */
export function check(root) {
  const { fragments, strays } = readFragments(path.join(root, 'changelog.d'));
  const errors = strays.flatMap((name) => checkFragment(name, ''));
  errors.push(...fragments.flatMap((f) => checkFragment(f.name, f.text)));
  const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
  if (!/^## \[Unreleased\]\s*$/m.test(changelog)) errors.push('CHANGELOG.md has no "## [Unreleased]" heading');
  return errors;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const fail = (msg) => {
    console.error(`changelog: ${msg}`);
    process.exit(1);
  };
  const errors = check(root);
  if (errors.length) fail(errors.join('\nchangelog: '));

  const dir = path.join(root, 'changelog.d');
  const { fragments } = readFragments(dir);
  if (process.argv.includes('--check')) {
    console.log(`changelog: ok, ${fragments.length} fragment${fragments.length === 1 ? '' : 's'}`);
    return;
  }
  if (!fragments.length) {
    console.log('changelog: no fragments to collect');
    return;
  }
  const file = path.join(root, 'CHANGELOG.md');
  writeFileSync(file, collect(readFileSync(file, 'utf8'), fragments));
  for (const f of fragments) unlinkSync(path.join(dir, f.name));
  console.log(`changelog: moved ${fragments.length} fragment${fragments.length === 1 ? '' : 's'} into CHANGELOG.md`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
