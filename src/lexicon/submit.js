// SPDX-License-Identifier: Apache-2.0
//
// Submitting a discovery to the Lexicon (#109): a link that opens the Lexicon discovery issue
// form (.github/ISSUE_TEMPLATE/lexicon.yml) on GitHub, prefilled with the creation's rules and its
// seed, as a simulation file's text. The issue's timestamp settles who found it first, and the
// lab holds no email addresses for the Lexicon. A seed too long for a link is left out, and the
// page saves the simulation file for the submitter to paste instead. No DOM.

import { REPO } from '../atlas/paper.js';
import { rulesText } from '../contests/format.js';
import { toSeedFile } from '../explore/seed.js';

/** The form's file, and the ids of the fields the link fills: a test checks they are the form's. */
export const FORM = 'lexicon.yml';
export const FIELDS = Object.freeze({ rules: 'rules', seed: 'seed' });
/** The longest link the page opens: GitHub's limit is about 8,000 characters. */
export const MAX_LINK = 7500;

/** The form, empty: for a visitor with no seed in hand. */
export const BLANK_FORM = `${REPO}/issues/new?template=${FORM}`;

/**
 * The link that opens the form for a creation.
 * @param {{ rules: {birth: number[], survival: number[]}, cells: Int32Array }} creation
 * @returns {{ url: string, seedInLink: boolean, fileText: string }} the link; whether it holds the
 *   seed; and the simulation file's text, to save when it doesn't
 */
export function submissionLink({ rules, cells }) {
  const fileText = toSeedFile({ rules, cells });
  const n = cells.length / 3;
  const params = new URLSearchParams({
    template: FORM,
    title: `[Lexicon] ${rulesText(rules)}, ${n.toLocaleString('en')} ${n === 1 ? 'cell' : 'cells'}`,
    [FIELDS.rules]: rulesText(rules),
  });
  const base = `${REPO}/issues/new?${params}`;
  const withSeed = `${base}&${new URLSearchParams({ [FIELDS.seed]: fileText })}`;
  return withSeed.length <= MAX_LINK
    ? { url: withSeed, seedInLink: true, fileText }
    : { url: base, seedInLink: false, fileText };
}
