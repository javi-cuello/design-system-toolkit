// What a suite puts in place of the file open in Figma, where it runs a plugin's code.js or a script pasted into one.
import { gives } from './answers.mjs';

// the file's root: plugin data kept in `data`, a Tools entry, and each write named in `writes`; `more` over it
export function pluginRoot(more = {}, { writes = [], data = {} } = {}) {
  let tools = {};
  return {
    getPluginData: (k) => data[k] || '', setPluginData: (k, v) => { writes.push(k); data[k] = v; },
    getRelaunchData: () => tools, setRelaunchData: (v) => { writes.push('relaunch'); tools = v; }, ...more,
  };
}
// the person's own storage, holding nothing
export const noStorage = { getAsync: gives(null), setAsync: gives() };
// long enough for what a plugin starts as it opens, or after a press, to be done
export const settle = () => new Promise((done) => { setTimeout(done, 30); });
// `set`, a component set Figma refuses to say the properties of
export const refused = (set) => Object.defineProperty(set, 'componentPropertyDefinitions', { get() { throw new Error('Component set has existing errors'); }, configurable: true });
