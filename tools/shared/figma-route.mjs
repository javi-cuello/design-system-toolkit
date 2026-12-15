// tools/shared/figma-route.mjs — the one owner of how a job reaches Figma (report 4067e459; toolkit-standard figma-standard
// names it): the Desktop Bridge, Figma's cloud through use_figma, or the REST API, chosen from what the job needs and what
// is healthy now, said in one line. The draws' rule (drawRoute, chooseRoute) moved here from to-figma.mjs unchanged
// (round-trip, 2026-12-14), which re-exports it.
//   figmaRoute(need, health, env) → { route, said?, refuse? }

/* The ruling (the person, 2026-12-11, superseding 2026-12-07's "bridge for drawings and cloud for imports only" and that
   morning's "cloud is backup"): no fixed rule; the route is chosen per job, by this file's owner, for the best of speed,
   reliability and capability. What that choice is today, and why:
   - a drawing goes by the Desktop Bridge first: faster per component and the route the stored readings were drawn on (a
     reading drawn on another route than today's is stale, eval.mjs figmaInputs, so switching routes costs a redraw);
   - the cloud takes over where the bridge is unfit for a cause of its own (chooseRoute, cause 'plugin', an import left
     unanswered included), since it shares none of it;
   - a run that must keep one route for its readings names it (TOOLKIT_DRAW_ROUTE=bridge or cloud), and is then never
     moved. */
/* The route a drawing goes by: the Desktop Bridge by default; Figma's cloud where TOOLKIT_DRAW_ROUTE=cloud asks for it. */
export const drawRoute = (env = process.env) => {
  const r = env.TOOLKIT_DRAW_ROUTE || 'bridge';
  if (r !== 'cloud' && r !== 'bridge') throw new Error(`refused: TOOLKIT_DRAW_ROUTE is bridge (the default) or cloud, not ${r}`);
  return r;
};
/* The route a run draws by once the bridge was probed (figma-audit/probe.mjs, its checks `health`): the one owner of the
   choice, for components and screens alike (the ruling above):
   a bridge unfit for a cause of its own (probe's cause 'plugin': no service, not connected, a plugin tab whose font load
   or imports hang, mode 1 to 5) falls back to the cloud, which shares none of it; a cause the cloud meets too (the library
   refusing an import, Figma's servers out of reach) or none said still refuses, as does a bridge asked for by name
   (TOOLKIT_DRAW_ROUTE=bridge). { route, said?, refuse? }: `said` is the run's line, said first. A run that falls back
   sets TOOLKIT_DRAW_ROUTE=cloud for itself and its children, so drawRoute agrees from then on. */
export const chooseRoute = (env = process.env, health = []) => {
  const asked = drawRoute(env);
  if (asked === 'cloud') return { route: 'cloud' };
  const bad = health.find((h) => !h.ok);
  if (!bad) return { route: 'bridge' };
  const unfit = `the bridge is not fit to draw (${bad.check}): ${bad.said}`;
  if (env.TOOLKIT_DRAW_ROUTE === 'bridge') return { route: 'bridge', refuse: true, said: `${unfit}; TOOLKIT_DRAW_ROUTE=bridge asks for the bridge alone, so nothing is drawn (unset it and the cloud draws as the backup)` };
  if (bad.cause !== 'plugin') return { route: 'bridge', refuse: true, said: `${unfit}; the cloud would meet it too: nothing drawn` };
  return { route: 'cloud', said: `${unfit}; drawn through Figma's cloud instead, the backup (a reading the bridge drew is stale on this route, routeMoved, so it is drawn again)` };
};

/* The probe's checks passed with a warning (probe.mjs `warn`: a fresh library import that never answered while the keys
   the file holds do), one line each. A warning is a check the bridge passed that a refusal once stopped (report
   5977a55f), so every consumer of the probe says it: a pass said silently would be the gate loosened unseen. */
export const warnings = (health = []) => health.filter((h) => h.ok && h.warn).map((h) => `the bridge's ${h.check} check, passed with a warning: ${h.said}`);

/* What each kind of job can go by, in the order tried (the plan's table, ~/Projects/temp/plans/figma-route.md):
   reading what is saved goes by REST first, fastest and with no app; what only a running app can answer (the
   publish state, change events) goes by the bridge alone; reading live, writing and importing go by the bridge, the
   cloud its backup where the bridge is unfit for a cause of its own, as a drawing does. */
export const NEEDS = {
  'read-saved': ['rest', 'bridge', 'cloud'],
  'read-live': ['bridge', 'cloud'],
  write: ['bridge', 'cloud'],
  import: ['bridge', 'cloud'],
  'publish-status': ['bridge'],
  draw: ['bridge', 'cloud'],
};

/* The route for a job: `need` one of NEEDS, `health` the bridge's probe (figma-audit/probe.mjs checks), `env` for an
   asked route. A drawing keeps chooseRoute's rule. Where the bridge is the only route and unfit, the job is refused,
   said why; where REST comes first it needs no probe. A job that goes by the bridge past a check passed with a warning
   says it (`said`, warnings), never silently. */
export function figmaRoute(need, health = [], env = process.env) {
  const ways = NEEDS[need];
  if (!ways) throw new Error(`refused: a Figma job's need is one of ${Object.keys(NEEDS).join(', ')}, not ${need}`);
  if (ways[0] === 'rest') return { route: 'rest' };
  const warned = (r) => (r.route === 'bridge' && !r.refuse && warnings(health).length ? { ...r, said: [r.said, ...warnings(health)].filter(Boolean).join('\n') } : r);
  if (!ways.includes('cloud')) {
    const bad = health.find((h) => !h.ok);
    return bad ? { route: 'bridge', refuse: true, said: `only the Desktop Bridge can answer this (${need}), and it is not fit (${bad.check}): ${bad.said}` } : warned({ route: 'bridge' });
  }
  return warned(chooseRoute(env, health));
}
