/*
 * tools/parity/hosts.mjs — how a project's pages are put on screen for the
 * probe, part of the design-to-code parity engine (README.md here; the method
 * is skills/design-code-parity).
 *
 * A host opens a page in a given tier, waits until THIS page has rendered and
 * stopped moving, and refuses one that did not take the tier or the args it
 * was asked for. Which host, and the facts it needs, are the project's: the
 * `parity.host` (and `parity.app`) block of its snapshot.config.json. How a
 * pseudo-state is held is `cdp.forceState`; what is read is `probe.mjs`.
 *
 *   storybook  one story per page: Storybook's own iframe, the tier and the
 *              frame size as globals, the args read back from its store
 *   app        the running product at a route, signed in, the tier as the
 *              colour scheme the browser reports
 *   fragments  many components in one page: each fetched from the site as a
 *              fragment, composed into sections, and served at the site's own
 *              origin so its stylesheets and fonts load as they do on the site
 */
import { navigate, viewport as setViewport, media } from '../shared/cdp.mjs';

/* A tier as every host stamps and reads it: a project names its tiers as it
   likes (`Dark`, `light`), and a page's `data-theme` is lower case. One rule,
   here, so a fragments page stamped `Dark` is not read as matching nothing. */
export const tierName = (tier) => String(tier).toLowerCase();
/* The tiers a project declares for each colour scheme: its context document's tokens.modes, `{ <collection>: {
   colorScheme: { light: <mode>, dark: <mode> } } }`, the setting the token build writes `prefers-color-scheme` from
   (build-tokens switchesOf). { tier name lower-cased: 'light' | 'dark' }; {} where it says none. */
export const schemesOf = (modes) => Object.fromEntries(Object.values(modes || {}).flatMap((m) => Object.entries((m && m.colorScheme) || {}).filter(([k, v]) => /^(light|dark)$/.test(k) && v).map(([k, v]) => [tierName(v), k])));
/* The colour scheme a tier is read in (code-standard rule 35: pinned, never the machine's): the one the project declares
   for it (`schemes`, schemesOf), else a tier named for one, else light, the scheme under which a token build's base tier
   stands (build-tokens writes another theme mode under its own `prefers-color-scheme`). A tier named by its look alone
   (`Night`, `Mode 1`, `White Theme`) said nothing the page could use: `Night` read as light, and one named for no scheme
   kept the machine's, so a Mac that turns dark at night read the dark tokens. */
export const schemeOf = (tier, schemes = {}) => schemes[tierName(tier)] || (/^(light|dark)$/.test(tierName(tier)) ? tierName(tier) : 'light');

/* Blank page around each batched section: see `open` in the fragments host. */
const SECTION_GAP = 16;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/*
 * The pictures the browser is loading, waited for until each answers, five
 * seconds at most (an image on a host that never answers fires neither load
 * nor error): true when every one answered, at the cap the addresses still loading. One rule for a
 * settle and for from-code's change of args in place of a reload, so the two
 * paths wait for the same pictures and fail alike.
 */
const IMAGES_ANSWERED = `(async () => {
    /* Only the pictures the browser is loading: a lazy image below its reach
       never starts, so waiting on it is waiting for the 5s cap — twice a
       render, on every screen that opens a page with a long list (51 such
       images on one home page, and the run six times slower for it). Chrome
       starts a lazy image up to 1250px below the fold on a fast connection
       (2500px on a slow one, which a local server never is: with 2500 the
       settle waited its cap on pictures Chrome had not started, and the run
       was 71 s again), so one past that is waited on only once a scroll
       brings it near (the settle after a drive sees it then). */
    const reach = innerHeight + 1250;
    /* Nor a lazy image that is not rendered at all: one inside a closed
       <dialog> or any display:none subtree has no box, Chrome never starts
       it, and its top reads 0 — inside the reach — so every settle waited
       the full cap on a contact sheet's graphic nobody had opened, and a
       site's run went from 20 s to 90 s (one project, 2026-10-13). */
    /* The reach runs both ways: Chrome's margin is a root margin round the
       viewport, so a lazy image far above a page scrolled down never starts
       either, and with only the bottom bound every composed page scrolled to
       a later section waited its cap on the graphics at its head, and failed
       (one project, 2026-12-01, every component of a full run). */
    const near = (r) => r.top < reach && r.bottom > -1250;
    const loading = (i) => !i.complete && (i.loading !== 'lazy' || (i.getClientRects().length > 0 && near(i.getBoundingClientRect())));
    const waited = [...document.images].filter(loading);
    return Promise.race([
      Promise.all(waited.map((i) =>
        new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))).then(() => true),
      // at the cap, the pictures still loading, by address, so the failure names them
      new Promise((r) => setTimeout(() => r(waited.filter((i) => !i.complete).map((i) => i.currentSrc || i.src)), 5000)),
    ]);
  })()`;
