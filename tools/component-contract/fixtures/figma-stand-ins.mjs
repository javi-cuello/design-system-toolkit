// What the suites of to-figma.mjs put in place of Figma where they set its answers by hand (offline-figma.mjs is the whole
// stand-in): a node, a file's plugin data, the calls that make a node, and the timers a drawing starts.
import { always, gives } from '../../shared/fixtures/answers.mjs';

export function resized(w, h) { this.width = w; this.height = h; }
// a page of component sets, as a script that walks them finds it: `layer`, one of its layers, and the file around `sets`
export const layer = (type, name, more = {}) => ({ type, name, width: 10, height: 10, visible: true, ...more });
export const setsFile = (sets) => ({ mixed: Symbol('mixed'), currentPage: { findAll: (f) => sets.filter(f) }, getNodeByIdAsync: async (id) => sets.find((s) => s.id === id) || null, getStyleByIdAsync: gives(null) });
// Figma's own call that opens a page
export const openPage = async (p) => { globalThis.figma.currentPage = p; };
let ids = 0;
// a node's fields and calls, `more` over them
export const nodeParts = (type, more = {}) => ({ type, id: `n${++ids}`, name: '', removed: false, children: [], parent: null, boundVariables: {}, fills: [], strokes: [], effects: [], layoutMode: 'NONE', width: 10, height: 10, componentProperties: {}, componentPropertyDefinitions: {},
  appendChild(c) { c.parent = this; this.children.push(c); }, insertChild(i, c) { c.parent = this; this.children.splice(i, 0, c); }, resize: resized, remove() { this.removed = true; },
  getSharedPluginData: always(''), setSharedPluginData() {}, findAll: always([]), findAllWithCriteria: always([]), findOne: always(null), getRangeAllFontNames() { return [this.fontName]; }, ...more });
// the same, any other call a drawing makes on it a no-op
export const fakeNode = (type, more) => new Proxy(nodeParts(type, more), { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && /^(set|get|create|add|remove|find|reset|swap|clear)/.test(k) ? () => undefined : undefined) });
// plugin data kept in `pd`
export const pluginData = (pd = {}) => ({ getSharedPluginData: (ns, k) => pd[k] || '', setSharedPluginData: (ns, k, v) => { pd[k] = v; } });
// Figma's calls that make a node, each made by `mk`
export const creates = (mk) => ({ createComponent: () => mk('COMPONENT'), createFrame: () => mk('FRAME'), createText: () => mk('TEXT') });
// every timer started until `restore`: `uncleared`, those never cleared, by length; `running`, how many of them have not fired
export const watchTimers = () => {
  const real = globalThis.setTimeout, realClear = globalThis.clearTimeout, uncleared = new Map(), fired = new Set();
  globalThis.setTimeout = (f, ms, ...a) => { const t = real((...x) => { fired.add(t); f(...x); }, ms, ...a); uncleared.set(t, ms); return t; };
  globalThis.clearTimeout = (t) => { uncleared.delete(t); realClear(t); };
  return { real, realClear, uncleared, running: () => [...uncleared.keys()].filter((t) => !fired.has(t)).length, restore: () => { globalThis.setTimeout = real; globalThis.clearTimeout = realClear; } };
};
// a stored component whose own tree cannot be read
export const brokenMain = () => ({ name: 'Broken', id: '9:90', key: 'kb', props: {}, variants: [{ name: 'Broken', type: 'COMPONENT', get children() { throw new Error('its tree is cut short'); } }] });
