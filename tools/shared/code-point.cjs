/* The one string comparator by UTF-16 code unit, the same on every machine and locale (a localeCompare with no locale
   follows the machine's, and ICU's collation moves between Node releases). Plain `<` compares code units, not code
   points: the two differ only for a character outside the BMP set against one above the surrogates (U+E000–U+FFFF),
   and every order this has written is in code units, so it is kept: a true code-point compare would reorder stored
   output. Here, in CommonJS, for both CommonJS and ES modules to read; tools/shared/output.mjs re-exports it. */
'use strict';
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
module.exports = { byCodePoint };