/* A read stopped because a wait for the page ran out (a font, a picture, an animation, a DOM still changing, a slot
   still coming): never measured past, and never taken for what the page draws. Its own type, so a caller records it as
   that read's error with its message, never as an element missing; `what` names what was being read. */
export class ReadStopped extends Error {
  constructor(what, why) { super(`${what}: ${why}, so the read stopped`); this.name = 'ReadStopped'; this.what = what; }
}

/* In the page: a story on screen given `args`, written where Storybook keeps them, then mounted anew at them (its forceRemount,
   as the toolbar's Remount does), so it draws once, as a reload of it would: an arg given in place leaves whatever the component
   takes only as it mounts (React's useState(open), defaultChecked) as the last mount had it. The render before is let end
   first: its afterEach, which runs on after Storybook says the story drew (a remount asked meanwhile makes Storybook
   reload the page, runtime StoryRender.teardown), and its wait for the animations it started, the phase `completing`, which
   isPending leaves out: it says the story drew after it, a word that would be taken for this one's. `ms` at most for
   each of the two waits; false where one ran out. */
export const giveArgs = async (p, args, ms) => {
  const r = p.currentRender, until = Date.now() + ms;
  while (r.isPending() || r.phase === 'completing') { if (Date.now() > until) return false; await new Promise((res) => setTimeout(res, 5)); }
  p.storyStoreValue.args.update(r.id, args);
  const drew = new Promise((res) => { const f = () => { p.channel.off('storyRendered', f); res(true); }; p.channel.on('storyRendered', f); setTimeout(() => { p.channel.off('storyRendered', f); res(false); }, ms); });
  p.channel.emit('forceRemount', { storyId: r.id });
  return drew;
};

/* The same, failing at the cap, naming what was waited for (`what`): a picture
   measured before it loads reads its box by machine speed. */
export async function imagesAnswered(tab, what) {
  const answered = await tab.evaluate(IMAGES_ANSWERED);
  if (answered !== true) {
    const still = Array.isArray(answered) ? answered : [];
    throw new ReadStopped(what, `a picture was still loading after 5 s${still.length ? ` (${still.slice(0, 3).join(', ')}${still.length > 3 ? `, ${still.length - 3} more` : ''})` : ''}`);
  }
}

/* The page's fonts loaded, five seconds at most. document.fonts.ready and its status wait on the document's load as
   well, which a picture in the page that never answers holds for good, so past the cap each font face is asked: one
   still loading stops the read; none, and the page's text is in its fonts whatever the document still waits on. */
export async function fontsAnswered(tab, what) {
  const { loading, failed } = await tab.evaluate(`Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 5000))]).then(() => { const of = (s) => [...new Set([...document.fonts].filter((f) => f.status === s).map((f) => f.family))]; return { loading: of('loading'), failed: of('error') }; })`);
  // (a face that failed to load is said beside it: the page then draws in a fallback the design never named)
  if (loading.length) throw new ReadStopped(what, `a font (${loading.join(', ')}) was still loading after 5 s${failed.length ? `, and ${failed.join(', ')} failed to load` : ''}`);
}

/* Every finite animation run to its end, a pointer state forced or a story shown (an endless one, a spinner's,
   aside, and one on a scroll or view timeline, which moves with scrolling, never with time, so never ends while the
   page stands: a popover's, 2026-12-08): one still running after 3 s fails the read, which would otherwise measure it
   mid-way, by machine speed, and the failure names it. `what` names what was being shown. A page that cannot be asked
   throws its own error, never a ReadStopped. */
