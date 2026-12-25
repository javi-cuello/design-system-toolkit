// The toolkit's own sample library (sample/, written by hand) as a project of a made-up projects root, for the editor's
// suite run with no library (test-editor.mjs --fixtures): `root`, a folder of the run's own, gets one project, `sample`.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TWIN_KEY = '5d0c1e' + '0'.repeat(34);
export function writeSample(root) {
  const home = join(root, 'sample', 'figma-design-system');
  cpSync(fileURLToPath(new URL('./sample', import.meta.url)), join(home, 'snapshot'), { recursive: true });
  // a second Tag, as a store files two of one name (store.cjs foldersOf, a suffix of its key): this run's copy only, so the
  // sample the code tools read keeps one
  const tag = JSON.parse(readFileSync(join(home, 'snapshot', 'components', 'tag', 'contract.json'), 'utf8'));
  mkdirSync(join(home, 'snapshot', 'components', `tag-${TWIN_KEY.slice(0, 6)}`));
  writeFileSync(join(home, 'snapshot', 'components', `tag-${TWIN_KEY.slice(0, 6)}`, 'contract.json'), JSON.stringify({ ...tag, figma: { ...tag.figma, key: TWIN_KEY, id: '1:71' }, props: { ...tag.props, label: { ...tag.props.label, default: 'Twin' } } }));
  const block = (tag, v) => '```json ' + tag + '\n' + JSON.stringify(v, null, 2) + '\n```\n';
  writeFileSync(join(home, 'design-system-context.md'), '# Sample\n\n' + block('snapshot-routing', { files: { library: { key: 'SAMPLEKEY000000', id: 'fsample', roles: ['components', 'tokens'] } } }) + '\n' + block('audit-settings', { libraries: { SAMPLEKEY000000: {} } }));
}
