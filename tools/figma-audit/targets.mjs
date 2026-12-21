// The components a session audit was asked for (bin/audit --target), kept out of stages.mjs, which Audit lite inlines.
/**
 * A session audit's arguments with its `--target <component>` flags taken out, one per component, by its exact name in
 * Figma (report 73db974e: only a whole-file scan could be asked for, so a three-component audit was a hand-written script).
 */
export function targetsOf(args) {
  const rest = [], targets = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--target') { rest.push(args[i]); continue; }
    const name = args[++i];
    if (!name || name.startsWith('--')) throw new Error('--target takes a component\'s name in Figma, once per component');
    if (!targets.includes(name)) targets.push(name);
  }
  return { rest, targets };
}
/** The registry a targeted run walks: the components stage alone, taken before any stage's facts are read, since the others read the whole file for theirs. */
export const registryFor = (registry, targets) => (targets.length ? { ...registry, stages: registry.stages.filter((s) => s.id === 'components') } : registry);
/** The targets a scan did not reach: a name no component has, which would otherwise read as a clean one. */
export const unreached = (targets, scan) => targets.filter((t) => !scan.audited.some((e) => e.set === t));
/** What a components scan may close by its silence: nothing where it was partial, and nothing on named targets even where they are every component the file has. */
export const reachOf = (targets, scan) => (targets.length || !scan.measures ? { full: false, exhaustive: false } : {});
