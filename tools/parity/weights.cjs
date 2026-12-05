/* The font-weight names: the DTCG format's own aliases, the toolkit's one table. Each weight's first name is the one a
   weight is written back as (values.mjs weightName). In CommonJS for both CommonJS (tools/tokens/dtcg.js) and ES
   modules (values.mjs re-exports it) to read without require() of an ES module. */
'use strict';
const WEIGHTS = Object.freeze({
  thin: 100, hairline: 100, extralight: 200, ultralight: 200, light: 300,
  regular: 400, normal: 400, book: 400, medium: 500, semibold: 600, demibold: 600,
  bold: 700, extrabold: 800, ultrabold: 800, black: 900, heavy: 900,
  extrablack: 950, ultrablack: 950,
});
module.exports = { WEIGHTS };
