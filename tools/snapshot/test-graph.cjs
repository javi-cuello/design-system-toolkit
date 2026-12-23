#!/usr/bin/env node
// node tools/snapshot/test-graph.cjs
'use strict';
const { graphOf, nameOf, parentsByName } = require('./graph.cjs');

let pass = 0, fail = 0;
const expect = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log('FAIL ' + name + '\n  got  ' + JSON.stringify(got) + '\n  want ' + JSON.stringify(want)); }
};
const inst = (name, o) => Object.assign({ type: 'INSTANCE', name, children: [] }, o);
const v = (name, children) => ({ name, type: 'COMPONENT', children });

// ---- identity beats the name -------------------------------------------
// A project may define one name in two libraries; a component may have a
// " / " in its own name. Neither is answerable from a string, and neither has
// to be once the plugin records what the instance points at.
{
  const g = graphOf({ specs: [
    { name: 'Button', folder: 'web-button', key: 'k-web-button', id: '1:1', variants: [] },
    { name: 'Button', folder: 'mob-button', key: 'k-mob-button', id: '2:1', variants: [] },
    { name: 'Toolbar', folder: 'toolbar', key: 'k-toolbar', id: '1:9', variants: [
      v('Rest', [inst('Button', { instanceOf: 'Button / Size=md', instanceOfKey: 'k-mob-button' })]) ] },
  ] });
  expect('an instance resolves by key, not by a name two components share',
    g.usedBy.get('mob-button').map((u) => u.name), ['Toolbar']);
  expect('and nothing was guessed', g.guessed, 0);
  expect('the colliding name is reported, so a reader knows it is not decidable by name',
    g.ambiguous, ['Button']);
}

// ---- the name fallback, for a store taken before the key existed --------
{
  const g = graphOf({ specs: [
    { name: 'Table - Cell / Fill', folder: 'cell-fill', id: '1:2', variants: [] },
    { name: 'Table - Cell', folder: 'cell', id: '1:3', variants: [] },
    { name: 'Table', folder: 'table', id: '1:4', variants: [
      v('Rest', [inst('Cell', { instanceOf: 'Table - Cell / Fill / Size=md' })]) ] },
  ] });
  expect('the longest stored name wins, so a slash in a component name survives',
    g.uses.get('table').map((u) => u.name), ['Table - Cell / Fill']);
  // Counted, because a resolver that silently degrades is one nobody notices
  // has degraded.
  expect('and the run says how many edges had to guess', g.guessed, 1);
}

// ---- an instance inside an instance is not this component's -------------
{
  const g = graphOf({ specs: [
    { name: 'Icon', folder: 'icon', key: 'k-icon', id: '1:5', variants: [] },
    { name: 'Button', folder: 'button', key: 'k-button', id: '1:6', variants: [
      v('Rest', [inst('Icon', { instanceOf: 'Icon', instanceOfKey: 'k-icon' })]) ] },
    { name: 'Toolbar', folder: 'toolbar', key: 'k-toolbar', id: '1:7', variants: [
      v('Rest', [inst('Button', { instanceOf: 'Button', instanceOfKey: 'k-button',
        children: [inst('Icon', { instanceOf: 'Icon', instanceOfKey: 'k-icon' })] })]) ] },
  ] });
  expect('Toolbar uses Button', g.uses.get('toolbar').map((u) => u.name), ['Button']);
  expect('and not the Icon inside it, which is Button\'s', g.usedBy.get('icon').map((u) => u.name), ['Button']);
}

// ---- an icon is a leaf with no spec of its own --------------------------
{
  const g = graphOf({
    specs: [{ name: 'Icon container', folder: 'icon-container', key: 'k-ic', id: '1:8', variants: [
      v('Rest', [inst('plus', { instanceOf: 'plus' })]) ] }],
    icons: [{ name: 'plus', page: '❖ Icons' }],
  });
  expect('an icon resolves and is named as one',
    g.uses.get('icon-container'), [{ id: 'plus', name: 'plus', kind: 'icon', via: 'name' }]);
}

