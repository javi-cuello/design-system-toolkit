// What the suites of from-code.mjs give its page readers in place of a page's own.
import fs from 'node:fs';
import path from 'node:path';
import { always } from '../../shared/fixtures/answers.mjs';

// a length the page gives in px, as a number; anything else is none
export const pxOf = (v) => (/^-?[\d.]+px$/.test(v || '') ? parseFloat(v) : null);
// an element at a box (`r`: left, top, right, bottom), of a computed style, holding others
export const boxed = (r, st = {}, kids = []) => ({ r, st, children: kids, getBoundingClientRect: () => ({ left: r[0], top: r[1], right: r[2], bottom: r[3] }) });
// what the design draws, a story's args hold, or a root node has, where none says anything
export const saysNothing = () => ({});
// the style of an element that holds its own (`style`), or that is one
export const styleOf = (x) => x.style || x;
// a token as the sheet writes it (`varOf`), a declaration list as one style attribute (`declared`), a path's numbers to four
// places (`at4`)
export const varOf = (t) => `var(--${t})`;
export const declared = (d) => d.map(([p, v]) => `${p}:${v}`).join(';');
export const at4 = (ps) => (ps || []).map((p) => ({ ...p, data: p.data.replace(/-?\d*\.?\d+/g, (x) => String(+(+x).toFixed(4) + 0)) }));
// what an element the page lays out answers, marked by no attribute
export const laidOut = { hasAttribute: always(false), getClientRects: always([1]) };
// the selector of a part by the id the walk marks it with
export const styledAt = (id) => `[data-contract-id="${id}"]`;
// what walkPage is asked of the one component on a page, by its root's selector, where its contract says nothing of it:
// `more` says otherwise, `place` says more of where it stands
export const walkOf = (call, tab, root, more = {}, place = {}) => ({ call, figmaContract: null, others: {}, partClass: null, partModifiers: null, iconClass: null, marks: [], shownSel: {}, zeroShown: {}, swapSel: {}, ownRoots: {}, named: [], designNames: null, L: { tab, container: '#stage', instancePattern: null, root, ...place }, rootAt: root, drawnHere: saysNothing, entryIds: null, modeKeys: [], stateKeyed: null, glyphs: {}, ...more });
// a file of a stand-in project, its folder made: text and bytes as they are, anything else as JSON
export const put = (f, x) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, typeof x === 'string' || Buffer.isBuffer(x) ? x : JSON.stringify(x)); };
// what an element answers of its attributes, and an input of a page by its attributes alone
export const attrsOf = (attrs) => ({ hasAttribute: (f) => f in attrs, getAttribute: (f) => attrs[f] ?? null });
export const inputOf = (attrs, type = 'text') => ({ tagName: 'INPUT', type, required: false, readOnly: false, ...attrsOf(attrs) });
