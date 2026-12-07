'use strict';
/*
 * A Figma REST call that Figma rate-limits (429): one rule for every caller.
 *
 * Figma's rate-limits page: a 429 carries Retry-After, in seconds, "typically a
 * minute"; reports of days on a low-tier seat. So a wait is taken only when the
 * header is a whole number of seconds and no longer than `longest`; one that is
 * missing, unreadable (-5, 0x10, an HTTP date: Figma sends seconds) or longer is
 * said, with how long and which limit, and never waited or guessed.
 * 2026-11-30: a snapshot's last read was refused with 429 after 31 parts had been
 * written.
 */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const refused = (what, why) => Object.assign(new Error(`Figma answered 429${what ? ` reading ${what}` : ''}: rate limited; ${why}`), { status: 429 });

/* The ms to wait before sending a 429'd call again (its Retry-After and half a
   second), or, when it is not to be waited, the error that says why. `what`
   names what was being read. */
function pause(r, { longest = 120, what = '' } = {}) {
  const get = (k) => (r.headers && r.headers.get ? r.headers.get(k) : null);
  const h = String(get('retry-after') ?? '').trim();
  if (!h) return refused(what, 'Figma gave no Retry-After');
  if (!/^\d+$/.test(h)) return refused(what, `an unreadable Retry-After (${h})`);
  const after = Number(h);
  if (after <= longest) return after * 1000 + 500;
  return refused(what, `Figma asks for ${after > 5400 ? `${Math.round(after / 3600)} h` : `${Math.ceil(after / 60)} min`} before the next call (${get('x-figma-rate-limit-type') || 'rate'} limit)`);
}

/* `send()` (a fetch) sent again after each 429's Retry-After, at most `tries`
   times more; the 429's unread body is cancelled first, so its connection is let
   go. Any other answer is returned as it is. */
// (each wait up to three seconds longer, spread: runs refused together, sharing one person's limit, would otherwise
// all ask again in the same second and be refused again, 2026-12-07)
const spreadMs = () => Math.floor(Math.random() * 3000);
async function limited(send, { tries = 3, longest = 120, sleep = wait, what = '', spread = spreadMs } = {}) {
  for (let i = 0; ; i++) {
    const r = await send();
    if (r.status !== 429) return r;
    if (r.body && typeof r.body.cancel === 'function') await r.body.cancel().catch(() => {});
    const ms = pause(r, { longest, what });
    if (ms instanceof Error) throw ms;
    if (i >= tries) throw refused(what, `still after ${tries} wait${tries === 1 ? '' : 's'}`);
    await sleep(ms + spread());
  }
}

module.exports = { limited, pause };