// ---- what cannot be resolved is named, never dropped --------------------
{
  const g = graphOf({ specs: [
    { name: 'Screen', folder: 'screen', key: 'k-s', id: '1:9', variants: [
      v('Rest', [inst('Status bar', { instanceOf: 'Status bar - iPhone / Type=Default' })]) ] },
  ] });
  expect('an instance of something the store does not hold is reported, not silently lost',
    g.unresolved, [{ from: 'screen', name: 'Screen', instanceOf: 'Status bar - iPhone / Type=Default' }]);
  expect('and it produces no edge', g.uses.has('screen'), false);
}

// ---- a main placed by a key the store does not hold is named, even where a name guessed its edge ----
{
  const g = graphOf({ specs: [
    { name: 'Select menu', folder: 'select-menu', key: 'k-held', id: '9:1', variants: [] },
    { name: 'Picker', folder: 'picker', key: 'k-p', id: '9:2', variants: [
      v('Rest', [inst('Select menu', { instanceOf: 'Select menu / Size=Large', instanceOfKey: 'k-other', instanceOfId: '2:5' }),
        inst('Held', { instanceOf: 'Select menu / Size=Large', instanceOfKey: 'k-held', instanceOfId: '9:1' }),
        inst('Glyph', { instanceOf: 'Add', instanceOfKey: 'k-icon-elsewhere' }),
        inst('Keyless', { instanceOf: 'Old / Size=md', instanceOfKey: 'k-old-key', instanceOfId: '9:3' })]) ] },
    { name: 'Old', folder: 'old', id: '9:3', variants: [] },
  ], icons: [{ name: 'Add', page: 'Icons' }] });
  expect('a key no stored component has is unstored, the name\'s guess notwithstanding; a held key, a spec held by its id and an icon drawn by its name are not',
    g.unstored, [{ from: 'picker', file: null, instanceOf: 'Select menu / Size=Large', key: 'k-other', id: '2:5' }]);
}

// ---- an icon is matched by its key where the store records it, by its name only where it does not ----
{
  const at = (name, children) => [{ name: 'Card', folder: 'card', key: 'k-card', file: 'Lib', variants: [v('Rest', children)] }].concat(name || []);
  const edges = (g) => (g.uses.get('card') || []).map((u) => [u.id, u.name, u.kind, u.via]);
  const two = graphOf({ specs: at(null, [inst('a', { instanceOf: 'Icons/flag', instanceOfKey: 'k-flag-b' }), inst('b', { instanceOf: 'Icons/flag', instanceOfKey: 'k-flag-a' })]),
    icons: [{ name: 'flag', page: 'Icons', key: 'k-flag-a' }, { name: 'flag', page: 'Icons', key: 'k-flag-b' }] });
  expect('two icons of one name are two edges, each by its key', edges(two).sort(), [['k-flag-a', 'flag', 'icon', 'key'], ['k-flag-b', 'flag', 'icon', 'key']]);
  expect('…nothing guessed, and an icon held by its key is not unstored', [two.guessed, two.unstored], [0, []]);
  const other = graphOf({ specs: at(null, [inst('a', { instanceOf: 'Icons/flag', instanceOfKey: 'k-elsewhere', instanceOfId: '7:7' })]), icons: [{ name: 'flag', page: 'Icons', key: 'k-flag-a' }] });
  expect('an instance of another key is not the icon of its name: no edge, and it is unstored', [edges(other), other.unstored.map((u) => u.key), other.unresolved.length], [[], ['k-elsewhere'], 1]);
  const bare = graphOf({ specs: at(null, [inst('a', { instanceOf: 'Icons/flag' })]), icons: [{ name: 'flag', page: 'Icons' }, { name: 'flag', page: 'Icons' }] });
  expect('two icons of one name with no key: neither is picked', [edges(bare), bare.unresolved.length], [[], 1]);
  const folder = graphOf({ specs: at({ name: 'Icons/pin', folder: 'pin', key: 'k-pin-spec', variants: [] }, [inst('a', { instanceOf: 'Icons/pin', instanceOfKey: 'k-pin-spec' })]), icons: [{ name: 'pin', page: 'Glyphs' }] });
  expect('a component whose folder is an icon\'s name stays that component', edges(folder), [['pin', 'Icons/pin', 'component', 'key']]);
  const same = graphOf({ specs: at([{ name: 'Row', folder: 'row-1', file: 'Lib', variants: [] }, { name: 'Row', folder: 'row-2', file: 'Lib', variants: [] }], [inst('a', { instanceOf: 'Row' })]) });
  expect('a name one file holds twice is not guessed within it', [edges(same), same.guessed], [[], 0]);
  const id = graphOf({ specs: at({ name: 'Tag', folder: 'tag', key: 'k-tag', id: '3:3', variants: [] }, [inst('a', { instanceOf: 'Other', instanceOfKey: 'k-far', instanceOfId: '3:3' })]) });
  expect('an id another file\'s main also has is no match where the keys differ', [edges(id), id.unstored.length], [[], 1]);
}

