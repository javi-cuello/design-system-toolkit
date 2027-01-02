// The editor's cases on a contract too wide to list what is not drawn: read by the ones it says are; and one that says
// neither is told so, every value offered. Handed the page and the helpers of test-editor.mjs, which runs them.
import { waitFor } from '../shared/cdp.mjs';

export async function drawnCases({ js, key, tab, waitedFor, ok, closePart, row, inDialog, renameChip, save, flagName, sizeName }) {
  const apply = async (change) => { await js(`document.querySelector('[data-view="props"]').click()`); await js(`(() => { const t = document.querySelector('[data-json]'); const c = JSON.parse(t.value), [b] = Object.keys(c.props).filter((k) => c.props[k].type === 'boolean'), vs = c.props.size.values; (${change})(c, b, vs); t.value = JSON.stringify(c, null, 2); t.dispatchEvent(new Event('input')); })()`); await js(`document.querySelector('[data-json-apply]').click()`); };
  const offered = async () => {
    await js(`document.querySelector('[data-view="anatomy"]').click()`); await js(`document.querySelector('[data-parts] [data-edit]').click()`);
    await js(`(() => { const s = document.querySelector('[data-part-dialog] [data-switch=${JSON.stringify(JSON.stringify(flagName)).slice(1, -1)}]'); if (!s.checked) { s.checked = true; s.dispatchEvent(new Event('change')); } })()`);
    await js(`document.querySelector('[data-part-dialog] [data-picker=${JSON.stringify(JSON.stringify(sizeName)).slice(1, -1)}]').click()`);
    await waitedFor(`document.activeElement.matches('.ce-picker__pop:popover-open [role=listbox]')`, { timeout: 3000 });
    const got = await js(`[[...document.querySelectorAll('.ce-picker__pop:popover-open [role=option]')].length, !!document.querySelector('[data-part-dialog] [data-drawn-unknown]')]`);
    await key('Escape'); await closePart(); return got;
  };
  const sizes = await js(`JSON.parse(document.querySelector('[data-json]').value).props.size.values.length`);
  await apply(`(c, b, vs) => { c.invalid = null; c.drawn = [{ [b]: [false] }, { size: vs.slice(1) }]; }`);
  const said = await offered();
  await apply(`(c) => { delete c.drawn; }`);
  const unsaid = await offered();
  ok('a contract that says the combinations drawn offers those alone in the modal, and one that says neither offers every value and says so', JSON.stringify([said, unsaid]) === JSON.stringify([[sizes - 1, false], [sizes, true]]), JSON.stringify([sizes, said, unsaid]));
  // (an option renamed in the dialog is the same one, drawn where it was; one added is new, drawn wherever the prop is)
  await apply(`(c, b, vs) => { c.drawn = [{ [b]: [false], size: [vs[0]] }, { size: vs.slice(1) }]; }`);
  const before = await js(`JSON.parse(document.querySelector('[data-json]').value).props.size.values`);
  await js(`document.querySelector('[data-view="props"]').click()`);
  await js(`${row(sizeName)}.querySelector('[data-edit]').click()`);
  await waitFor(tab, `!!${inDialog('[data-chip]')}`);
  await renameChip(0, 'first');
  await js(`(() => { const i = ${inDialog('[data-chip-input]')}; i.focus(); i.value = 'added'; i.dispatchEvent(new Event('input')); })()`);
  await key('Enter');
  await save();
  const drawnNow = await js(`JSON.parse(document.querySelector('[data-json]').value).drawn.map((w) => w.size)`);
  ok('an option renamed keeps the combinations it is drawn at, and one added is drawn wherever its prop is', JSON.stringify(drawnNow) === JSON.stringify([['first', 'added'], [...before.slice(1), 'added']]), JSON.stringify(drawnNow));
}

/* A placed component's option stored in another case is the option it names: marked in its list, not added beside it. */
export async function spelledOption({ js, key, waitedFor, ok, insp, selectPart, closePart }) {
  await closePart();
  const stood = await js(`document.querySelector('[data-json]').value`);
  const apply = async (text) => { await js(`(() => { const t = document.querySelector('[data-json]'); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input')); document.querySelector('[data-json-apply]').click(); document.querySelector('[data-view="anatomy"]').click(); const f = document.querySelector('[data-fold-all]'); if (f?.textContent === 'Expand all') f.click(); })()`); };
  const c = JSON.parse(stood), at = Object.keys(c.anatomy).find((k) => c.anatomy[k].kind === 'instance');
  c.anatomy[at] = { kind: 'instance', parent: c.anatomy[at].parent, name: 'Placed badge', component: 'Badge', with: { Tone: 'accent' } };
  await apply(JSON.stringify(c, null, 2));
  await selectPart('Placed badge');
  await js(`${insp('[data-picker="Tone"]')}.click()`);
  await waitedFor(`!!document.querySelector('.ce-picker__pop:popover-open [role=option]')`, { timeout: 3000 });
  const list = await js(`[...document.querySelectorAll('.ce-picker__pop:popover-open [role=option]')].map((o) => o.dataset.value + (o.getAttribute('aria-selected') === 'true' ? '*' : ''))`);
  ok(`an instance's option stored in another case is marked as the option it names (${list.join(', ')})`, list.filter((v) => /^accent/i.test(v)).join() === 'Accent*');
  await key('Escape');
  await closePart();
  await apply(stood);
}
