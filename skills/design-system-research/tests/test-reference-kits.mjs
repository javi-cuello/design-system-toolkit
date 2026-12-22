import assert from 'node:assert/strict';
import { folderId, listKits } from '../scripts/reference-kits.mjs';

const res = (status, body) => async () => ({ ok: status === 200, status, json: async () => body });
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log(`ok - ${name}`); };

await t('a folder link or its number gives the folder number', () => {
  assert.equal(folderId('https://www.figma.com/files/folder/0'), '0');
  assert.equal(folderId('123'), '123');
  assert.equal(folderId(''), null);
});
await t('the folder\'s files come back as key and name, every one', async () => {
  const out = await listKits({ folder: '1', token: 't', fetchImpl: res(200, { files: [{ key: 'a', name: 'Kit A', x: 1 }, { key: 'b', name: 'Kit B' }] }) });
  assert.deepEqual(out.kits, [{ key: 'a', name: 'Kit A' }, { key: 'b', name: 'Kit B' }]);
});
await t('a token short of folders:read is said as that, never as an empty folder', async () => {
  const out = await listKits({ folder: '1', token: 't', fetchImpl: res(403, { status: 403, err: 'Invalid scope: [...]. This endpoint requires the folders:read scope.' }) });
  assert.equal(out.kits, undefined);
  assert.match(out.error, /folders:read/);
});
await t('no folder named is an error, not a run over nothing', async () => {
  const out = await listKits({ folder: null, token: 't', fetchImpl: res(200, { files: [] }) });
  assert.match(out.error, /no folder/);
});
console.log(`${n} of 4`);
