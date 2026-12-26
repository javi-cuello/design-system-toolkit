// What the two clash suites share (test-clashes-held.mjs, test-clashes-written.mjs): one small contract under the settings a
// case gives, its sheet, and a value as the text a red case shows.
import { createRequire } from 'node:module';
import { toCss, HOUSE } from '../to-code.mjs';

const { recordSettings } = createRequire(import.meta.url)('../../snapshot/projects.cjs');
export const CLASS = { kind: 'class', prefix: 'ds-', part: '__' }, ELEMENT = { kind: 'element', prefix: 'ds-' };
export const ROOT = { kind: 'container', layout: { direction: 'row', gap: 4 } };
export const text = (content, more = {}) => ({ kind: 'text', parent: 'root', order: 0, content, ...more });
export const made = (settings, more) => recordSettings({ contract: 1, component: 'It', folder: 'it', props: {}, anatomy: { root: ROOT }, variants: [], ...more }, { ...HOUSE, ...settings });
export const sheet = (c, settings = {}) => toCss(c, c.folder, { naming: CLASS, settings: { ...HOUSE, ...settings } });
export const say = (x) => JSON.stringify(x, null, 1);
