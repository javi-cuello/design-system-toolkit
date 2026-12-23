/* figma-fact:navigate-goes-to-top-level-only — a NAVIGATE reaction to a layer inside its own component is refused; a
   SCROLL_TO to the same layer is taken, with SCROLL_ANIMATE and not with DISSOLVE. Run by probe.mjs. */
export const code = `
const c = figma.createComponent(); page.appendChild(c); const [a, b] = ['a', 'b'].map((n) => { const f = figma.createFrame(); f.name = n; c.appendChild(f); return f; });
const go = async (navigation, type) => { try { await a.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: b.id, navigation, transition: type && { type, duration: 0.3, easing: { type: 'EASE_OUT' } }, preserveScrollPosition: false }] }]); return 'taken'; } catch (e) { return 'refused'; } };
return { navigate: await go('NAVIGATE', null), scroll: await go('SCROLL_TO', null), animate: await go('SCROLL_TO', 'SCROLL_ANIMATE'), dissolve: await go('SCROLL_TO', 'DISSOLVE') };`;

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  return { holds: s.navigate === 'refused' && s.scroll === 'taken' && s.animate === 'taken' && s.dissolve === 'refused', said: Object.entries(s).map(([k, v]) => `${k}: ${v}`).join('; ') };
}
