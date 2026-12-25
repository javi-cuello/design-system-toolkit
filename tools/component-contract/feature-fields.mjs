/* The feature list by the contract field it is told in (capabilities.json, whose Figma side coverage.mjs holds to the plugin
   typings): the one place that asks which features name a field, and whether Figma has a field for it. */
import FEATURES from './capabilities.json' with { type: 'json' };
import cssProperties from './css-properties.json' with { type: 'json' };

/* The features naming each field, by where the contract holds it: `part.gap`, `layout.gap`; a text part's under `part`. */
export const FEATURE_FIELDS = (() => { const m = new Map();
  for (const f of FEATURES) for (const { at, field } of f.contract || []) { const k = `${at === 'text part' ? 'part' : at}.${field}`; m.set(k, [...(m.get(k) || []), f]); }
  return m; })();
/* Whether Figma has no field for what a field (its key above) tells: every feature naming it gives none. A field no
   feature names is not known, so false. Tested by test-eval.mjs. */
export const noFigmaFieldAt = (key) => { const fs = FEATURE_FIELDS.get(key); return !!fs && fs.every((f) => Array.isArray(f.figma) && !f.figma.length); };
/* Whether a part's field, by its path in the part (`flexShrink`, `layout.gap`), is one Figma has no field for: the feature
   list's answer. The cursor a page gives an element by itself (`elementCursor`) is a cursor. Tested by test-eval.mjs. */
export const noFigmaField = (field) => { const f = field === 'elementCursor' ? 'cursor' : field; return noFigmaFieldAt(f) || noFigmaFieldAt(`part.${f}`); };
/* The CSS property that carries a part's field, or null: a link's address, an element's words, has none. */
export const propertyOf = (field) => { const p = field === 'elementCursor' ? 'cursor' : field.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`); return cssProperties.properties.includes(p) ? p : null; };