// ---- nameOf on its own --------------------------------------------------
expect('nameOf takes the longest known name', nameOf('A - B / C / Size=md', ['A - B', 'A - B / C']), 'A - B / C');
expect('and falls back to the first segment when nothing is known', nameOf('Thing / Size=md', []), 'Thing');
// 2026-11-24, the Figma oracle: a component outside a set named with " / " (Atlassian's `Code parts / <TopNavStart>`,
// `Icon / <TeamsIcon>`) was cut to `Code parts` where nothing stored knew it; only a variant (`Prop=Value`) is cut off
expect('a name with no variant after it is the whole name when nothing is known', nameOf('Code parts / <TopNavStart>', []), 'Code parts / <TopNavStart>');
expect('and a set named with " / " keeps all of it, its variant cut', nameOf('Table - Cell / Fill / Size=md, State=Rest', []), 'Table - Cell / Fill');
expect('…a variant whose value holds " / " cut whole', nameOf('Chip / Size=S / M', []), 'Chip');
expect('a non-Latin name outside a set is whole', nameOf('アイコン / 検索', []), 'アイコン / 検索');
expect('a non-Latin set\'s variant is cut off', nameOf('ボタン / サイズ=大', []), 'ボタン');
expect('a name with "X=…" after " / " reads as a variant when nothing is known, the cut a known name overrides', nameOf('Formula / a=b', []), 'Formula');
expect('…and a stored name keeps it whole', nameOf('Formula / a=b', ['Formula / a=b']), 'Formula / a=b');

// ---- the relation in the shape a skill can take ------------------------
// A skill may not require this file, so it takes the relation as INPUT. Keyed
// by display name, because that is the only handle a skill reading a stored
// snapshot has.
{
  const specs = [
    { name: 'Icon', folder: 'icon', key: 'k-icon', id: '1:1', variants: [] },
    { name: 'Button', folder: 'button', key: 'k-button', id: '1:2', variants: [
      v('Rest', [inst('Icon', { instanceOf: 'Icon', instanceOfKey: 'k-icon' })]) ] },
  ];
  expect('the relation comes out keyed by name, parents listed',
    parentsByName(graphOf({ specs }), specs), { Icon: ['Button'] });
}
{
  // A name two specs both claim identifies neither, and a skill handed the
  // wrong component is worse off than a skill handed nothing.
  const specs = [
    { name: 'Button', folder: 'web-button', key: 'k-w', id: '1:1', variants: [] },
    { name: 'Button', folder: 'mob-button', key: 'k-m', id: '2:1', variants: [] },
    { name: 'Toolbar', folder: 'toolbar', key: 'k-t', id: '1:9', variants: [
      v('Rest', [inst('Button', { instanceOf: 'Button', instanceOfKey: 'k-m' })]) ] },
  ];
  expect('a name two specs share is left out rather than guessed',
    parentsByName(graphOf({ specs }), specs), {});
}

console.log((fail ? 'FAIL' : 'pass') + ' — ' + pass + ' of ' + (pass + fail) + ' assertions');
process.exit(fail ? 1 : 0);
