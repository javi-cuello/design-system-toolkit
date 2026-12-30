/* The known cases' roles, read from each case's expected.json, with nothing else loaded: exit.mjs and case.mjs both ask
   here. A role is "own" (the milestone's own case, whose hidden plants the test's hand keeps), "practised" (a known case
   the builder sees) or "held back" (a known case kept from the builder, reported apart). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CASES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cases');
const expected = (name) => { try { return JSON.parse(fs.readFileSync(path.join(CASES, name, 'expected.json'), 'utf8')); } catch { return null; } };
export function caseRole(name) { const e = expected(name); return e ? e.role || 'practised' : null; }
/* The milestone's own case of a kind: the one whose expected.json says role "own", or null. */
export function ownCase(kind) { return fs.readdirSync(CASES).find((c) => { const e = expected(c); return !!e && e.kind === kind && e.role === 'own'; }) || null; }
