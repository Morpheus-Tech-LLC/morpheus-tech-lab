// SPDX-License-Identifier: Apache-2.0
//
// The changelog fragments in changelog.d/ (scripts/changelog.mjs): every fragment in the repo is
// well formed, so CI's build check fails on a malformed one, and collecting them files each line
// in the right group of ## [Unreleased].

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { check, checkFragment, collect, parseName } from '../scripts/changelog.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

test('every fragment in changelog.d/ is well formed', () => {
  assert.deepEqual(check(root), []);
});

test('a fragment is named <issue>.<group>.md or <short-name>.<group>.md', () => {
  assert.deepEqual(parseName('97.changed.md'), { issue: 97, slug: null, group: 'changed' });
  assert.deepEqual(parseName('typo-in-manual.fixed.md'), { issue: null, slug: 'typo-in-manual', group: 'fixed' });
  for (const bad of ['97.md', '97.misc.md', '97.Changed.md', '97.changed.txt', 'Typo.fixed.md', '#97.fixed.md']) {
    assert.equal(parseName(bad), null, bad);
  }
});

test('a fragment holds bullets, wrapped with two spaces, and no blank lines', () => {
  assert.deepEqual(checkFragment('1.added.md', '- One.\n- Two, wrapped\n  onto a second line.\n'), []);
  assert.equal(checkFragment('1.added.md', '').length, 1);
  assert.equal(checkFragment('1.added.md', 'Not a bullet.\n').length, 2);
  assert.equal(checkFragment('1.added.md', '- One.\n\n- Two.\n').length, 1);
  assert.equal(checkFragment('1.added.md', '- One.\n continued with one space\n').length, 1);
  assert.equal(checkFragment('notes.txt', '- One.\n').length, 1);
});

const SAMPLE = `# Changelog

Intro.

## [Unreleased]

### Changed
- Already here (#1).

## [1.0.0] — 2026-01-01

### Added
- The first release.
`;

test('collecting files each line under its group, in issue order, with its number', () => {
  const out = collect(SAMPLE, [
    { name: 'typo.fixed.md', text: '- A typo in the manual.\n' },
    { name: '12.changed.md', text: '- Twelve, wrapped\n  over two lines.\n' },
    { name: '3.changed.md', text: '- Three names #3 itself.\n- And a second bullet.\n' },
    { name: '7.added.md', text: '- Seven\n' },
  ]);
  assert.equal(
    out,
    `# Changelog

Intro.

## [Unreleased]

### Added
- Seven (#7)

### Changed
- Already here (#1).
- Three names #3 itself.
- And a second bullet (#3).
- Twelve, wrapped
  over two lines (#12).

### Fixed
- A typo in the manual.

## [1.0.0] — 2026-01-01

### Added
- The first release.
`,
  );
});

test('collecting into an empty [Unreleased] adds the groups in Keep a Changelog order', () => {
  const empty = SAMPLE.replace('### Changed\n- Already here (#1).\n\n', '');
  const out = collect(empty, [
    { name: '2.security.md', text: '- Security.\n' },
    { name: '1.removed.md', text: '- Removed.\n' },
  ]);
  assert.match(out, /## \[Unreleased\]\n\n### Removed\n- Removed \(#1\)\.\n\n### Security\n- Security \(#2\)\.\n\n## \[1\.0\.0\]/);
});

test('collecting nothing leaves the changelog as it was', () => {
  assert.equal(collect(SAMPLE, []), SAMPLE);
});

test('collecting refuses a malformed fragment or a changelog with no [Unreleased]', () => {
  assert.throws(() => collect(SAMPLE, [{ name: '1.added.md', text: 'no bullet' }]), /line 1/);
  assert.throws(() => collect('# Changelog\n', []), /Unreleased/);
});