const RUNNING = 'document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity && a.timeline === document.timeline)';
export async function settled(tab, what) {
  for (const end = Date.now() + 3000; !(await tab.evaluate(`${RUNNING}.length === 0`)); await sleep(100)) {
    if (Date.now() < end) continue;
    const names = await tab.evaluate(`${RUNNING}.map((a) => { const t = a.effect?.target; return (a.animationName || a.transitionProperty || a.id || 'an animation') + (t ? ' on ' + t.tagName.toLowerCase() + (t.classList[0] ? '.' + t.classList[0] : '') : ''); }).slice(0, 3).join(', ')`).catch(() => '');
    throw new ReadStopped(what, `an animation still ran after 3 s${names ? ` (${names})` : ''}`);
  }
}

/* The DOM under each of `selectors` quiet for 100 ms, three seconds at most: false at the cap. Where any of them
   matches nothing or is no selector, `body` whole: what cannot be found cannot be held apart from the rest. */
export const quietUnder = (tab, selectors) => tab.evaluate(`(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const found = ${JSON.stringify(selectors)}.map((q) => { try { return [...document.querySelectorAll(q)]; } catch { return []; } });
    const roots = found.some((f) => !f.length) ? [] : found.flat();
    return new Promise((resolve) => {
      let timer;
      const done = (still) => { observer.disconnect(); clearTimeout(cap); clearTimeout(timer); resolve(still); };
      const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => done(true), 100); });
      for (const root of roots.length ? roots : [document.body]) observer.observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
      timer = setTimeout(() => done(true), 100);
      const cap = setTimeout(() => done(false), 3000);
    });
  })()`);

/*
 * Wait for the page to stop changing, rather than measuring twice and hoping:
 * fonts (fontsAnswered), then images (imagesAnswered), each failing at its 5 s
 * cap, two frames, then the DOM under `root` quiet for 100ms (three seconds at
 * most). A story that re-rendered after the first pass read as "a measurement
 * did not repeat" on ninety variants, then four hundred.
 *
 * A DOM still changing at three seconds fails the settle, as a picture that
 * never answers does: either measured would read by machine speed. A `live`
 * page (the app host's, a running product's) can keep changing for good
 * elsewhere, a clock, a carousel, a live region: there only what is measured,
 * `targets` (selectors), must go quiet, and a live page whose targets are not
 * given fails as any other. Each failure is a ReadStopped.
 *
 * Whatever the page focused on its own is blurred, before and after, unless
 * `keepFocus`: a frontmost window draws the ring, so the same story measured a
 * 2px ring in one window and none in another.
 */
export async function settle(tab, { root = 'body', keepFocus = false, live = false, targets = null } = {}) {
  if (!keepFocus) await tab.evaluate('document.activeElement && document.activeElement.blur && document.activeElement.blur(); true').catch(() => {});
  await fontsAnswered(tab, 'the page');
  await imagesAnswered(tab, 'the page');
  if (!(await quietUnder(tab, [root]))) {
    if (!live || !(targets && targets.length)) throw new ReadStopped(`the page under ${root}`, 'it was still changing after 3 s');
    if (!(await quietUnder(tab, targets))) throw new ReadStopped(`what is measured (${targets.slice(0, 3).join(', ')}${targets.length > 3 ? ', …' : ''})`, 'it was still changing after 3 s');
  }
  /* And again once the page is still: a dialog that opened while it settled
     focused its close button after the first blur, in some runs and not
     others, and two runs measured its ring once and once not. */
  if (!keepFocus) await tab.evaluate('document.activeElement && document.activeElement.blur && document.activeElement.blur(); true').catch(() => {});
}

/* Poll `expression` until true; false when `tries` × 50ms run out, or at once
   when `stop` holds. */
async function until(tab, expression, tries, stop = 'false') {
  for (let i = 0; i < tries; i++) {
    await sleep(50);
    if (await tab.evaluate(expression).catch(() => false)) return true;
    if (await tab.evaluate(stop).catch(() => false)) return false;
  }
  return false;
}

/* What the page was doing when it did not render, so nobody has to guess. */
async function why(tab, url, kind) {
  const state = await tab.evaluate(`document.body.className + ' | ' + document.readyState + ' | ' + decodeURIComponent(location.search) + ' | ' + document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`).catch(() => 'no page');
  const trouble = tab.trouble.length ? tab.trouble.slice(0, 6).map((t) => `\n    ${t}`).join('') : '\n    (the browser reported no failed request, exception or console error)';
  return new Error(`${kind} did not render: ${url}\n    page state: ${state}${trouble}`);
}

/* A default as Storybook's table summarises it, written as code ('medium',
   true, 12), read back into the value it names. One that names no value to
   compare (null, undefined, an object, a function, a union) is no default. */
