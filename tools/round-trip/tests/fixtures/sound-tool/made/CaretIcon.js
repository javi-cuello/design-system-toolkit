/* The Caret icon: its svg, hidden from assistive technology. */
const NS = 'http://www.w3.org/2000/svg';
export function caretIcon() {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of [['viewBox', '0 0 20 20'], ['fill', 'none'], ['aria-hidden', 'true']]) svg.setAttribute(k, v);
  const line = document.createElementNS(NS, 'path');
  for (const [k, v] of [['d', 'M8 5l5 5-5 5'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) line.setAttribute(k, v);
  svg.append(line);
  return svg;
}
