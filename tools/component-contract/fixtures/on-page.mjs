// A case of a suite that needs a page: one tab of the toolkit's browser.
import fs from 'node:fs';
import { findChrome, launch, newPage, attach } from '../../shared/cdp.mjs';
import { ok } from './cases.mjs';

// `run` handed a tab of the one browser, closed when it is done; with no browser here the suite fails, saying what it was for
export const onPage = async (what, run) => {
  if (!fs.existsSync(findChrome())) return ok(`Chrome is here to ${what} (none found: install Chrome, the toolkit's one browser)`, false);
  const browser = await launch({});
  try { const tab = await attach(await newPage(browser.endpoint)); await run(tab); tab.close(); } finally { await browser.close(); }
};
