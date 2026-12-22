/*
 * The machine a converter runs on, changed in everything its output may not depend on. Loaded ahead of a run by
 * test-same-output.mjs (NODE_OPTIONS=--import), so the commands the run starts have it too; SAME_OUTPUT_WORLD says which
 * of the two worlds, `a` or `b`. The time zone, the locale and the working directory differ by the process's own (TZ,
 * LC_ALL, cwd); what is changed here has no setting of its own:
 *   the clock     b is 400 days and some hours on
 *   readdir       a gives names in order, b in reverse: a file system promises no order
 *   a compare     localeCompare and Intl.Collator told no locale take the machine's: b reverses them, so one is seen
 *                 whatever its words, where two real locales may sort those words alike
 * Random numbers and the network throw in both, and each asking is written to SAME_OUTPUT_ASKED: a converter that
 * catches the throw is found all the same.
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import dns from 'node:dns';
import net from 'node:net';
import { syncBuiltinESMExports } from 'node:module';

const B = process.env.SAME_OUTPUT_WORLD === 'b', append = fs.appendFileSync;

const Real = Date, shift = B ? (400 * 24 + 7) * 3600e3 + 123456 : 0, now = () => Real.now() + shift;
globalThis.Date = new Proxy(Real, {
  construct: (D, args, target) => Reflect.construct(D, args.length ? args : [now()], target),
  apply: () => new Real(now()).toString(),
  get: (D, k) => (k === 'now' ? now : Reflect.get(D, k)),
});

const said = (d) => (typeof d === 'string' ? d : Buffer.isBuffer(d) ? d.toString() : `${d.parentPath}/${d.name}`);
const ordered = (list) => list.sort((x, y) => (said(x) < said(y) ? -1 : 1) * (B ? -1 : 1));
const { readdirSync, readdir } = fs, later = fs.promises.readdir;
fs.readdirSync = (...a) => ordered(readdirSync(...a));
fs.readdir = (...a) => { const done = a.pop(); readdir(...a, (e, list) => done(e, list && ordered(list))); };
fs.promises.readdir = async (...a) => ordered(await later(...a));

if (B) {
  const compare = String.prototype.localeCompare, Collator = Intl.Collator, none = (l) => l === undefined || (Array.isArray(l) && !l.length);
  String.prototype.localeCompare = function localeCompare(that, locales, options) { return compare.call(this, that, locales, options) * (none(locales) ? -1 : 1); };
  Intl.Collator = new Proxy(Collator, {
    construct: (C, [locales, options]) => { const c = new C(locales, options); return none(locales) ? { compare: (x, y) => -c.compare(x, y), resolvedOptions: () => c.resolvedOptions() } : c; },
    apply: (C, self, args) => new Intl.Collator(...args),
  });
}

const refused = (what) => () => { append(process.env.SAME_OUTPUT_ASKED, `${what}\n`); throw new Error(`a converter asked for ${what}`); };
Math.random = refused('Math.random');
for (const k of ['randomBytes', 'randomInt', 'randomUUID', 'randomFillSync', 'randomFill']) crypto[k] = refused(`crypto.${k}`);
// (crypto.getRandomValues reads the web one's)
const web = Object.getPrototypeOf(crypto.webcrypto);
web.getRandomValues = refused('crypto.getRandomValues');
web.randomUUID = refused('crypto.randomUUID');
globalThis.fetch = refused('the network (fetch)');
net.Socket.prototype.connect = refused('the network (a socket)');
dns.lookup = refused('the network (a name)');
syncBuiltinESMExports();
