/*
 * World b (same-output-world.mjs) with one change alone kept, so a converter that is not the same says which of them it
 * reads: SAME_OUTPUT_CHANGE is `again` (the clock is on, as at a second run on another day), `place` (a compare that names
 * no locale turns; the caller sets TZ and LC_ALL) or `order` (a folder is listed backwards). Loaded ahead of a run by
 * same-output.mjs in the place of that file; the network and crypto's random numbers, refused there, stay refused.
 */
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

const change = process.env.SAME_OUTPUT_CHANGE, real = { Date, localeCompare: String.prototype.localeCompare, Collator: Intl.Collator };
await import('./same-output-world.mjs');
if (change !== 'again') {
  // (one instant for both runs: a time in the output is `again`'s to find)
  const still = real.Date.UTC(2026, 0, 2, 3, 4, 5);
  globalThis.Date = new Proxy(real.Date, {
    construct: (D, args, target) => Reflect.construct(D, args.length ? args : [still], target),
    apply: () => new real.Date(still).toString(),
    get: (D, k) => (k === 'now' ? () => still : Reflect.get(D, k)),
  });
}
// (a random number a library takes for its own use is no fault while no byte holds it: another row of them in the second
// run of `again`, the same row under the others, so one in the output differs there and nowhere else)
let drawn = change === 'again' && process.env.SAME_OUTPUT_WORLD === 'b' ? 0.5 : 0;
Math.random = () => { drawn = (drawn + 0.381966) % 1; return drawn; };
if (process.env.SAME_OUTPUT_WORLD === 'b') {
  if (change !== 'place') { String.prototype.localeCompare = real.localeCompare; Intl.Collator = real.Collator; }
  if (change !== 'order') {
    // (turned back, not restored: a file system's own order is none, and world a's is the sorted one)
    const { readdirSync, readdir } = fs, later = fs.promises.readdir;
    fs.readdirSync = (...a) => readdirSync(...a).reverse();
    fs.readdir = (...a) => { const done = a.pop(); readdir(...a, (e, list) => done(e, list && list.reverse())); };
    fs.promises.readdir = async (...a) => (await later(...a)).reverse();
    syncBuiltinESMExports();
  }
}