export function declaredValue(s) {
  let v;
  try { v = JSON.parse(String(s).replace(/^'([^']*)'$/, '"$1"')); } catch { return typeof s === 'string' && !/^[{[(]|=>|\|/.test(s) && s !== 'undefined' ? s : undefined; }
  return v === null || typeof v === 'object' ? undefined : v;
}

// an arg left undefined is unset (the component's own default), and one set to null (an option that is no icon) null,
// as Storybook spells them
const argsParam = (args) => Object.entries(args || {})
  .map(([k, v]) => `${k}:${v === undefined ? '!undefined' : v === null ? '!null' : typeof v === 'boolean' ? (v ? '!true' : '!false') : String(v)}`).join(';');

/**
 * Storybook. `base` is where the built Storybook is served; the tier global is
 * `paths.storybook.themeGlobal`, the frame-size global `parity.host.frameGlobal`.
 * A library built elsewhere may stamp no tier and read no frame: with no
 * `themeGlobal` it is opened as it renders, and its one tier is taken as said.
 */
export function storybook({ base, themeGlobal, frameGlobal }) {
  return {
    scope: null,
    base,
    async open(tab, { storyId, args, tier, frame, viewport, keepFocus }) {
      if (viewport) await setViewport(tab, viewport[0], viewport[1]);
      const globals = [themeGlobal && `${themeGlobal}:${tierName(tier)}`, frame && `${frameGlobal}:${frame}`].filter(Boolean).join(';');
      const url = `${base}/iframe.html?id=${storyId}${globals ? `&globals=${globals}` : ''}` +
        (Object.keys(args || {}).length ? `&args=${encodeURIComponent(argsParam(args))}` : '');
      tab.trouble.length = 0;
      await tab.send('Page.navigate', { url });
      /* THIS page, not the previous one: `Page.navigate` returns before the
         new document commits, and two variants of one story differ only in
         args and globals, so all three are compared — one by one, because
         Storybook appends `viewMode=story` once it has loaded. Then its own
         word that the story rendered, `sb-show-main`, rather than the first
         element under the root, which is there before the stylesheet is. A
         story gets fifteen seconds: every variant reloads the preview bundle. */
      const want = Object.fromEntries(['id', 'globals', 'args'].map((k) => [k, new URL(url).searchParams.get(k) ?? '']));
      const here = `(() => { const p = new URLSearchParams(location.search); return ['id', 'globals', 'args'].every((k) => (p.get(k) ?? '') === ${JSON.stringify(want)}[k]); })()`;
      // drawn in the story's root, or beside it in a portal (a modal, a menu): anything on screen but Storybook's own
      const drawn = `(!!document.querySelector('#storybook-root *') || [...document.body.children].some((n) => n.id !== 'storybook-root' && !/^(sb-|storybook-)/.test(n.id || '') && n.tagName !== 'SCRIPT' && n.getBoundingClientRect().height > 0))`;
      if (!await until(tab, `${here} && document.readyState !== 'loading' && document.body.classList.contains('sb-show-main') && ${drawn}`, 300)) throw await why(tab, url, 'story');
      await settle(tab, { root: '#storybook-root', keepFocus });
      /* An explicit stamp, with no default: unstamped means "follow the
         browser", which launch() starts light, and a run that accepts it
         measures light whichever tier was asked for. */
      const stamped = themeGlobal ? await tab.evaluate(`document.documentElement.getAttribute('data-theme')`) : tierName(tier);
      if (stamped !== tierName(tier)) throw new Error(`tier not applied: asked for ${tierName(tier)}, page says ${stamped === null ? 'nothing (it would follow the browser, which is light)' : stamped}`);
      /* Storybook drops a URL arg its story does not declare, silently, and
         renders the default: four components measured `Value=True` with an
         empty field, in green. What it applied is read back. */
      if (args && Object.keys(args).length) {
        const applied = await tab.evaluate(`JSON.stringify((window.__STORYBOOK_STORY_STORE__.args.argsByStoryId || {})[${JSON.stringify(storyId)}] || null)`);
        const got = applied ? JSON.parse(applied) : null;
        if (!got) throw new Error('could not read back the args Storybook applied');
        let missed = Object.entries(args).filter(([k, v]) => String(got[k]) !== String(v) && !(v == null && got[k] == null));
        /* Storybook also drops a URL arg whose declared type it cannot check a word against (a union whose
           values a docgen left as `custom`), though the story declares it and its control offers the value: such
           an arg is given through Storybook's channel, as its own controls give it, each to the option its
           control offers by that word, and read back the same way. */
        if (missed.length) {
          const retried = await tab.evaluate(`(async () => {
            const p = window.__STORYBOOK_PREVIEW__, r = p && p.currentRender;
            if (!r || !r.story || !p.channel) return null;
            const want = {};
            for (const [k, v] of ${JSON.stringify(missed)}) {
              const t = r.story.argTypes[k];
              if (!t) return null;
              want[k] = t.options && t.options.length ? t.options.find((o) => String(o) === String(v)) : v;
              if (want[k] === undefined && v != null) return null;
            }
            if (!await (${giveArgs})(p, want, 5000) || !document.body.classList.contains('sb-show-main')) return null;
            return JSON.stringify(p.storyStoreValue.args.get(r.id) || null);
          })()`);
          if (retried) { const now = JSON.parse(retried) || {}; missed = missed.filter(([k, v]) => String(now[k]) !== String(v) && !(v == null && now[k] == null)); }
          if (!missed.length) await settle(tab, { root: '#storybook-root', keepFocus });
        }
        // a refusal, not a failure to draw: the story did not take what it was given, which the caller reports as such
        if (missed.length) throw Object.assign(new Error(`arg(s) did not reach the story — declare them in the story's argTypes: ${missed.map(([k, v]) => `${k} asked ${JSON.stringify(v)}, got ${JSON.stringify(got[k])}`).join('; ')}`), { refused: true });
      }
    },
    /* The props the story declares, as it declares them: each arg's options, its control, the default
       the component states, and its type and whether it is required as the docgen read them from the
       source, beside the story's own starting args. The one reader of a story's controls.
       A default is Storybook's summary written as code ('medium', true, 12): read back into the value. */
    async api(tab) {
      const got = JSON.parse(await tab.evaluate(`(() => { const st = window.__STORYBOOK_PREVIEW__?.currentRender?.story;
        const valueOf = ${declaredValue.toString()};
        if (!st) return JSON.stringify({ error: document.querySelector('.sb-errordisplay_main')?.textContent?.trim().slice(0, 300) || 'no story is rendered' });
        return JSON.stringify({ args: st.initialArgs, argTypes: Object.fromEntries(Object.entries(st.argTypes).map(([k, v]) => [k, { options: v.options || null, control: v.control && (v.control.type || v.control), default: v.table && v.table.defaultValue ? valueOf(v.table.defaultValue.summary) : undefined, type: v.type ? v.type.name || null : null, summary: (v.table && v.table.type && v.table.type.summary) || (v.type && typeof v.type.value === 'string' ? v.type.value : null), element: [].concat(st.initialArgs[k] ?? []).some((x) => x && typeof x === 'object' && '$$typeof' in x), required: !!(v.type && v.type.required) }])) }); })()`));
      if (got.error) throw new Error(`the story's props could not be read: ${got.error}`);
      return got;
    },
  };
}

/**
 * The running product. `base` is the app's address; `parity.app` gives `shell`
 * (what is on screen once a page has drawn), `login` (where a refused session
 * lands) and `params`: a route token (`:project`) resolved from the app, the
 * first link on `page` whose href matches `pattern`, once per run — a mapping
 * is checked in and an id belongs to whichever database this machine has.
 *
 * `prefix` is for an app that carries its tenant in the address
 * (/acme/london/projects): where `page` lands, matched against `pattern`, is
 * the prefix every route is opened under — read once per run, for the same
 * reason a token is — except the routes in `except` (a sign-in page has no
 * tenant). A mapping keeps naming `/projects`; the tenant is the database's.
 * Links are matched against `params` with the prefix taken off.
 */
export function app({ base, shell, login, params = {}, prefix, schemes }) {
  const resolved = {}, resolving = {};
  let placed = null, placing = null;
  const tenant = async (tab) => {
    placing ??= (async () => {
      await tab.send('Page.navigate', { url: `${base}${prefix.page}` });
      for (let i = 0; i < 400 && placed === null; i++) {
        await sleep(50);
        placed = await tab.evaluate(`location.pathname.match(new RegExp(${JSON.stringify(prefix.pattern)}))?.[1] ?? null`).catch(() => null);
      }
      if (placed === null) throw new Error(`${prefix.page} in the running app did not land on an address matching ${prefix.pattern}`);
    })();
    await placing;
    return placed;
  };
  const under = (path) => prefix && !(prefix.except || []).some((e) => path === e || path.startsWith(`${e}/`) || path.startsWith(`${e}?`));
  const route = async (tab, path) => {
    const pre = under(path) ? await tenant(tab) : '';
    for (const [token, { page, pattern }] of Object.entries(params)) {
      if (!path.includes(token)) continue;
      if (!resolved[token]) {
        resolving[token] ??= (async () => {
          await tab.send('Page.navigate', { url: `${base}${pre}${page}` });
          for (let i = 0; i < 400 && !resolved[token]; i++) {
            await sleep(50);
            resolved[token] = await tab.evaluate(`(() => { const pre = ${JSON.stringify(pre)}; const m = [...document.querySelectorAll('a[href]')].map((x) => { const h = x.getAttribute('href'); return (pre && h.startsWith(pre + '/') ? h.slice(pre.length) : h).match(new RegExp(${JSON.stringify(pattern)})); }).find(Boolean); return m ? m[1] : null; })()`).catch(() => null);
          }
          if (!resolved[token]) throw new Error(`nothing on ${page} in the running app to resolve ${token} against`);
        })();
        await resolving[token];
      }
      path = path.replace(token, resolved[token]);
    }
    return pre + path;
  };
  return {
    scope: null,
    async open(tab, { route: wanted, tier, viewport, keepFocus, targets = null, scheme = schemeOf(tier, schemes) }) {
      if (viewport) await setViewport(tab, viewport[0], viewport[1]);
      await media(tab, { 'prefers-color-scheme': scheme });
      const path = await route(tab, wanted);
      const url = `${base}${path}`;
      tab.trouble.length = 0;
      await tab.send('Page.navigate', { url });
      /* A server render over a real database: thirty seconds. */
      /* The address with its query: `/?q=…` is a different page from `/`.
         Landing on the login page means a refused session only where the
         route asked is another page: the login frame's own route stopped at
         the first poll, before its document had loaded, in some runs. */
      const refused = login && path.split('?')[0] !== login ? login : null;
      if (!await until(tab, `location.pathname + location.search === ${JSON.stringify(path)} && document.readyState !== 'loading' && !!document.querySelector(${JSON.stringify(shell)})`, 600,
        refused ? `location.pathname === ${JSON.stringify(refused)}` : 'false')) {
        if (refused && await tab.evaluate('location.pathname').catch(() => '') === refused) throw new Error(`the app sent ${path} to ${login} — the session cookie was refused`);
        throw await why(tab, url, 'route');
      }
      // (a running product's page: what is measured, `targets`, goes quiet; a clock elsewhere in it may not)
      await settle(tab, { root: shell, keepFocus, live: true, targets });
      /* The scheme is emulated, so reading it back says nothing about the
         page: an app themed by a stamp (`data-theme`, from a cookie or its
         own default) measured one tier twice and reported two green (item 25
         of the 2026-10-02 review). A page that stamps a tier must stamp this
         one; a page that stamps none follows the scheme the run set. */
      const stamped = await tab.evaluate(`document.documentElement.getAttribute('data-theme')`);
      if (stamped !== null && stamped !== tierName(tier)) throw new Error(`tier not applied: asked for ${tierName(tier)}, the page stamps data-theme="${stamped}" whatever the colour scheme`);
    },
  };
}

/**
 * A site's own component fragments, many to a page. `base` is the site; the
 * fragment for a component is `url` with `{component}` filled and the args as
 * its query; `stylesheets` are linked by URL. The page is served at
 * `<base>/__parity/<n>`, so nothing is inlined or rewritten. The tier is
 * stamped on <html> as `data-theme` and read back.
 */
export function fragments({ base, url, stylesheets = [] }) {
  let n = 0;
  return {
    scope: (key) => `[data-parity="${key}"]`,
    async fragment(component, args = {}) {
      const query = new URLSearchParams(Object.entries(args).map(([k, v]) => [k, v === true ? '1' : String(v)]));
      const at = `${base}${url.replace('{component}', component)}`;
      const res = await fetch(`${at}${at.includes('?') ? '&' : '?'}${query}`.replace(/[?&]$/, ''));
      if (!res.ok) throw new Error(`${at}: ${res.status}`);
      return res.text();
    },
    // sections: [{ key, html, width }] — a width in px, or none to hug. Each
    // sits in SECTION_GAP of its own so a ring or an outer shadow drawn past a
    // component's box lands on blank page, not on its neighbour.
    async open(tab, sections, { tier: asked, viewport }) {
      const tier = tierName(asked);
      const body = sections.map((s) => `<section data-parity="${s.key}" style="box-sizing:content-box;padding:${SECTION_GAP}px;display:flow-root;inline-size:${s.width ? `${s.width}px` : 'max-content'}">${s.html}</section>`).join('\n');
      const html = `<!doctype html><html data-theme="${tier}"><head><meta charset="utf-8">${stylesheets.map((h) => `<link rel="stylesheet" href="${h}">`).join('')}</head><body style="margin:0">${body}</body></html>`;
      await setViewport(tab, viewport[0], viewport[1]);
      await navigate(tab, `${base}/__parity/${++n}`, { html, timeout: 40_000 });
      await settle(tab);
      const stamped = await tab.evaluate(`document.documentElement.getAttribute('data-theme')`);
      if (stamped !== tier) throw new Error(`tier not applied: asked for ${tier}, the page rendered ${stamped}`);
    },
  };
}

/*
 * A page driven into the state its frame draws, as a person would get it
 * there and with the page's own scripts reacting: what was typed (`fill`,
 * selector → value), then what was pressed (`click`, one selector or several
 * in order, by script; `hover` and `press`, by the real pointer), then where it was scrolled to (`scroll`, px or 'end'; the window,
 * or the box that scrolls `scroller` where the page keeps its content in a
 * panel). A selector
 * that matches nothing is refused: a click that never happened measures the
 * rest state and passes. Focus is the run's (`cdp.forceState`), as a
 * component's is. Then settled as its page is: `live` and its `targets` are
 * the caller's, who knows the host (an app's route is live, a story is not).
 */
export async function drive(tab, { fill, click, hover, press, scroll, scroller } = {}, { live = false, targets = null } = {}) {
  const run = async (expr) => {
    const missed = await tab.evaluate(expr);
    if (missed) throw new Error(`the page state's selector matched nothing: ${missed}`);
  };
  for (const [selector, value] of Object.entries(fill || {})) {
    await run(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return ${JSON.stringify(selector)}; el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event('input', { bubbles: true })); return null; })()`);
  }
  for (const selector of click === undefined ? [] : [].concat(click)) {
    await run(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return ${JSON.stringify(selector)}; el.click(); return null; })()`);
    await sleep(150);
  }
  /* A pointer over an element (`hover`), or pressed on it (`press`), as real input: what a script's
     click cannot reach, a tooltip opened by the pointer or a menu that listens for the press. */
  const point = async (selector) => {
    const p = await tab.evaluate(`(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n) return null; const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    if (!p) throw new Error(`the page state's selector matched nothing: ${selector}`);
    await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
    return p;
  };
  for (const selector of hover === undefined ? [] : [].concat(hover)) { await point(selector); await sleep(150); }
  for (const selector of press === undefined ? [] : [].concat(press)) {
    const [x, y] = await point(selector);
    for (const type of ['mousePressed', 'mouseReleased']) await tab.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await sleep(150);
  }
  if (scroll !== undefined) {
    /* The window, or the box that scrolls where the page keeps its content in
       a panel: `scroller` and the nearest ancestor of it that can scroll. */
    await tab.evaluate(`(() => {
      let box = ${JSON.stringify(scroller || null)} && document.querySelector(${JSON.stringify(scroller || '')});
      while (box && !(/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight)) box = box.parentElement;
      const to = ${scroll === 'end' ? '(box || document.documentElement).scrollHeight' : Number(scroll)};
      if (box) { box.scrollTop = to; box.dispatchEvent(new Event('scroll')); } else { scrollTo(0, to); dispatchEvent(new Event('scroll')); }
      return true;
    })()`);
    await sleep(150);
  }
  if (fill || click !== undefined || hover !== undefined || press !== undefined || scroll !== undefined) await settle(tab, { keepFocus: true, live, targets });
}

/** The host a project's `parity.host.kind` names, given its facts. */
export function host(kind, facts) {
  const make = { storybook, app, fragments }[kind];
  if (!make) throw new Error(`parity: no host "${kind}" (storybook, app, fragments)`);
  return make(facts);
}
