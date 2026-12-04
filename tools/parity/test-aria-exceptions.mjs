/* Every standing exception in aria-exceptions.json still relaxes something the pinned aria-query requires
   (§D 0 q4, a stale trigger): once a bump of tools/ui-check/vendor/aria-roles.json stops requiring what an entry
   relaxes (ARIA 1.3 dropping aria-selected from option), this fails naming the entry, and it comes out in that bump. */
import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
export const staleExceptions = (exceptions, roles) => exceptions.flatMap((e) => e.roles
  .filter((role) => !roles[role] || !e.anyOf.some((p) => roles[role].requiredProps.includes(p)))
  .map((role) => `${e.date} ${e.roles.join('/')}: ${role} ${roles[role] ? `no longer requires any of ${e.anyOf.join(', ')}` : 'is not a role'} in aria-query: remove the entry`));

let n = 0;
const ok = (name, cond) => { assert.ok(cond, name); n++; };
const ROLES = { option: { requiredProps: ['aria-selected'] }, treeitem: { requiredProps: [] } };
const E = [{ date: 'd', roles: ['option', 'treeitem'], anyOf: ['aria-selected', 'aria-checked'] }];
ok('an entry whose role no longer requires what it relaxes is stale, named', staleExceptions(E, ROLES).length === 1 && /treeitem no longer requires/.test(staleExceptions(E, ROLES)[0]));
ok('an unknown role is stale', /is not a role/.test(staleExceptions([{ ...E[0], roles: ['nope'] }], ROLES)[0]));
ok('an entry that still relaxes a required prop is not stale', staleExceptions([{ ...E[0], roles: ['option'] }], ROLES).length === 0);
const live = staleExceptions(read('./aria-exceptions.json').exceptions, read('../ui-check/vendor/aria-roles.json').roles);
ok(`every exception still relaxes a requirement of the pinned aria-query${live.length ? ':\n' + live.join('\n') : ''}`, live.length === 0);
console.log(`${n} passed`);
