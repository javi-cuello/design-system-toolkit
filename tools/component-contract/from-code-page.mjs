/* What from-code.mjs asks of a page: its elements walked, and each one's size read. Reached through from-code.mjs only. */
import { outlineDrawn } from '../shared/outline.mjs';
import { gridCellSource } from '../shared/page-place.mjs';
import { stackingChainSource, paintsOver } from '../shared/paint-order.mjs';
import { weightName, insetStrokeSource, sideStrokesSource } from '../parity/values.mjs';
import { figmaNameProperty, figmaModesProperty, figmaWithProperty, quarter } from './to-code.mjs';
import { siblingOrderSource, stackedFirst, childOrder, spillingParts, clipsOverflow, liftsAloneSource, placeFromCss, layoutFromCss, sizeFromCss, shrinkFromCss } from './rules.mjs';
import { opensPlaced, nameInside, cssOrderOf, cellOf, keptPlace, scrollBoxOf, fixedIn, glyphsDrawn, ownLayer, wordsAsDrawn, standInAttrs, wordNodes, runsAsDrawn, borderSides, stackOf, turnOf, ownBoxOf, boxOpacity, laidOutOf, laidOutRect, stackedAs, placedBoxOf, layerShown, shownState, aroundGone, markFill, glyphless, alignedOf, wordsRect, MARK_FIELDS, paintedClear, glyphBox, fillsBox, listWrapper, repeatId, afterRing, childrenMeet, statedName, PLACE_CSS, farEdge, centredEdges, edgesOf, SIZING_CSS, WORD_CSS, sizingOn, roomTaken, rootSaysWidth, varWidthOn } from './from-code-boxes.mjs';
import { once, cornerOf, elementOfLayer, cornersOf, ownWords, bareCursor, listSpacingSource, entryInk, shadowOnlyRings, shadowDrops, lineCap, centreRing, outsideRing, flagsTakenBy, flagsInside, HTML_BOOLEAN, boxSelector, scrollSelector, flowSelector, scrollsAs } from './from-code-looks.mjs';
import { namedSetsSource, textTypeSource, unsaidSource, namesRead } from './from-code-type.mjs';
import { htmlNames, attributesOf } from '../shared/web-names.mjs';
import { stateModesSource } from './from-code-props.mjs';
import { paddingOf, shareOf, designHugsOn, unplacedLength, stretchedLength, boxPadding, turnedBack, insetPadding, endPull, INSET_PROPS } from './from-code-parts.mjs';
import { spilledBoxes, placedSpills, drawsPastSource, flowOf, seeThrough } from './from-code-figma.mjs';
import { namedAt, layerNamesOf, unturn, unplacedIn, outOfFlowIn, statedCentre, autoSized, saysFit } from './from-code-places.mjs';

// the elements a person types words into: HTML gives a placeholder to those and no other
const ENTRY_TAGS = htmlNames().names.filter((el) => attributesOf(el).includes('placeholder'));

/* ---- the stages of main, each cut out whole ---- */

/* The one text the design draws in a box (`drawn`: its anatomy at these props), by id; none, or several, null: which of
   them the words are is not said. Tested by test-from-code.mjs. */
const soleText = (drawn, box) => { const held = Object.entries(drawn || {}).filter(([, e]) => e && e.parent === box && e.kind === 'text'); return held.length === 1 ? held[0][0] : null; };

/* The walk of the page at one combination (main's read): every part it finds under the root, with what each computes,
   read by one function sent into the page, whose text must stay self-contained. */
export function walkPage({
  call, figmaContract, others, partClass, partModifiers, iconClass, marks, shownSel, zeroShown, swapSel,
  ownRoots, named, designNames, L, rootAt, drawnHere, entryIds, modeKeys, stateKeyed, glyphs }) {
      return call(L.tab, ([sel, others, rootRe, container, named, partRe, modRe, iconRe, cornerSrc, WEIGHT, strokeSrc, marks, climb, shownSel, swapSel, sidesSrc, elementOfLayerSrc, entryIds, modeKeys, unturnSrc, opensPlacedSrc, nameInsideSrc, designNames, cssOrderSrc, cornersSrc, glyphsDrawnSrc, ownLayerSrc, textTypeSrc, wordsSrc, paddingSrc, stackSrc, siblingOrderSrc, liftsSrc, turnSrc, ringsSrc, ownBoxSrc, flowSrc, layerShownSrc, markFillSrc, zeroShown, seeThroughSrc, glyphlessSrc, alignedSrc, wordsRectSrc, MARK_FIELDS, [paintedClearSrc, outlineDrawnSrc, glyphBoxSrc, fillsBoxSrc, listWrapperSrc, repeatIdSrc, afterRingSrc, listSpacingSrc], childrenMeetSrc, strokeShapesSrc, mapped, stateModesSrc, stateKeys, ownRoots, [figmaNamePropertySrc, statedNameSrc, figmaModesPropertySrc, figmaWithPropertySrc], [flagsTakenSrc, HTML_FLAGS], ENTRY]) => {
        const corner = new Function(`return ${cornerSrc}`)(), [corners, unsaidOf, entryInk, ownWords, bareCursor, marksBare, namedSets] = new Function(`return ${cornersSrc}`)(), bareSeen = new Map();
        const atState = stateKeys ? new Function(`return ${stateModesSrc}`)()(stateKeys.keys) : null;
        const [shadowOnlyRings, shadowDrops] = new Function(`return ${ringsSrc}`)(), [ownBox, boxOpacity, laidOut, laidOutRect, placedBox] = new Function(`return ${ownBoxSrc}`)(), childrenMeet = new Function(`return ${childrenMeetSrc}`)(), [lineCap, centreRing, outsideRing] = new Function(`return ${strokeShapesSrc}`)();
        const insetStroke = new Function(`return ${strokeSrc}`)();
        const sideStrokes = new Function(`return ${sidesSrc}`)(), [paddingOf, borderSides] = new Function(`return ${paddingSrc}`)(), flowOf = new Function(`return ${flowSrc}`)();
        // a colour that paints nothing: fully transparent, whatever its channels
        const clear = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
        let root = document.querySelector(sel); if (!root) return null;
        const holder = document.querySelector(container);
        // up to the story's top unless the mapping names the root: that is the root, not a wrapper a story puts around it
        if (climb) while (root.parentElement && root.parentElement !== holder && root.parentElement !== document.body) root = root.parentElement;
        // the shallowest layer an element plays names it; a deeper one on the same element is its own words (a label written straight into its box)
        const elementOfLayer = new Function(`return ${elementOfLayerSrc}`)();
        const opensPlaced = new Function(`return ${opensPlacedSrc}`)();
        // (the name a sheet states for a part at the forced pointer state, its own custom property: statedName)
        const nameProperty = new Function(`return ${figmaNamePropertySrc}`)(), statedNameOf = new Function(`return ${statedNameSrc}`)();
        // (the modes of keys the token build declares nothing under, stated at the forced state as the part's own custom
        // property, to-code figmaModesProperty: URL search parameters in one CSS string)
        const modesProperty = new Function('figmaNameProperty', `return ${figmaModesPropertySrc}`)(nameProperty);
        // (the props a pointer state gives a placed component drawn once, stated at the forced state as its own custom
        // property, to-code figmaWithProperty: URL search parameters by Figma's names in one CSS string)
        const withProperty = new Function('figmaNameProperty', `return ${figmaWithPropertySrc}`)(nameProperty);
        const nameInside = new Function(`return ${nameInsideSrc}`)(), [flagsTakenBy, flagsInside] = new Function(`return ${flagsTakenSrc}`)(), glyphsDrawn = new Function(`return ${glyphsDrawnSrc}`)(), ownLayer = new Function(`return ${ownLayerSrc}`)(), [layerShown, shownState, aroundGone] = new Function(`return ${layerShownSrc}`)(), markFill = new Function(`return ${markFillSrc}`)(), paintedClear = new Function(`return ${paintedClearSrc}`)(), outlineDrawn = new Function(`return ${outlineDrawnSrc}`)(), glyphBox = new Function(`return ${glyphBoxSrc}`)(), fillsBox = new Function(`return ${fillsBoxSrc}`)(), listWrapper = new Function(`return ${listWrapperSrc}`)(), repeatId = new Function(`return ${repeatIdSrc}`)(), afterRing = new Function(`return ${afterRingSrc}`)(), listSpacing = new Function(`return ${listSpacingSrc}`)(); const seeThrough = new Function(`return ${seeThroughSrc}`)(), glyphless = new Function(`return ${glyphlessSrc}`)(), alignedOf = new Function(`return ${alignedSrc}`)();
        for (const [s, id, kind] of named) { const [n, words] = elementOfLayer(document.querySelector(s), id, kind, rootRe, others); if (!n) continue; if (words) { if (!n.hasAttribute('data-figma-text')) n.setAttribute('data-figma-text', id); continue; } if (!n.hasAttribute('data-figma-id')) n.setAttribute('data-figma-id', id); else if (!n.hasAttribute('data-figma-text')) n.setAttribute('data-figma-text', id); }
        const out = [], seen = {};
        // (an id taken: read already, or a layer the mapping places, so a repeat's number never lands on it: repeatId)
        const taken = (x) => !!seen[x] || named.some((y) => y[1] === x);
        const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
        const [wordsOf, wordNodes, runsOf, standInAttrs] = new Function(`return ${wordsSrc}`)(), wordsAsDrawn = (n, s) => wordsOf(n, s, wordNodes), runsAsDrawn = (n, s) => runsOf(n, s, (x) => getComputedStyle(x).color, wordsOf, wordNodes), textType = new Function(`return ${textTypeSrc}`)(), typeOf = (n, s) => textType(n, s, WEIGHT);
        // (a text's runs, each with its type and its link where one of them differs from the text's own; else its colours alone)
        const typedRuns = (n, s, own) => {
          const runs = runsAsDrawn(n, s); if (!runs) return runs;
          const more = runs.map((r) => { const x = [...n.children].find((c) => c.getAttribute('data-run') === r.run); return { type: typeOf(x, getComputedStyle(x)), href: x.localName === 'a' ? x.getAttribute('href') : null }; });
          return more.some((m) => m.href || JSON.stringify(m.type) !== JSON.stringify(own)) ? runs.map((r, i) => ({ ...r, ...more[i] })) : runs;
        };
        // (a part's id: its part class, else its own tag as written, never a name the design might use: an <svg> is `svg`,
        // never `icon`, which would pair it with a design layer of that name by a guess)
        const slot = (n) => { if (partRe) for (const c of n.classList) { const x = c.match(new RegExp(partRe)); if (x && !(modRe && new RegExp(modRe).test(x[1]))) return x[1]; } return n.tagName.toLowerCase(); };
        // where code placed a box over its parent, and, where it sits at its parent's centre on an axis (inset 50% and a
        // translate back, a spinner over a button), that it is centred there, as Figma's constraint says it
        const placed = (n) => {
          // (each where it is laid out, laidOutRect: a host that draws no box at its children's; none laid out, no point)
          const pr = laidOutRect(turnOf(n, getComputedStyle).frame, getComputedStyle, laidOut), r = laidOutRect(n, getComputedStyle, laidOut);
          if (!pr || !r) return {};
          // (a box as wide as its parent fills it on that axis, which says nothing of centring)
          const mid = (a, b, c, d) => Math.abs((a + b / 2) - (c + d / 2)) < 0.75 && Math.abs(b - d) >= 0.75;
          const h = mid(r.left, r.width, pr.left, pr.width), v = mid(r.top, r.height, pr.top, pr.height);
          return { absolute: { x: px(r.left - pr.left), y: px(r.top - pr.top) }, ...((h || v) && { centredAt: { horizontal: h, vertical: v } }) };
        };
        // a CSS order counts where the browser lays it out: the part's own parent box, a flex or grid one
        // a mirror, said as `scale: -1 1` or a transform's matrix (scaleX(-1)): x horizontal, y vertical
        const mirrored = (s) => {
          const sc = String(s.scale || 'none').trim().split(/\s+/).map(Number);
          if (sc.length && !isNaN(sc[0])) { const [x, y = x] = sc; if (x < 0 && y > 0) return 'x'; if (y < 0 && x > 0) return 'y'; }
          const m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''); if (!m) return null;
          const [a, b, c, d] = m[1].split(',').map(Number);
          return a * d - b * c < 0 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6 ? (a < 0 ? 'x' : 'y') : null;
        };
        const turnOf = new Function(`return ${turnSrc}`)();
        const [, , , spilledBoxes, spillingParts, clipsOverflow, placedSpills, drawsPast] = new Function(`return ${siblingOrderSrc}`)();
        const [cssOrderOf, cellOf, keptPlace, scrollBoxOf, fixedIn, scrollsAs, stackedAs, gridCell] = new Function(`return ${cssOrderSrc}`)(), keptAt = (n, parent, order, inside) => (inside && parent === inside ? keptPlace(n, inside, order, getComputedStyle, laidOut, cssOrderOf) : null), [stackOf, paint] = new Function(`return ${stackSrc}`)(), liftsAlone = new Function(`return ${liftsSrc}`)(), placedBy = (n, parent) => { const o = cssOrderOf(n, parent, getComputedStyle, laidOut), st = parent != null ? stackOf(n, getComputedStyle, liftsAlone, laidOut, paint) : {}, r = parent != null && laidOutRect(n, getComputedStyle, laidOut); const cell = cellOf(n, parent, getComputedStyle, laidOut, gridCell); return { ...(o != null && { cssOrder: o }), ...(cell && { cell }), ...(parent != null ? fixedSaid(n) : windowSaid(n)), ...(parent != null && shrinkOf(n)), ...(Object.keys(st).length && { stack: st }), ...(r && { rect: [r.left, r.top, r.right, r.bottom] }) }; };
        // (a part fixed to the frame it is in, else why it is none of the frame's: fixedIn, of the box it renders at)
        const fixedSaid = (n) => { const tn = turnOf(n, getComputedStyle), b = tn.flow !== n ? tn.flow : laidOut(n, getComputedStyle)[0]; if (!b || getComputedStyle(b).position !== 'fixed') return {}; const why = fixedIn(b, tn.frame, getComputedStyle); return why ? { unfixed: why } : { position: 'fixed' }; };
        // (the outermost part is in no frame to be fixed to)
        const windowSaid = (n) => { const b = laidOut(n, getComputedStyle)[0]; return b && getComputedStyle(b).position === 'fixed' ? { unfixed: '`position: fixed`: held to the window it is shown in; the contract has no word for it' } : {}; };
        // (how far a flex item in the flow gives way, as computed, of the box its parent lays out: read in readSizes)
        const shrinkOf = (n) => { const tn = turnOf(n, getComputedStyle), b = tn.flow !== n ? tn.flow : laidOut(n, getComputedStyle)[0]; if (!b || /^(absolute|fixed)$/.test(getComputedStyle(b).position)) return {}; let up = b.parentElement; while (up && getComputedStyle(up).display === 'contents') up = up.parentElement; return up && /flex/.test(getComputedStyle(up).display) ? { shrink: +getComputedStyle(b).flexShrink } : {}; };
        // (what a box holds, its own box for what scrolls seen through, scrollBoxOf, and a row group the markup writes round a
        // table's own rows, to-code rowGroupsOf: no part, and drawn as no box)
        const heldBy = (n, all) => { const b = scrollBoxOf(n, getComputedStyle), through = (c) => (c === b || (c.hasAttribute && c.hasAttribute('data-rows')) ? [...c[all]].flatMap(through) : [c]); return [...n[all]].flatMap(through); };
        const walk = (n, parent, order, inside = false) => {
          // a turn's wrapper is no part, nor the cell written round a placed component (to-code cellOf): what it holds is the
          // part, in its place among its siblings
          // (one hidden, a pointer state's copy's the sheet hides at its wrapper, holds nothing drawn)
          if (n.hasAttribute('data-turn') || n.hasAttribute('data-cell')) { if (n.firstElementChild && getComputedStyle(n).display !== 'none') walk(n.firstElementChild, parent, order, inside); return; }
          // (as is a list's item that is there for the list alone, its one child read in its place: listWrapper)
          if (parent != null && listWrapper(n, getComputedStyle(n), clear)) { if (getComputedStyle(n).display !== 'none') walk(n.firstElementChild, parent, order, inside); return; }
          const s = getComputedStyle(n), node = n, style = s;
          // not drawn: hidden, or a native control MUI keeps for its behaviour at no opacity (a switch's input); a layer
          // the mapping names at no opacity is drawn and see-through (a loading button's label keeps its width)
          if (s.display === 'none' || s.visibility === 'hidden' || (+s.opacity === 0 && !n.hasAttribute('data-figma-id'))) return;
          // inside a placed component, only a layer the mapping names is this one's (an override the contract keeps there);
          // the rest is that component's own, read in its own audit
          // (`inside`: the placed instance's id) a layer the mapping names under that instance; another component's root
          // there is that one's, never searched (one level deep); a mapped element the mapping places elsewhere is not this one's
          if (inside && !String(n.getAttribute('data-figma-id') || '').startsWith(`${inside}/`)) { if (isRoot(n)) return; let i = 0; for (const c of n.children) walk(c, parent, i++, inside); return; }
          const tag = n.tagName.toLowerCase();
          // an element the mapping states is a Figma layer takes that layer's id; else its place and its part's name
          let id = parent == null ? 'root' : n.getAttribute('data-figma-id') || `${parent === 'root' ? '' : `${parent}/`}${slot(n)}`;
          // a text entry: its words are its value, else its placeholder, and it is the design's text for whichever it shows
          const entryEl = ENTRY.includes(tag) && !/^(checkbox|radio|range|file|color|button|submit|reset|hidden|image)$/.test(n.type);
          if (entryEl && entryIds && parent != null) id = n.value ? entryIds[1] : entryIds[0];
          const counted = id;
          seen[id] = (seen[id] || 0) + 1; id = repeatId(id, seen[id], taken); if (id !== counted) seen[id] = (seen[id] || 0) + 1;
          // its own words, as drawn: a thin space is a character (MUI's required mark is "\u2009*", two text nodes)
          // (white space as the element draws it: a code block keeps its newlines and indents, from-code wordsAsDrawn)
          const plain = (t) => t.replace(/[ \n\t\r]+/g, ' ');
          const text = entryEl ? plain(n.value || standInAttrs(n).placeholder || '').trim() : wordsAsDrawn(n, s);
          // a box whose only content is its words is a text, unless the mapping says its words are a layer of their own
          // the element a slot's stand-in landed in is the slot, what the caller puts there its content, not its parts
          const filled = marks.find(([m, , own]) => (m != null && text === m) || (own && !inside && n.getAttribute('data-slot') === own));
          // an icon is an svg, or the mark to-markup leaves for the project to draw one in (an empty element naming it, data-icon)
          // a placed component's slot this one fills (to-markup marks its slots, data-slot): a slot, what is put in it read
          const fills = inside && n.getAttribute('data-slot');
          // (or a box that only wraps one svg and names it, an icon component's host around its inlined glyph: glyphBox)
          const boxGlyph = glyphBox(n, (named.find((x) => x[1] === n.getAttribute('data-figma-id')) || [])[2] || null);
          // (an empty element the mapping names as a text layer is that text, holding no words: its style and box read as
          // a text's, only its words left unsaid, as a text property with no default draws it: derive's text-default gap)
          // (its words held per pointer state in spans of their own, to-markup's data-words, the one drawn empty: that text too)
          const wordless = !text && [...n.children].every((x) => x.hasAttribute('data-words') && (!x.textContent.trim() || !x.getClientRects().length)) && named.some((y) => y[2] === 'text' && y[1] === n.getAttribute('data-figma-id'));
          // (a text entry the design draws as a box holding its words is that box, its words a text of their own in it)
          const entryBox = entryEl && !!text && named.find((y) => y[1] === id && y[2] === 'container');
          const kind = filled || fills ? 'slot' : tag === 'video' ? 'container' : tag === 'svg' || boxGlyph || (n.hasAttribute('data-icon') && !n.children.length && !n.textContent.trim()) ? 'graphic' : wordless ? 'text' : text && [...n.children].every((x) => x.hasAttribute('data-words') || x.hasAttribute('data-paragraph') || x.hasAttribute('data-run')) && (entryEl ? !entryBox : !n.hasAttribute('data-figma-text')) ? 'text' : 'container';
          // the design's own name for a layer whose name its id does not give back, where the markup carries it (to-markup's data-figma-name)
          // (inside a placed component, the design's for the layer the mapping places there: nameInside)
          // (at a pointer state, the name the sheet states there over the attribute, which no pointer state changes: statedName)
          const markupName = (n.getAttribute('data-figma-id') != null ? statedNameOf(s.getPropertyValue(nameProperty(n.getAttribute('data-figma-id')))) : null) ?? n.getAttribute('data-figma-name');
          const figmaName = nameInside(inside, n.getAttribute('data-figma-id'), markupName, designNames);
          // (a name the design gives that the markup does not carry is borrowed: said, so the reading tags it)
          // (as nameBorrowed says it, node side: the page gets nameInside's source only)
          const nameBorrowed = !!inside && (figmaName ?? null) !== (nameInside(inside, n.getAttribute('data-figma-id'), markupName, null) ?? null);
          // (one the mapping places outside them, its markup naming it not: the design's, declared)
          const nameMapped = !inside && figmaName != null && markupName == null;
          // a variable mode it sets, under the attribute the token build writes it as (to-markup writes it so)
          // (the root's, where a custom element hosts the control and carries the root's hooks, its host's: only the host the
          // root's own selector names as its parent (`ds-button > button`), never a wrapper around it, a story's decorator or
          // a component placing this one, nor further up, where a page's own theme attribute is no mode the component sets)
          const hostSel = /^(.*\S)\s*>\s*[^>]+$/.exec(sel || '');
          const host = parent == null && hostSel && n.parentElement && n.parentElement.tagName.includes('-') && (() => { try { return n.parentElement.matches(hostSel[1]); } catch { return false; } })() ? n.parentElement : null;
          const attrModes = Object.fromEntries(modeKeys.map((k) => [k, n.getAttribute(`data-${k}`) || (host && host.getAttribute(`data-${k}`))]).filter(([, v]) => v));
          // (at a pointer state that sets modes, as its computed values say them, read on the element the sheet writes
          // them on, its attributes' modes, the host's included, the ones it starts from: stateModes)
          const modesUnsaid = [];
          const modes = atState && id in stateKeys.expect ? atState(n, attrModes, stateKeys.expect[id], modesUnsaid) : { ...attrModes };
          // (and, there, those the sheet states instead, to-code pointerModesOf `stated`: a key it leaves out is taken away)
          const statedModes = atState && (stateKeys.stated || {})[id] ? statedNameOf(s.getPropertyValue(modesProperty(id))) : null;
          if (statedModes != null) { const o = Object.fromEntries(new URLSearchParams(statedModes)); for (const k of stateKeys.stated[id]) { if (o[k] != null) modes[k] = o[k]; else delete modes[k]; } }
          const e = { id, kind, ...(parent != null && { parent, order }), ...placedBy(n, parent), ...(figmaName && { name: figmaName }), ...(nameBorrowed && { nameBorrowed: { inside, at: n.getAttribute('data-figma-id'), markup: n.getAttribute('data-figma-name') } }), ...(nameMapped && { nameMapped }), ...(!inside && n.hasAttribute('data-words-of') && { wordsOf: n.getAttribute('data-words-of') }), ...(n.getAttribute('aria-hidden') === 'true' && { unspoken: true }), ...(+s.opacity < 1 && { opacity: +(+s.opacity).toFixed(3) }), ...((mirrors.get(n) || mirrored(s)) && { flip: mirrors.get(n) || mirrored(s) }), ...(turned.get(n) && { rotation: turned.get(n) }), ...(Object.keys(modes).length && { modes }), ...(filled && { content: `{${filled[1]}}` }), ...(fills && { content: `{${fills}}` }), ...((k) => k != null && { order: k, keepOrder: true })(keptAt(n, parent, order, inside)) };
          // another library's instance the markup drew open (to-markup's data-component, data-key, data-with): its component,
          // its key and the props it is given, read back as the instance it is (foreignAsInstance)
          if (modesUnsaid.length) e.unsaid = modesUnsaid;
          // (a mark's modes that are a layer's inside its drawing, each key's layer said beside them: to-markup markSays'
          // data-modes-in, put back there by modesInside)
          if (n.getAttribute('data-modes-in')) e.modesIn = n.getAttribute('data-modes-in');
          if (n.getAttribute('data-component')) { e.foreign = n.getAttribute('data-component'); if (n.getAttribute('data-key')) e.foreignKey = n.getAttribute('data-key'); const w = givenBy(n, e); if (w) e.foreignWith = w; }
          // the box it renders at, kept beside the reading (never in it: it moves with content), for sizes the design states
          // (a host that draws no box, display: contents, renders at the boxes laid out in its place, laidOutRect; none, no box)
          { const r = laidOutRect(n, getComputedStyle, laidOut); if (r) e.box = [px(r.width), px(r.height)]; }
          // a slot holding only words: its text styles kept aside, for where the design draws a text there
          if (filled && filled[0] != null && !n.children.length) e.asText = { color: s.color, type: typeOf(n, s), textAlign: s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign };
          n.setAttribute('data-contract-id', id);
          // a part turned a quarter: its wrapper, which its parent lays out, read for its sizes on the parent's axes (turnOf)
          const tn = turnOf(n, getComputedStyle);
          if (tn.turned) tn.wrap.setAttribute('data-contract-turn', id); else if (tn.flow !== n) tn.wrap.setAttribute('data-contract-cell', id);
          // and its box's parent, for its own declarations read beside its parent's (a size is the two together)
          const up = (x) => { const P = turnOf(n, getComputedStyle).up; if (P) P.setAttribute('data-contract-up', `${P.getAttribute('data-contract-up') || ''} ${x}`.trim()); };
          up(id);
          // another component of the library, drawn inside this one (a chip's avatar): an instance of it, its
          // inside the other component's business; named by the library's own class (MuiAvatar-root)
          const other = parent != null && rootRe && [...n.classList, n.tagName.toLowerCase()].map((c) => (c.match(new RegExp(rootRe)) || [])[1]).find((x) => x && others[x]);
          // another component's root, by the same test: a class the instance pattern matches and a component of the library names
          function isRoot(el) { return !!rootRe && [...el.classList, el.tagName.toLowerCase()].some((c) => { const x = (c.match(new RegExp(rootRe)) || [])[1]; return x && others[x]; }); }
          // named by the component it places where the mapping names it not (a layer the mapping states keeps its id: a
          // boolean's part, showMenuContextMenu, is no contextMenu)
          if (other && !n.hasAttribute('data-figma-id')) { seen[counted]--; id = `${parent === 'root' ? '' : `${parent}/`}${other[0].toLowerCase()}${other.slice(1).replace(/-(.)/g, (_, c) => c.toUpperCase())}`; seen[id] = (seen[id] || 0) + 1; { const base = id; id = repeatId(id, seen[id], taken); if (id !== base) seen[id] = (seen[id] || 0) + 1; } }
          // (its size as computed, a length only: `auto`, an inline box's or one not laid out, is no size, never 0)
          if (other) {
            n.setAttribute('data-contract-id', id); up(id);
            out.push({ id, kind: 'instance', parent, order, ...placedBy(n, parent), ...((mirrors.get(n) || mirrored(s)) && { flip: mirrors.get(n) || mirrored(s) }), ...(turned.get(n) && { rotation: turned.get(n) }), ...(Object.keys(modes).length && { modes }), ...((k) => k != null && { order: k, keepOrder: true })(keptAt(n, parent, order, inside)), ...(figmaName && { name: figmaName }), ...(nameMapped && { nameMapped }), component: others[other], ...(/px$/.test(s.width) && { width: px(s.width) }), ...(/px$/.test(s.height) && { height: px(s.height) }), ...((r) => r && { box: [px(r.width), px(r.height)] })(laidOutRect(n, getComputedStyle, laidOut)), ...(n.querySelector('img') && { image: true }),
              // placed by code at a point over its parent (a loading button's spinner over the content), as a box is
              ...((s.position === 'absolute' || (s.position === 'fixed' && fixedSaid(n).position)) && !tn.turned && placed(n)),
              // what its own markup says of its props (data-size="xs", disabled), and its icons' names, for the props it is drawn at
              // (and a control inside it that is its own, not another instance's, saying it is disabled: an icon button
              // whose host wraps the <button> that carries it)
              slug: other, attrs: standInAttrs(n),
              // (the props the sheet states it is given at the forced state, over what its markup says, which no pointer
              // state changes: to-code pointerRestyledOf)
              ...((w) => w != null && { statedWith: w })(statedNameOf(s.getPropertyValue(withProperty(n.getAttribute('data-figma-id') ?? id)))),
              ...((own) => ({ takes: flagsTakenBy(n, own, HTML_FLAGS), inner: flagsInside(n, own, HTML_FLAGS) }))([...n.querySelectorAll('button, input, select, textarea, fieldset, details, dialog')].filter((m) => { for (let up = m; up && up !== n; up = up.parentElement) if (isRoot(up)) return false; return true; })),
              innerDisabled: !n.hasAttribute('disabled') && [...n.querySelectorAll('button[disabled], input[disabled], select[disabled], textarea[disabled], fieldset[disabled]')].some((m) => { for (let up = m.parentElement; up && up !== n; up = up.parentElement) if (isRoot(up)) return false; return true; }),
              // its words, in the order it shows them: each element's own text, where it is drawn
              // each boolean that shows a layer: whether that layer is drawn in it, found where its own mapping places it
              // (not one of another instance nested in it, and drawn: layerShown, at 0 too where its design draws it at 0)
              // (unknown, null, where each such layer is unseen only as a box around it is not drawn: one this component
              // hides inside the instance, a checkbox's box and value taken away whole, says nothing of the boolean)
              shown: Object.fromEntries(Object.entries(shownSel[other] || {}).map(([p, [q, around]]) => {
                const seen = (m) => layerShown(m.getClientRects().length, getComputedStyle(m), (zeroShown[other] || []).includes(p));
                const mine = (sel) => [...n.querySelectorAll(sel)].filter((m) => ownLayer(m, n, sel, isRoot));
                const ms = mine(q);
                // (a box not drawn: computed display none, the hidden attribute's too unless CSS draws it again; a display: contents
                // wrapper has no box of its own and hides nothing)
                const boxedOut = (m) => { for (let up = m.parentElement; up && up !== n; up = up.parentElement) if (getComputedStyle(up).display === 'none') return true; return false; };
                return [p, shownState(ms.map((m) => [seen(m), boxedOut(m)]), aroundGone(around, id, mapped, (q2) => !!document.querySelector(q2)))];
              })),
              // (its own root's included; none hidden, read to screen readers only, or of another instance nested in it; each with
              // whether it is aria-hidden: wordsDrawn)
              texts: [n, ...n.querySelectorAll('*')].filter((t) => {
                // (words drawn one block per paragraph, to-markup's data-paragraph, are their text's: one text, never one per block)
                if (t.hasAttribute('data-paragraph') || !t.getClientRects().length || ![...t.childNodes].some((c) => (c.nodeType === 3 && c.textContent.trim()) || (c.nodeType === 1 && c.hasAttribute('data-paragraph') && c.textContent.trim()))) return false;
                const cs = getComputedStyle(t), r = t.getBoundingClientRect();
                if (cs.visibility === 'hidden' || +cs.opacity === 0 || r.width <= 1 || r.height <= 1) return false;
                for (let up = t === n ? null : t; up && up !== n; up = up.parentElement) if (isRoot(up)) return false;
                return true;
              }).map((t) => [wordsAsDrawn(t, getComputedStyle(t)), !!t.closest('[aria-hidden="true"]')]),
              // its icons' names, all and by the swapped layer each is drawn in
              ...glyphsDrawn(n, swapSel[other], iconRe, isRoot, ownLayer) });
            // its own styling over its component's root (a toggle's fill on its toggle item), folded back where it is that root's
            // (ownStyling); drawn over its parent where it paints, as a box is
            // (no arc: its component's drawing; an outline is its own stroke where this component writes it (css.mjs draws an
            // outside or centred stroke as one), kept only so, from-code-paint.mjs by INSTANCE_CSS, never a ring of a box of its own, ::after)
            // (off the box it draws: a host that draws none, display: contents, draws it through its control, where to-code
            // writes this component's override on it, `> button`)
            // (all read off the box it draws, ownBoxOf, decided once the walk is done: whether its one child is a layer read as
            // its own part is known only then, as the reads after the walk see it, boxAt)
            // (or the box its own mapping names its root under its host, ownRoots: a fieldset a custom element draws on)
            // (or the box its own mapping names its root under its host, ownRoots: a fieldset a custom element draws on), chosen
            // once, placedBoxOf, and recorded for the reads after the walk, which find its declarations on it (boxAt, styledAt)
            // (its opacity as a box's: kept only where this component's own rule writes it, from-code-paint.mjs by INSTANCE_CSS)
            { const ie = out[out.length - 1]; afterWalk.push(() => { const pb = placedBox(n, getComputedStyle, ownRoots && ownRoots[other], ownBox, boxOpacity), bx = pb.box, op = pb.opacity; if (pb.at) ie.boxAt = pb.at; if (pb.flow) ie.flowAt = pb.flow; if (pb.unread) ie.rootUnread = pb.unread;
            if (op < 1) ie.opacity = +op.toFixed(3); else ie.opaque = true;
            // (whether its own children can be drawn over one another as laid out: stackLikeDesign reads it)
            if (childrenMeet(bx, getComputedStyle)) ie.overlap = true;
            // (and what of its own spills past it, as its parts out of the flow: spilledBoxes; its box clipping by any value too)
            { const sp = placedSpills(bx, getComputedStyle, spillingParts, clipsOverflow); if (sp.length) ie.spill = sp; if (clipsOverflow(getComputedStyle(bx).overflow)) ie.clipped = true; }
            boxStyling(ie, bx); if (!ie.border && !(ie.outline && !ie.outline.auto) && !(ie.ownOutline && !ie.ownOutline.auto)) ie.strokeless = true; { const cs = getComputedStyle(bx); if (clear(cs.backgroundColor) && cs.backgroundImage === 'none') ie.fillless = true; if (shadowOnlyRings(cs.boxShadow)) ie.shadowless = true; if (cs.overflow === 'visible' && drawsPast(bx, getComputedStyle, clipsOverflow)) ie.clipless = true; else if (cs.overflow === 'visible') ie.openBox = true; if (cs.mixBlendMode === 'normal') ie.blendless = true; } if (ie.radius === undefined && !ie.radiusUnread && !pb.unread && getComputedStyle(bx).display !== 'contents') ie.squared = true; delete ie.arc; delete ie.clipBox; delete ie.mixBlend; { const o = ie.ownOutline || (ie.outline && !ie.outline.after ? ie.outline : null); delete ie.outline; delete ie.ownOutline; if (o) ie.ownOutline = o; } if (ie.background) { let a = bx.parentElement; while (a && !ie.under) { const bg = getComputedStyle(a).backgroundColor; if (!clear(bg)) ie.under = bg; a = a.parentElement; } } }); }
            // the layers the mapping names inside it, where the mapping names it too, at any depth of placing (opensPlaced; an
            // unmapped one's code id, avatar2, is not yet the design's, avatar_2, so its overrides could not be told apart)
            // (each at its place among the component's own drawn children, which this reading does not all read)
            // (nothing shown inside it, no element and no words, nor a mark its own box draws: from-code-run says `hidesAll` by it; an <svg> has no innerText, and its words are elements, seen by the second test)
            if (!n.hasAttribute('data-icon') && !(n.innerText || '').trim() && ![...n.querySelectorAll('*')].some((x) => x.checkVisibility({ visibilityProperty: true }))) out[out.length - 1].nothingIn = true;
            if (opensPlaced(inside, id, n.hasAttribute('data-figma-id'))) { let i = 0; for (const c of heldBy(n, 'children')) { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue; walk(c, id, i++, id); } }
            return; }
          // an icon set's name for it, where its markup says it (data-icon) or its class carries one (lucide-circle-x), as Figma's swap names it
          // a vector the markup draws as an SVG of its own paths (to-markup's svg data-vector, rules.mjs vectorAsSvg): its
          // paths, its fill and its stroke as the sheet gives them to the path, read in from-code-paint.mjs (`x.vectorSvg`); no icon's colour
          if (kind === 'graphic' && tag === 'svg' && n.hasAttribute('data-vector')) { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); e.vectorSvg = { paths: [...n.querySelectorAll(':scope > path')].map((x) => x.getAttribute('d') || ''), fill: s.fill, stroke: s.stroke, width: s.strokeWidth, cap: s.strokeLinecap, dash: s.strokeDasharray, join: s.strokeLinejoin, miter: s.strokeMiterlimit }; }
          else if (kind === 'graphic') { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); e.icon = s.color; if (tag !== 'svg') { e.mark = true; if (n.querySelector('svg')) e.svgInside = true; } const set = iconRe && [...n.classList].map((c) => c.match(new RegExp(iconRe))).find(Boolean); if (n.getAttribute('data-icon')) e.asset = n.getAttribute('data-icon'); else if (set) e.asset = set[1]; else if (boxGlyph) e.asset = boxGlyph; if (n.getAttribute('data-icon-size')) e.iconSize = n.getAttribute('data-icon-size'); if (n.getAttribute('data-key')) e.markKey = n.getAttribute('data-key'); if (boxGlyph && n.children[0].hasAttribute('data-own-icon')) e.ownIcon = true; const w = givenBy(n, e); if (w) e.markWith = w; }
          else if (kind === 'text') { if (entryEl && !n.value) { e.color = entryInk(n, getComputedStyle); e.placeheld = true; } else if (s.backgroundClip === 'text' && s.backgroundImage !== 'none') { const r = n.getBoundingClientRect(); e.color = s.backgroundColor; e.textPaint = { image: s.backgroundImage, size: s.backgroundSize, repeat: s.backgroundRepeat, w: r.width, h: r.height }; } else e.color = s.color; e.type = typeOf(n, s); e.textAlign = s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign; { const va = alignedOf(n, s); if (va) e.verticalAlign = va; } e.content = text; { const href = n.localName === 'a' && n.getAttribute('href'); if (href) e.hyperlink = { type: 'URL', value: href }; } { const runs = !entryEl && typedRuns(n, s, e.type); if (runs) e.colorRanges = runs; } }
          // an icon mark, a placed component drawn as the empty element to-markup leaves for it (one the store does not hold),
          // is a box to-code styles as the instance's own: its stroke, corners and clipping read as a box's, its fill
          // staying the glyph's colour (above)
          // (a fill of its own, its box painted, where no mask cuts a glyph out of it: a placed component's own fill, a
          // navigation bar's surface, which to-code writes as a box's, never the glyph's colour, which it keeps only where
          // something inside draws one: glyphless)
          // (and its layout, the room about the glyph a component the library does not hold keeps in its frame, which to-code
          // writes on the mark as a box's)
          // (its box computing no clip, `openBox`: whose rule says so is asked after the walk, as for an instance)
          if (kind === 'graphic' && e.mark) { const own = {}; boxStyling(own); for (const k of MARK_FIELDS) if (own[k] !== undefined) e[k] = own[k]; if (s.overflow === 'visible') e.openBox = true;
            // (a glyph box whose svg covers it whole: its layout places nothing, fillsBox)
            if (boxGlyph && e.layout && fillsBox(n.getBoundingClientRect(), n.children[0].getBoundingClientRect())) delete e.layout;
            const fill = markFill(s, seeThrough); if (fill) { e.background = fill; if (glyphless(n.children.length, n.textContent, ['::before', '::after'].map((p) => getComputedStyle(n, p).content))) delete e.icon; } }
          // a box inside a placed component the page paints clear: marked, so readCleared reads it cleared where that
          // component's part has a fill (to-code's background none there), never a fill merely unread
          if (paintedClear(inside, kind, e.mark, e.background, s, clear)) e.fillless = true;
          // its blurs, on any kind css.mjs writes them on but a placed component, whose own sheet's they are: filter and
          // backdrop-filter, read back in from-code-paint.mjs (blurLayers)
          if (kind !== 'instance' && s.filter && s.filter !== 'none') e.filterCss = s.filter;
          // (a text's glyph shadow, an ancestor's too: text-shadow is inherited)
          if (kind === 'text' && s.textShadow && s.textShadow !== 'none') e.textShadow = s.textShadow;
          if (kind !== 'instance' && s.backdropFilter && s.backdropFilter !== 'none') e.backdropCss = s.backdropFilter;
          if (kind === 'container' || kind === 'text' || kind === 'slot') {
            boxStyling(e);
            // (a text's background clipped to its glyphs is its fills, read as its colour above: no box fill of its own)
            if (e.textPaint) { delete e.background; delete e.paint; }
            // a box no flex lays out, or one with nothing to hug, has a size of its own (a switch's thumb, an avatar's image)
            if (kind === 'container' && (!n.children.length || !/flex/.test(s.display))) { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); }
            // placed by code at a point inside its parent (a thumb over its track): where, so a drawing can place it so
            if (parent != null && (s.position === 'absolute' || e.position === 'fixed') && !tn.turned) Object.assign(e, placed(n));
          }
          // a box's own styling as the contract says it: its layout, fill, corners, stroke, clipping and shadow, read off
          // its computed style (a container's, a text's, a slot's; and a placed instance's own, what it sets over its
          // component's root, which derive's ownStyling folds back where it is that root's)
          // (`at`: the element whose box it is, the walked one's own unless said: a placed instance's control, below)
          function sharesColumns(n) {
            const sub = (x) => /grid/.test(getComputedStyle(x).display) && /^subgrid/.test(getComputedStyle(x).gridTemplateColumns);
            return heldBy(n, 'children').flatMap((x) => laidOut(x, getComputedStyle)).some(sub) ? 'column' : sub(n) ? 'row' : null;
          }
          function boxStyling(e, at = null) {
            const n = at || node, s = at ? getComputedStyle(at) : style;
            // (what lays out what it holds, and scrolls it: its box for what scrolls where that is one, else itself; marked
            // for what is read after the walk, turnOf and layoutAt)
            const sb = scrollBoxOf(n, getComputedStyle), sbs = sb && getComputedStyle(sb), l = sb && sbs.display !== 'contents' ? sbs : s;
            // (a row group written round its rows is seen through the same way, as such a box drawn as none is)
            for (const g of [...n.children, ...(sb ? sb.children : [])]) if (g.hasAttribute('data-rows')) g.setAttribute('data-contract-scroll', id);
            if (sb) { sb.setAttribute('data-contract-scroll', id); if (l === sbs) e.scrollBox = true; }
            // (its own element's scroll may be the browser's, a textarea's: whose it is, ownClips)
            { const d = scrollsAs(l); if (d) { e.overflowDirection = d; if (l === s) e.scrollAsked = true; } }
            if (/flex/.test(l.display)) {
              const A = { 'flex-start': 'start', 'flow-start': 'start', start: 'start', normal: 'start', center: 'center', 'flex-end': 'end', 'flow-end': 'end', end: 'end', 'space-between': 'space-between', stretch: 'stretch' };
              e.layout = { ...flowOf(l, px), align: A[l.justifyContent] || l.justifyContent, crossAlign: A[l.alignItems] || l.alignItems };
            }
            // a table laid out as to-code columnsOf writes it, a grid whose rows take their columns from it: the box whose
            // rows do is a column of them, and such a row a row of cells, as the design's frames are (sharesColumns)
            else if (/grid/.test(l.display) && sharesColumns(n)) {
              const A = { normal: 'start', stretch: 'start', 'flex-start': 'start', 'flex-end': 'end', legacy: 'stretch' }, word = (v) => A[v] || v, column = sharesColumns(n) === 'column', g = (v) => (v === 'normal' ? 0 : px(v));
              e.layout = { direction: column ? 'column' : 'row', gap: g(column ? l.rowGap : l.columnGap), align: word(column ? l.alignContent : l.justifyContent), crossAlign: word(column ? l.justifyItems : l.alignItems) };
              e.columns = column ? 'column' : 'row';
            }
            // a grid (css.mjs: Figma's grid layout), never a text's blocks of paragraphs (css.mjs's grid of them, whose row gap
            // is the text's paragraph spacing): its gaps as computed (normal is 0px in a grid, css-gaps-1 §2.1), its tracks
            // read in from-code-run.mjs from the sheet as written (rules.mjs gridFromSheet), never the browser's resolved list, which holds
            // implicit tracks too (css-grid-1 §7.2.6)
            else if (/grid/.test(l.display) && e.kind !== 'text' && !n.querySelector(':scope > [data-paragraph]')) {
              const g = (v) => (v === 'normal' ? 0 : px(v));
              e.layout = { direction: 'grid', grid: { columnGap: g(l.columnGap), rowGap: g(l.rowGap) } };
            }
            // a block box of this component's: a column where its boxes stand one under the other, as far apart each, else why
            // not, said (stackedAs; a placed component's own is its component's to say)
            else if (e.kind === 'container') {
              const st = stackedAs(l === sbs ? sb : n, l, heldBy(n, 'childNodes'), getComputedStyle, laidOut);
              if (st && st.why) (e.unsaid || (e.unsaid = [])).push(`\`display: ${l.display}\`: ${st.why}; how it lays out what it holds is not read`);
              else if (st) e.layout = { direction: 'column', gap: st.gap, align: 'start', crossAlign: 'start' };
            }
            // (start and end by its direction: right to left, the start is the right, paddingOf)
            const pad = paddingOf(l, px);
            // (one on a box no flex or grid lays out is its own, as css.mjs writes a frame's with no auto layout: ownPaddingRead)
            if (Object.values(pad).some(Boolean)) { if (e.layout) e.layout.padding = pad; else e.padding = pad; }
            // (its direction, which side is its start: its padding's and its border's, read in from-code-paint.mjs, at the tokens)
            if (s.direction === 'rtl') e.rtl = true;
            if (!clear(s.backgroundColor)) e.background = s.backgroundColor;
            // its background's layers above the colour (a gradient, a colour laid over another): read back as Figma's fills in from-code-paint.mjs
            if (s.backgroundImage && s.backgroundImage !== 'none') { const r = n.getBoundingClientRect(); e.paint = { image: s.backgroundImage, size: s.backgroundSize, repeat: s.backgroundRepeat, w: r.width, h: r.height }; }
            { const r = n.getBoundingClientRect(); Object.assign(e, corners([s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius], r.width, r.height, corner)); }
            // an arc drawn as a mask (css.mjs): a conic sweep from the top, back to Figma's angle from the x axis, and a
            // radial cut's ratio as its inner radius
            { const m = String(s.maskImage || s.webkitMaskImage || '').replace(/rgba?\([^)]*\)/g, 'C');
              const c = m.match(/conic-gradient\((?:from (-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)deg,\s*)?C (-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)deg/);
              if (c) { const turn = (a) => +((((a % 360) + 360) % 360).toFixed(2)), from = +(c[1] || 0), r = m.match(/radial-gradient\([^,]*,\s*C ([\d.]+)%/);
                e.arc = { start: turn(from - 90), end: +(turn(from - 90) + +c[2]).toFixed(2), inner: r ? +(+r[1] / 100).toFixed(4) : 0 }; } }
            // a vector's own outline drawn as the box's clip (css.mjs, rules.mjs pathsToCss), read back in from-code-paint.mjs as its paths
            // (where the box is one the markup draws a vector as: empty, hidden from readers; rules.mjs pathsOfBox)
            // (or as a mask of an SVG of its paths, where no one clip says them: rules.mjs pathsToMask)
            if (/^path\(/.test(String(s.clipPath || '')) || /^url\("data:image\/svg\+xml,/.test(String(s.maskImage || ''))) e.clipBox = { clipPath: s.clipPath, maskImage: s.maskImage, width: px(s.width), height: px(s.height), ariaHidden: n.getAttribute('aria-hidden') === 'true', children: n.children.length, text: n.textContent, icon: n.hasAttribute('data-icon') };
            // its blend (css.mjs mix-blend-mode), read back in from-code-paint.mjs in Figma's spelling
            if (s.mixBlendMode && s.mixBlendMode !== 'normal') e.mixBlend = s.mixBlendMode;
            if (s.isolation === 'isolate') e.isolation = s.isolation;
            // a focus ring drawn as the box's outline (taking no room): read, and drawn in from-code-paint.mjs as the layer the design has;
            // the browser's own, style auto, is painted too, at any width (outlineDrawn), so it is read as the ring it draws
            { const o = outlineDrawn(s, n); if (o) e[o.dashed ? 'ownOutline' : 'outline'] = { color: s.outlineColor, ...o, ...(() => { const r = n.getBoundingClientRect(), c = corner(s.borderTopLeftRadius, r.width, r.height); return { radius: c.radius, full: !!c.full }; })() }; }
            // or as the outline of a box of its own over this one (::after, to-code's ring where this box keeps its corners):
            // read the same way, its corners that box's, its offset from this box's edge (that box stands `d` inside it), and how
            // far the outline stands past that box's own edge, which its corner grows by (`grow`: to-code's ringBox draws a ring
            // whose corner is no more than its clearance on a box at the ring's own edge, the outline inside it)
            // (beside its own outline too: then that outline is the box's own stroke, as css.mjs draws one outside, centred or dashed)
            let afterRead = false;
            { const o = afterRing(s, getComputedStyle(n, '::after'), n.getBoundingClientRect(), corner, outlineDrawn); if (o) { if (e.outline) e.ownOutline = e.outline; e.outline = o; afterRead = true; } }
            // a ::after drawing a conic ring (css.mjs, an angular gradient stroke: rules.mjs angularRingCss): what
            // angularRingRead takes back to the stroke, in from-code-paint.mjs
            { const f = getComputedStyle(n, '::after');
              if (f.content && f.content !== 'none' && /conic-gradient/.test(f.backgroundImage) && /^exclude(, exclude)*$/.test(f.maskComposite)) e.conicRing = { image: f.backgroundImage, left: parseFloat(f.left), padLeft: parseFloat(f.paddingLeft), padTop: parseFloat(f.paddingTop), transform: f.transform, w: parseFloat(s.width), h: parseFloat(s.height) }; }
            // a ::before over the whole box drawing a shadow under a blend (css.mjs, a blended effect layer no box-shadow
            // carries): its layers, read in from-code-paint.mjs as the shadow's top ones in that blend, as the page renders them
            { const f = getComputedStyle(n, '::before');
              if (f.content && f.content !== 'none' && f.position === 'absolute' && f.boxShadow && f.boxShadow !== 'none' && f.mixBlendMode && f.mixBlendMode !== 'normal' && ['top', 'right', 'bottom', 'left'].every((k) => parseFloat(f[k]) === 0)) e.blendShadow = { css: f.boxShadow, blend: f.mixBlendMode }; }
            // (its cursor and its lines' way, against the part it sits in, an element between them being no part of the
            // contract's; a placed component's own are its component's to say)
            const holder = (parent != null && n.parentElement && n.parentElement.closest('[data-contract-id]')) || n.parentElement;
            const words = ownWords(s, holder ? getComputedStyle(holder) : {});
            // (a cursor any bare element of its kind has in this page is the element's, not the component's statement: said apart,
            // `elementCursor`, which roundTrip holds a stated cursor to; a contract from code alone holds neither)
            // (asked of the outermost element up to the holder that has it: the cursor is inherited, so a part in an unnamed
            // <button> has the button's)
            let sets = n;
            while (words.cursor !== undefined && sets.parentElement && sets.parentElement !== holder && getComputedStyle(sets.parentElement).cursor === words.cursor) sets = sets.parentElement;
            const bare = words.cursor !== undefined && words.cursor === bareCursor(sets, bareSeen) ? { elementCursor: words.cursor } : null;
            // (said where a class of its own sets that same one: neither reading can then tell the component meant it; where an
            // element with no name at all has it too, the page's `*`, only a rule of its names that says it tells: namedSets)
            if (bare && e.kind !== 'instance' && bareCursor(sets, bareSeen, true) === words.cursor && (bareCursor(document.createElement('no-kind'), bareSeen, true) !== words.cursor || namedSets(sets))) e.unsaid = [...(e.unsaid || []), `\`cursor: ${words.cursor}\`: its own class sets it, as this page does for every element of its kind; read as the element's, not the component's`];
            if (bare) delete words.cursor;
            if (e.kind !== 'instance') Object.assign(e, words, marksBare && bare);
            // (and what no field of the contract holds, said: unsaidOf; a generated box one of the reads above took is
            // not said, nor a glyph's own drawing: its mask, its font's character)
            { const un = unsaidOf(s, n.parentElement ? getComputedStyle(n.parentElement) : {}, { shaped: !!(e.arc || e.clipBox || e.icon), text: e.kind === 'text', before: e.blendShadow || e.icon ? null : getComputedStyle(n, '::before'), after: afterRead || e.conicRing || e.icon ? null : getComputedStyle(n, '::after') }), apart = /^(ul|ol)$/.test(tag) && listSpacing(s, [...n.children].filter((x) => x.localName === 'li').map((x) => getComputedStyle(x))); if (apart) un.push(apart); if (e.kind === 'instance') for (const [k, v] of Object.entries(words)) un.push(`\`${k === 'cursor' ? k : 'writing-mode'}: ${v}\`: on a placed component, which says its own; not read here`); if (parent == null && s.zIndex !== 'auto' && (s.position !== 'static' || (n.parentElement && /flex|grid/.test(getComputedStyle(n.parentElement).display)))) un.push(`\`z-index: ${s.zIndex}\`: where it stacks among what it is shown with, which the contract has no word for`); if (un.length) e.unsaid = [...(e.unsaid || []), ...un]; }
            // a css border takes room, as a Figma stroke in the layout does: each side's width, one where all are alike
            const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
            const bw = EDGES.map((k) => (s[`border${k}Style`] !== 'none' ? px(s[`border${k}Width`]) || 0 : 0));
            const layers = String(s.boxShadow) === 'none' ? [] : String(s.boxShadow).split(/,(?![^(]*\))/);
            // a stroke on some sides drawn as offset rings (css.mjs writes them so: values.mjs sideStrokes reads them back)
            // (an all-round inset ring before them is that stroke, not sides; one after them, an inner shadow beside the sides, is
            // that effect: css.mjs lists a stroke's rings before the effect's)
            const ss0 = bw.some(Boolean) ? null : sideStrokes(layers);
            const ss = ss0 && !layers.some((p, i) => insetStroke(p) && insetStroke(p).width > 0 && i < Math.max(...ss0.used)) ? ss0 : null;
            let capped = null;
            // a centred stroke drawn as an inset and an outer ring, half its width each (css.mjs, where an outline would snap it)
            const centred = bw.some(Boolean) ? null : centreRing(layers);
            // an outside one beside an effect, the first ring beside a clear outline of its width (css.mjs: outsideRing)
            const outside = bw.some(Boolean) || ss || centred ? null : outsideRing(layers, { style: s.outlineStyle, width: s.outlineWidth, colour: s.outlineColor, offset: s.outlineOffset });
            if (bw.some(Boolean)) {
              const color = s[`border${EDGES[bw.findIndex(Boolean)]}Color`];
              e.border = { color, ...borderSides(bw, s.direction === 'rtl'), inLayout: true };
              // (dashed, as css.mjs writes a dashed stroke that takes room)
              if (EDGES.some((k, i) => bw[i] && s[`border${k}Style`] === 'dashed')) e.border.dash = 'dashed';
              // (a gradient over it, as css.mjs paints a gradient stroke: its image and the box, for fillsFromCss to read)
              if (s.borderImageSource && s.borderImageSource !== 'none') { const r = n.getBoundingClientRect(); e.border.image = { image: s.borderImageSource, w: r.width, h: r.height }; }
              // a line's square cap, its edge shadowed half its width along it each way (css.mjs; lineCap)
              capped = e.border.dash ? null : lineCap(bw, color, layers);
              if (capped) e.border.cap = capped.cap;
            }
            // a stroke drawn as an inset shadow with no offset and no blur is a border (values.mjs insetStroke, as the code audit reads it)
            else if (ss) e.border = { color: ss.colour, width: ['top', 'end', 'bottom', 'start'].map((k) => px(ss.sides[k])), sides: ss.sides, ...(ss.align === 'outside' && { align: 'outside' }), ...(clear(ss.colour) && { clearRing: true }) };
            else if (centred) e.border = { color: centred.colour, width: centred.width, align: 'center' };
            else if (outside) e.border = { color: outside.colour, width: outside.width, align: 'outside' };
            // (the first such ring alone: one after it, an inner shadow of no offset or blur beside the stroke, is that effect)
            let strokeAt = -1;
            if (!bw.some(Boolean) && !ss && !centred && !outside) { strokeAt = layers.findIndex((p) => insetStroke(p) && insetStroke(p).width > 0); if (strokeAt >= 0) { const st = insetStroke(layers[strokeAt]); e.border = { color: st.colour, width: px(st.width) }; } }
            // (a frame that scrolls itself cuts what it holds on both axes, css-overflow-3 §3.1; beside its box, by its own word)
            // (clip cuts an axis as hidden does, §3.1, whichever of the two each says; on one alone, or past its edge, said: unsaidOf)
            if ([s.overflowX, s.overflowY].every((v) => /^(hidden|clip)$/.test(v)) || (l === s && e.overflowDirection)) e.overflow = 'hidden';
            // (clip on both axes may be the browser's own, forced on a field whatever its author writes: whose it is, ownClips)
            if (s.overflowX === 'clip' && s.overflowY === 'clip') e.clipAsked = true;
            // (and clipping by any value, read whole for what it holds that spills: spilledBoxes)
            if (clipsOverflow(s.overflow)) e.clipped = true;
            // its shadow: drop shadows and inner ones
            // every shadow but the border read above: an inset one with no offset or blur, or a side's ring
            // (a ring of no width draws nothing; one of width the stroke taken above alone, the rest effects)
            const isBorder = (p, i) => (!!insetStroke(p) && (insetStroke(p).width === 0 || i === strokeAt)) || !!(ss && ss.used.includes(i)) || !!(capped && capped.used.includes(i)) || !!(centred && centred.used.includes(i)) || !!(outside && outside.used.includes(i));
            // (with where each stands among the computed layers: shadowDrops)
            const drops = shadowDrops(layers, isBorder);
            if (drops) Object.assign(e, drops);
            // the side rings taken as a border, with the shadow they came from: a style that draws them itself takes them back (from-code-paint.mjs)
            if (ss) { e.shadowAll = layers.join(','); e.ringsUsed = ss.used.map((i) => layers[i]); }
          }
          // what it is drawn over: the nearest ancestor that paints, for a translucent colour's token
          let a = kind === 'container' && e.background ? n.parentElement : n, under = null;
          while (a && !under) { const bg = getComputedStyle(a).backgroundColor; if (!clear(bg)) under = bg; a = a.parentElement; }
          // (a video plays over its box's colour, a layer of its own as Figma fills one: videoPaint; what it holds is its
          // sources and the words shown where no video plays, never drawn: no parts)
          if (tag === 'video') { e.video = { objectFit: s.objectFit, objectPosition: s.objectPosition }; out.push(Object.assign(e, { under })); return; }
          e.under = under;
          out.push(e);
          // a box's children, and its own words where it has them beside its children (a label written straight
          // into a link beside its icon): a text part of its own, where it sits among them
          // (and a slot's own sample, drawn while it is given nothing: its parts)
          if (kind === 'container' || fills || (filled && filled[2])) {
            let i = 0, said = false;
            // (a text entry's words are in no node of its own: its value's, or its placeholder's in the placeholder's ink)
            if (entryBox) {
              said = true;
              const words = entryBox[3] || `${id}/text`, tid = repeatId(words, seen[words] = (seen[words] || 0) + 1, taken);
              out.push({ id: tid, kind: 'text', parent: id, order: i++, color: n.value ? s.color : entryInk(n, getComputedStyle), type: typeOf(n, s), ...(!n.value && { placeheld: true }), entryOf: id, ...(entryBox[3] && { entryNamed: true }),
                textAlign: s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign, content: text, under: clear(s.backgroundColor) ? under : s.backgroundColor });
            }
            for (const c of entryBox ? [] : heldBy(n, 'childNodes')) {
              if (c.nodeType === 1) walk(c, id, i++, inside);
              // (inside a placed instance, only words the mapping names: the rest are that component's)
              else if (c.nodeType === 3 && text && !said && (!inside || n.hasAttribute('data-figma-text')) && plain(c.textContent).replace(/ /g, '')) {
                said = true;
                let tid = n.getAttribute('data-figma-text') || `${id === 'root' ? '' : `${id}/`}text`;
                seen[tid] = (seen[tid] || 0) + 1; { const base = tid; tid = repeatId(tid, seen[tid], taken); if (tid !== base) seen[tid] = (seen[tid] || 0) + 1; }
                // drawn over this box's own fill where it paints one, else over what this box is drawn over
                const over = clear(s.backgroundColor) ? under : s.backgroundColor;
                // (its boxes, its words' own run by run, so a sibling drawn over them is seen to overlap: wordsRect)
                const rects = new Function(`return ${wordsRectSrc}`)()(n, document.createRange(), wordNodes);
                out.push({ id: tid, kind: 'text', parent: id, order: i++, color: s.color, type: typeOf(n, s),
                  textAlign: s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign, content: text, under: over, ...(rects && { rects }) });
              }
            }
          }
        };
        // (measured as laid out, each turn kept: unturn)
        const { turned, mirrors, restore } = new Function(`return ${unturnSrc}`)()(root);
        const afterWalk = [];
        // the props a mark says its component is given (data-with, a JSON object of them); one that is no such object is said
        function givenBy(n, e) {
          const q = standInAttrs(n)['data-with']; let w = null;
          if (!q) return null;
          try { w = JSON.parse(q); } catch { /* said below */ }
          if (w && typeof w === 'object' && !Array.isArray(w)) return w;
          (e.unsaid || (e.unsaid = [])).push(`\`data-with: ${q}\`: no JSON object of props, so the props its component is given are not read`);
          return null;
        }
        try { walk(root, null, 0); for (const f of afterWalk) f(); } finally { restore(); }
        // an order counts only the siblings drawn
        const byParent = {}; for (const e of out) if (e.parent != null) (byParent[e.parent] = byParent[e.parent] || []).push(e);
        // (one inside a placed component keeps its place among that component's own, most of which are not read here)
        // placed as the browser paints them (rules.mjs siblingOrder): the flow by CSS order before the markup's (a variant
        // that reverses its parts, to-code's `order`), ties as written; a part out of the flow where it paints, never by an order
        // (a box whose children say by z-index that the first paints on top, as to-code writes firstOnTop for a box of two
        // or more: rules.mjs stackedFirst; each child's order the reverse of its paint, the box's layout first on top)
        const [siblingOrder, stackedFirst, childOrder] = new Function(`return ${siblingOrderSrc}`)();
        // (taken before any box is cleared from the parts below)
        const spills = spilledBoxes(out, spillingParts, clipsOverflow), spilled = (e) => spills.get(e) || [];
        for (const e of out) { delete e.spill; delete e.clipped; }
        for (const [pid, xs] of Object.entries(byParent)) {
          // (inside a placed component too, where the box's own layout is not read: its children's order all the same)
          const { first, ranked } = childOrder(xs, siblingOrder, stackedFirst), box = first !== false && out.find((e) => e.id === pid);
          if (box && first && box.layout) box.layout.firstOnTop = true;
          // (which way their z-index counts the code does not say: read as painted, and noted, below)
          if (box && first === null) box.stackUnknown = true;
          // (two children whose boxes intersect, however laid out: a grid cell, a margin; stackLikeDesign reads a placed
          // instance's, a container's stacking being kept as read wherever it draws two, 2026-12-10)
          // (a box's own words by their runs, wordsRect: two boxes of one child never count)
          // (and the boxes of a part out of the flow it holds at any depth, unclipped on its way up: a menu a header opens,
          // placed past the header's box over the content after it, spilledBoxes)
          const rs = xs.flatMap((e) => [...(e.rects || (e.rect ? [e.rect] : [])), ...spilled(e)].map((r) => [r, e])), meet = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
          const host = rs.some(([a, x], i) => rs.slice(i + 1).some(([b, y]) => x !== y && meet(a, b))) && out.find((e) => e.id === pid);
          if (host) host.overlap = true;
          // (a z-index no order holds: it paints the child over or under a sibling its place in the order puts it the other side of)
          // (its own, or that of a wrapper of it alone: the first stacking context below the boxes all of them stand in)
          // (the boxes they share are told by two chains or more; a child with no chain is taken by its own z-index)
          const chains = ranked.map((e) => (e.stack || {}).chain).filter(Boolean), alike = (i) => chains.every((c) => c[i] && c[i].at.join() === chains[0][i].at.join());
          let shared = 0; while (chains.length > 1 && alike(shared)) shared++;
          if (first === false) ranked.forEach((e, i) => { const z = (x) => { const { chain, z: own } = x.stack || {}; return (chain && chains.length > 1 ? (chain.slice(shared).find((b) => b.context) || {}).z : own) ?? 0; }; if (z(e) && ranked.some((x, j) => (z(e) - z(x)) * (i - j) < 0)) (e.unsaid || (e.unsaid = [])).push(`\`z-index: ${z(e)}\`: it stacks out of its place in the order, which is read as laid out`); });
          // (two whose paint order the page does not tell: an order the browser keeps to itself, never taken from the markup's)
          ranked.forEach((e, i) => ranked.slice(i + 1).forEach((x, j) => { const told = e.stack && x.stack && (e.stack.out || x.stack.out) && paint.over(e.stack.chain, x.stack.chain); if (told && told.unread) (x.unsaid || (x.unsaid = [])).push(`which of ${e.id} and this part paints on top: ${told.unread}`); }));
          // (nor one on the only child its box holds, which stacks among what lies outside the box, or nothing)
          if (ranked.length === 1 && Number.isFinite((ranked[0].stack || {}).z)) (ranked[0].unsaid || (ranked[0].unsaid = [])).push(`\`z-index: ${ranked[0].stack.z}\`: it is the only part its box holds, so no order says it`);
          ranked.forEach((e, i) => { if (!e.keepOrder) e.order = i; delete e.keepOrder; delete e.cssOrder; delete e.stack; delete e.rect; delete e.rects; });
        }
        return out;
      }, [rootAt, others, L.instancePattern, L.container, namedAt(named, drawnHere(), glyphs, (id) => (figmaContract ? layerNamesOf(figmaContract, id) : [])).map((x) => [...x.slice(0, 3), x[2] === 'container' ? soleText(drawnHere(), x[1]) : null]), partClass, partModifiers, iconClass, cornerOf.toString(), Object.fromEntries([100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((w) => [w, weightName(w)])), insetStrokeSource(), marks, !L.root, shownSel, swapSel, sideStrokesSource(), elementOfLayer.toString(), entryIds, modeKeys, unturn.toString(), opensPlaced.toString(), nameInside.toString(), designNames, `[${cssOrderOf.toString()}, ${cellOf.toString()}, ${keptPlace.toString()}, ${scrollBoxOf.toString()}, ${fixedIn.toString()}, ${scrollsAs.toString()}, ${stackedAs.toString()}, ${gridCellSource()}]`, `[${cornersOf.toString()}, ${unsaidSource()}, ${entryInk.toString()}, ${ownWords.toString()}, ${bareCursor.toString()}, ${!L.codeOnly}, ${namedSetsSource()}]`, glyphsDrawn.toString(), ownLayer.toString(), textTypeSource(), `[${wordsAsDrawn.toString()}, ${wordNodes.toString()}, ${runsAsDrawn.toString()}, ${standInAttrs.toString()}]`, `[${paddingOf.toString()}, ${borderSides.toString()}]`, `[${stackOf.toString()}, { chainOf: ${stackingChainSource()}, over: ${paintsOver} }]`, `[${siblingOrderSource()}, ${stackedFirst.toString()}, ${childOrder.toString()}, ${spilledBoxes.toString()}, ${spillingParts.toString()}, ${clipsOverflow.toString()}, ${placedSpills.toString()}, ${drawsPastSource()}]`, liftsAloneSource(), turnOf.toString(), `[${shadowOnlyRings}, ${shadowDrops}]`, `[${ownBoxOf.toString()}, ${boxOpacity.toString()}, ${laidOutOf.toString()}, ${laidOutRect.toString()}, ${placedBoxOf.toString()}]`, flowOf.toString(), `[${layerShown.toString()}, ${shownState.toString()}, ${aroundGone.toString()}]`, markFill.toString(), zeroShown, seeThrough.toString(), glyphless.toString(), alignedOf.toString(), wordsRect.toString(), MARK_FIELDS, [paintedClear.toString(), outlineDrawn.toString(), glyphBox.toString(), fillsBox.toString(), listWrapper.toString(), repeatId.toString(), afterRing.toString(), listSpacingSource()], childrenMeet.toString(), `[${lineCap.toString()}, ${centreRing.toString()}, ${outsideRing.toString()}]`, Object.fromEntries(named.map(([q, id]) => [id, q])), stateModesSource(), stateKeyed, ownRoots, [figmaNameProperty.toString(), statedName.toString(), figmaModesProperty.toString(), figmaWithProperty.toString()], [`[${flagsTakenBy}, ${flagsInside}]`, [...HTML_BOOLEAN]], ENTRY_TAGS]);
}

// (what a frame says of how it lays out what it holds, on its box for what scrolls, where it has one: what layoutFromCss
// reads of it, and the place in a grid's cell that sizeFromCss asks a parent for)
const LAID_CSS = new Set([...namesRead(layoutFromCss), 'justify-items']);
/* Whether a height in per cent on a box, by its selector, resolves where it stands: its parent has a definite height, by
   whatever gives it one (browser-fact:percent-height-resolves). Asked of the browser, never worked out from the layout
   around it: given 0% and 1px, then 0% and 2px, the box moves by the px only where the share resolves, and is its
   content's height both times where it does not. Its own style is put back before anything draws, a transition of its
   height held still until it is. Runs in the page (call's source). */
function shareResolves(q) {
  const n = document.querySelector(q);
  if (!n) return false;
  const was = n.getAttribute('style'), set = (p, v) => n.style.setProperty(p, v, 'important'), height = () => getComputedStyle(n).height;
  const still = { 'box-sizing': 'content-box', 'min-height': '0', 'max-height': 'none', flex: 'none' };
  set('transition', 'none');
  for (const p in still) set(p, still[p]);
  const [a, b] = [1, 2].map((px) => { set('height', `calc(0% + ${px}px)`); return height(); });
  n.setAttribute('style', `${was || ''}; transition: none !important`);
  height();
  if (was === null) n.removeAttribute('style'); else n.setAttribute('style', was);
  return a !== b;
}

/* Of the parts of `raw` that compute to clip on both axes or to a scroll, and of a clip's margin, which are the component's
   own word. A browser's sheet scrolls a textarea itself (browser-fact:textarea-scrolls-by-default), and cuts a field, a
   select or a picture, an input's by `!important`, so its author's hidden computes to clip too
   (browser-fact:native-control-overflow-clip-forced). The cut stands where a rule other than the browser's cuts both axes,
   in either word, the scroll where one says how either axis overflows, and the margin line where one writes the margin;
   else each is taken off. A part no selector finds stays as the walk read it. */
export async function ownClips(raw, { authoredWidth, throughInherit, winning, call, tab, styles, styledAt }) {
  const MARGIN = '`overflow-clip-margin';
  for (const e of raw) {
    const asked = e.clipAsked, scrolls = e.scrollAsked, margin = (e.unsaid || []).some((w) => w.startsWith(MARGIN)); delete e.clipAsked; delete e.scrollAsked;
    if (!asked && !scrolls && !margin) continue;
    const at = styledAt(e.id);
    // (asked for its fetch: the element's levels, in `styles` from then on)
    await authoredWidth(tab, at, 'overflow-x', { raw: true, cache: styles });
    const levels = await styles.get(at);
    if (!levels) continue;
    // (a longhand a shorthand's var() leaves empty is the shorthand's)
    const said = (p, ...or) => throughInherit(levels, p, (l) => winning((l || []).filter((r) => !r.ua), [p, ...or], { raw: true })).value;
    // (a var() as the page puts it in, read through a custom property set on the element for the asking)
    const word = async (p, logical) => { const v = said(p, logical, 'overflow'); return v && v.includes('var(') ? call(tab, ([q, x]) => { const n = document.querySelector(q), was = n.getAttribute('style'); n.setAttribute('style', `${was || ''}; --contract-asked: ${x}`); const got = getComputedStyle(n).getPropertyValue('--contract-asked').trim(); if (was === null) n.removeAttribute('style'); else n.setAttribute('style', was); return got; }, [at, v]) : v; };
    if (asked && !e.overflowDirection) {
      const [x, y] = [await word('overflow-x', 'overflow-inline'), await word('overflow-y', 'overflow-block')].map((v) => (v || '').trim().split(/\s+/));
      if (![x[0], y[y.length - 1]].every((v) => /^(hidden|clip)$/.test(v))) delete e.overflow;
    }
    // (no rule but the browser's says how it overflows: the scroll, and the cut that comes with it, are the browser's)
    if (scrolls && said('overflow-x', 'overflow-inline', 'overflow') == null && said('overflow-y', 'overflow-block', 'overflow') == null) { delete e.overflowDirection; delete e.overflow; }
    if (margin && said('overflow-clip-margin') == null) { e.unsaid = e.unsaid.filter((w) => !w.startsWith(MARGIN)); if (!e.unsaid.length) delete e.unsaid; }
  }
}

/* Each walked part's sizes, place and gaps as its sheet writes them, not as the engine rounds them (main's read): set
   on the parts of `raw` in place. */
export async function readSizes({
  authoredWidth, call, figmaContract, mainOf, L, notes, A, room, raw, styles, readCut, lengthOf, mark,
  turnedIds, celledIds = new Set(), unsized, pulledBy, insetBy, shown, insets, rawWith, layoutOf, writtenRoom, positionedUp }) {
      for (const e of raw) {
        // (where the walk measured the box at its parent's middle: a centre only statedCentre's declarations make one, never a
        // constraint of its own; gone from every part, read or not)
        const centredAt = e.centredAt; delete e.centredAt;
        const shrink = e.shrink; delete e.shrink;
        // (with the insets it is held by, as its sheet writes them)
        if (e.unfixed) {
          const at = e.id in shown ? (await Promise.all(PLACE_CSS.filter((p) => /^(inset|left|right|top|bottom)/.test(p)).map(async (p) => [p, await authoredWidth(L.tab, flowSelector(e.id, turnedIds, shown[e.id][0], celledIds), p, { raw: true, cache: styles })]))).filter(([, v]) => v != null && v !== 'auto') : [];
          notes.push(`${e.id}: ${e.unfixed}${at.length ? ` (${at.map(([p, v]) => `${p}: ${v}`).join('; ')})` : ''}`); delete e.unfixed;
        }
        if (!['container', 'text', 'slot', 'instance', 'graphic'].includes(e.kind)) continue;
        // placed out of the flow: its constraints and far offsets as written, through the table; its point as Figma
        // records x and y, where it sits
        // (the root is placed by whatever shows it, never by Figma: its size is read below)
        // (a part turned in a wrapper that is a box, placed out of the flow: the wrapper is placed, at the box Figma
        // measures, and read so; its own sizes and far edges turned back below, turnedBack)
        const wrapped = turnedIds.has(e.id);
        if (e.id in shown && e.parent != null && (!wrapped || /absolute|fixed/.test(String(await authoredWidth(L.tab, `[data-contract-turn="${e.id}"]`, 'position', { raw: true, cache: styles }) || '')))) {
          const pos = {};
          // (a host that draws no box, display: contents, is placed on its control, as to-code writes it: boxSelector)
          for (const p of PLACE_CSS) pos[p] = await authoredWidth(L.tab, flowSelector(e.id, turnedIds, shown[e.id][0], celledIds), p, { raw: true, cache: styles });
          const place = placeFromCss(pos);
          // (fixed is placed against the viewport, not the parent Figma measures from, but where the frame holds it, fixedIn)
          if (place && (!/fixed/.test(String(pos.position || '')) || e.position === 'fixed')) {
            // (in a box of this component's with no auto layout every part is placed so, and the design writes no
            // position there; a placed component's insides keep it, as its entry here carries no layout of its own)
            const up = raw.find((r) => r.id === e.parent);
            // (inside a placed component, a part in a box with no auto layout sits where its component puts it: the
            // design writes no place for it (derive.cjs, inInstance) and an instance cannot move it, so none is read)
            const unplaced = unplacedIn(rawWith, e, layoutOf, mainOf);
            if (!unplaced && e.position !== 'fixed' && outOfFlowIn(up, layoutOf, (u) => mainOf(u.component, u.key))) e.position = 'absolute';
            // where the declarations centre the box in a way the table does not read (a transform that is one translate, auto
            // margins between two insets: statedCentre) and the walk measured it at the middle, centred; never a box that
            // merely sits at the middle (a translate of another length, any other transform), which stays as declared
            const measured = centredAt || {};
            for (const k of ['horizontal', 'vertical']) if (measured[k] && place.constraints[k] === 'min' && statedCentre(pos, k)) place.constraints[k] = 'center';
            // said as the snapshot says it: pinned top left is Figma's default, left out
            if (place.constraints.horizontal === 'min' && place.constraints.vertical === 'min') delete e.constraints; else e.constraints = place.constraints;
            const o = place.offsets, on = edgesOf(place.constraints, insets[e.id]), at = { x: on.x, y: on.y, ...(e.absolute || {}) };
            // (a point the sheet writes as a share of the parent, a scale constraint's 79.7936%, is that share of the
            // parent's length, never the box the engine rounds it to in 1/64 px: shareOf, as for a size below)
            if (up) for (const [k, dim] of [['x', 'width'], ['y', 'height']]) {
              const s = /%\s*$/.test(String(o[k] ?? '')) ? shareOf(o[k], await writtenRoom(up, dim), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: at[k] }) : null;
              if (s != null) at[k] = s;
            }
            // (a far inset as written, from inside the border the parent draws, as Figma's from its outer edge: farEdge)
            if (o.end != null) at.end = farEdge(lengthOf(o.end), up && up.border, 'end') ?? on.end;
            if (o.bottom != null) at.bottom = farEdge(lengthOf(o.bottom), up && up.border, 'bottom') ?? on.bottom;
            Object.assign(at, centredEdges(at, place.constraints, insets[e.id]));
            if (!unplaced) e.absolute = at;
            // pinned to both edges, its size is theirs; on an axis it is not, its own or what it holds
            // (but turned a quarter, derive keeps its own length there too (QUARTER): the one its insets leave in the parent's
            // written length, stretchedLength, a vertical slider's row of stops 354 between 0 and 0 in 354, its wrapper's
            // height; not known so, none. In its wrapper, each of the parent's axes is its own other one: `own`, and its box's)
            for (const [axis, to, i] of [['width', place.constraints.horizontal, 0], ['height', place.constraints.vertical, 1]]) {
              const own = wrapped ? (axis === 'width' ? 'height' : 'width') : axis, j = wrapped ? 1 - i : i;
              if (to === 'stretch' && unplaced) {
                // (a turned part's wrapper's length on the parent's axis is its own other side, as in the wrapper's branch below)
                const w = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? pos[axis] ?? '').trim();
                const share = /%\s*$/.test(w) && up ? shareOf(w, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : null;
                const hugs = designHugsOn(figmaContract, e.id, own);
                const v = unplacedLength(lengthOf(w), share, e.box ? e.box[j] : null, { auto: autoSized(w), hugs });
                if (v != null) e[own] = v; else delete e[own];
                continue;
              }
              if (to === 'stretch') {
                const [n, f] = axis === 'width' ? [o.x, o.end] : [o.y, o.bottom];
                const said = quarter(e.rotation) && up ? stretchedLength(await writtenRoom(up, axis, { written: true, hugged: true }), lengthOf(n), lengthOf(f), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : null;
                if (said != null) e[own] = said; else delete e[own];
                continue;
              }
              // (its wrapper's other side is a length to-code writes, its own other size: read as written; scaled, the
              // wrapper's share of the parent's length, shareOf, as for an unturned part below; else none)
              if (wrapped) {
                const w = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? '').trim();
                const v = /%$/.test(w) && up ? shareOf(w, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : lengthOf(w);
                if (v != null) e[own] = v; else delete e[own];
                continue;
              }
              // (an icon mark is a box the sheet sizes, as in the flow below; an svg draws at its own size)
              if (e.kind === 'graphic' && !mark.has(e.id)) continue;
              const v = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? pos[axis] ?? '').trim();
              // an absolutely placed box with no size of its own shrinks to fit what it holds (css2 §10.3.7), which
              // Figma says as hug where it has auto layout or pads what it holds (its own padding, no layout: boxPadding); a
              // percentage of its parent, or neither, is the length it renders at
              // (as text shrinks to fit its words, and a placed component its own main, which sizes it, where the design's
              // part hugs on that axis: else the size it renders at, so one drawn at the wrong size still shows)
              // (fit-content written on one is CSS's own word for it, css-sizing-3 §2.1, as to-code writes a hug: the code
              // says it hugs, and the design is asked only where the code writes no size, or `auto`)
              const placed = e.kind === 'instance' || mark.has(e.id), saysHug = placed && saysFit(v);
              const designHugs = placed && !saysHug && designHugsOn(figmaContract, e.id, axis);
              // (a share of the parent the sheet writes, a scale constraint's 35.625%, is that share of the parent's length, never
              // the box the engine rounds it to: shareOf)
              const share = /%\s*$/.test(v) && up ? shareOf(v, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[i] : null }) : null;
              e[axis] = autoSized(v) && (e.layout || boxPadding(e) || e.kind === 'text' || saysHug || designHugs) ? 'hug' : lengthOf(v) ?? share ?? (e.box ? e.box[i] : e[axis]);
              if (designHugs && !e.layout && !boxPadding(e) && e.kind !== 'text' && e[axis] === 'hug') A.add('design-hug', `anatomy.${e.id}.${axis}`);
            }
            // (and its far edges as derive writes them, by its own sizes: turnedBack, to-code's turnedBox inverse)
            if (wrapped && e.absolute) e.absolute = turnedBack(e.absolute, e.width, e.height);
            if (e.kind === 'text') await readCut(e, !(e.id in shown));
            continue;
          }
        }
        // (an icon mark, the empty element to-markup leaves for the icon set's component, is a box the sheet sizes: its
        // fill, hug or length read as any box's; an svg draws at its own size)
        // (how far an svg gives way is read all the same: its size is a length on either axis)
        if (e.kind === 'graphic' && !mark.has(e.id) && !e.absolute && shrink != null) { const n = shrinkFromCss(shrink, e.width); if (n != null) e.flexShrink = n; }
        if ((e.kind === 'graphic' && !mark.has(e.id)) || e.absolute) continue;
        const own = {}, up = {};
        // words loose in a box (no element of their own) are its anonymous child: the box is their parent
        const loose = e.kind === 'text' && !(e.id in shown);
        // any other part gone from the page between the walk and now (a node a transition replaced) is not guessed at
        if (!loose && !(e.id in shown)) { if (!unsized.includes(e.id)) { unsized.push(e.id); notes.push(`${e.id}: left the page before its sizes were read (a node the page replaced); its size is not read`); } continue; }
        // a host that draws no box of its own (display: contents, a placed button's custom element around its <button>,
        // code-standard rule 8): its size is the control's, the box in its parent's flow, as to-code writes it there
        const contents = !loose && shown[e.id][0] === 'contents';
        // (turned a quarter: its wrapper is the box its parent lays out, its width the part's own height and its height
        // the part's own width, as to-code writes it)
        const turnedHere = turnedIds.has(e.id);
        const ownSel = flowSelector(e.id, turnedIds, contents ? 'contents' : null, celledIds);
        const upSel = loose ? `[data-contract-id="${e.parent}"]` : `[data-contract-up~="${e.id}"]`;
        // (a word a var() gives is the one the page computes, its fallback or not: css-variables-1 §3)
        const wordOf = async (sel, p, v) => (WORD_CSS.includes(p) && /var\(/i.test(v || '') ? await call(L.tab, ([q, k]) => { const n = document.querySelector(q); return n ? getComputedStyle(n).getPropertyValue(k) : null; }, [sel, p]) : v);
        for (const p of SIZING_CSS) {
          const sel = e.scrollBox && LAID_CSS.has(p) ? scrollSelector(e.id) : ownSel;
          own[p] = loose ? null : await authoredWidth(L.tab, sel, p, { raw: true, cache: styles });
          // (a control that takes it from its box-less host, `inherit`, has the host's own: to-code writes a placed root's
          // hug there and its holder's size over it, browser-fact:display-contents-passes-inheritance)
          if (contents && /^\s*inherit\s*$/.test(own[p] || '')) own[p] = await authoredWidth(L.tab, boxSelector(e.id), p, { raw: true, cache: styles });
          own[p] = await wordOf(sel, p, own[p]);
          up[p] = await wordOf(upSel, p, await authoredWidth(L.tab, upSel, p, { raw: true, cache: styles }));
        }
        // (in a cell, celledIds: on an axis the cell states no size of, the component's own is what its row lays out)
        if (celledIds.has(e.id)) for (const pair of [['inline-size', 'width'], ['block-size', 'height']]) if (pair.every((p) => own[p] == null)) for (const p of pair) own[p] = await wordOf(boxSelector(e.id, contents ? 'contents' : null), p, await authoredWidth(L.tab, boxSelector(e.id, contents ? 'contents' : null), p, { raw: true, cache: styles }));
        if (own.display == null && turnedHere) own.display = 'block';
        if (own.display == null && !loose) own.display = contents ? await call(L.tab, (q) => { const n = document.querySelector(q); return n ? getComputedStyle(n).display : null; }, ownSel) : shown[e.id][0];
        if (up.display == null) up.display = loose ? (shown[e.parent] || [])[0] : shown[e.id][1];
        // (a share of a parent that states no length of its own: whether the parent has a height is the browser's to say)
        const stretched = e.parent != null && !loose && /%/.test(own['block-size'] ?? own.height ?? '') && !!(await call(L.tab, shareResolves, ownSel));
        // the second child in the flow, whose start margin says a gap below 0 (rules.mjs: CSS has none)
        const second = e.layout && raw.filter((x) => x.parent === e.id && x.id in shown && x.position !== 'absolute' && !x.absolute).sort((x, y) => x.order - y.order)[1];
        // (on the box in the flow: a placed component's host that draws none hands it to its control, as to-code writes it)
        const nextSel = second && flowSelector(second.id, turnedIds, shown[second.id][0], celledIds);
        // (every margin it says, a physical side by the reading direction: right to left, the left is the end)
        const marginsOf = async (sel) => Object.fromEntries(await Promise.all([...new Set(Object.values(INSET_PROPS).flat())].map(async (p) => [(e.rtl && { 'margin-left': 'margin-right', 'margin-right': 'margin-left' }[p]) || p, await authoredWidth(L.tab, sel, p, { raw: true, cache: styles })])));
        const sideOf = (prop) => Object.keys(INSET_PROPS).find((k) => INSET_PROPS[k][0] === prop);
        const next = second ? await marginsOf(nextSel) : null;
        // (in a table whose rows take their columns from it, sharesColumns: its own declarations and its parent's in the words
        // of the frames the design has there, a grid's inline alignment a column's across it)
        const inColumns = (d, k) => { if (!k) return; d.display = 'flex'; d['flex-direction'] = k; if (k === 'column') { d['justify-content'] = d['align-content'] ?? null; d['align-items'] = d['justify-items'] ?? null; } };
        const mine = e.columns, theirs = (raw.find((r) => r.id === e.parent) || {}).columns;
        if (theirs === 'column') own['align-self'] = own['justify-self'];
        if (mine === 'column') own['align-content'] = await authoredWidth(L.tab, ownSel, 'align-content', { raw: true, cache: styles });
        inColumns(own, mine); inColumns(up, theirs);
        const lay = e.layout && layoutFromCss(own, next);
        if (lay) {
          if (lay.lossy) once(notes, `${e.id}: ${lay.lossy}`);
          Object.assign(e.layout, { direction: lay.direction, align: lay.align, crossAlign: lay.crossAlign }); if (lay.wrap) e.layout.wrap = true;
          // a gap below 0, said as the second child's pull back: its length, or, written as a token, the length it
          // renders at (the token named from the margin below)
          // taken only where it renders below 0: a token's or a calc()'s sign is its value's (a positive nudge is no gap)
          const at = lay.pulled && await call(L.tab, ([sel, p]) => { const n = document.querySelector(sel); return n ? parseFloat(getComputedStyle(n).getPropertyValue(p)) : null; }, [nextSel, lay.pulled]);
          if (lay.pulled && at < 0) {
            e.layout.gap = lengthOf(lay.gap) ?? at;
            pulledBy[e.id] = { from: nextSel, props: INSET_PROPS[sideOf(lay.pulled)] };
          }
          // a padding below 0, said as its children's margins (css.mjs `inset`: CSS has no padding below 0): a side the box
          // renders at 0 takes the margin below 0 its first child in the flow renders at the start along it, its last at
          // the end, and every one alike across it; never in a grid or a wrapping flow, where to-code says it unread
          // (insetLost), nor from a child not shown (display none: a part a mode hides), which is in no flow
          const flow = lay.direction !== 'grid' && !lay.wrap && raw.filter((x) => x.parent === e.id && x.id in shown && shown[x.id][0] !== 'none' && x.position !== 'absolute' && !x.absolute).sort((x, y) => x.order - y.order);
          if (flow && flow.length) {
            const sels = flow.map((x) => flowSelector(x.id, turnedIds, shown[x.id][0], celledIds));
            // (start and end by the box's own direction, whose padding they are: a left-to-right child in a right-to-left box too)
            const ms = await call(L.tab, ([qs, r]) => qs.map((q) => { const n = document.querySelector(q); if (!n) return null; const st = getComputedStyle(n), f = parseFloat; return { top: f(st.marginTop), bottom: f(st.marginBottom), start: f(r ? st.marginRight : st.marginLeft), end: f(r ? st.marginLeft : st.marginRight), pad: { width: f(st.paddingLeft) + f(st.paddingRight), height: f(st.paddingTop) + f(st.paddingBottom) } }; }), [sels, !!e.rtl]);
            // (each child's own size and padding as written, so the excess a size below its padding gives back on its far
            // margin stays its own: read only where a far margin is below 0; a padding with a var() in it is none in numbers,
            // where css.mjs gives nothing back)
            const aw = (sel, prop) => authoredWidth(L.tab, sel, prop, { raw: true, cache: styles });
            // (the shorthand's sides apart: top, right, bottom, left, a missing one its opposite's, css-box-4 §3)
            const sidesOf = (v) => { const t = (v || '').match(/(?:[^\s(]+|\([^)]*\))+/g) || []; return [t[0], t[1] ?? t[0], t[2] ?? t[0], t[3] ?? t[1] ?? t[0]]; };
            const inNumbers = async (sel, sides, props) => { const all = sidesOf(await aw(sel, 'padding')); for (const v of [...sides.map((k) => all[k]), ...(await Promise.all(props.map((p) => aw(sel, p))))]) if (/var\(/.test(v || '')) return false; return true; };
            for (const [i, m] of ms.entries()) {
              if (!m || !(m.end < 0 || m.bottom < 0)) continue;
              m.size = { width: lengthOf((await aw(sels[i], 'inline-size')) ?? (await aw(sels[i], 'width'))), height: lengthOf((await aw(sels[i], 'block-size')) ?? (await aw(sels[i], 'height'))) };
              if (!(await inNumbers(sels[i], [1, 3], ['padding-inline', 'padding-inline-start', 'padding-inline-end', 'padding-left', 'padding-right']))) m.pad.width = null;
              if (!(await inNumbers(sels[i], [0, 2], ['padding-block', 'padding-block-start', 'padding-block-end', 'padding-top', 'padding-bottom']))) m.pad.height = null;
            }
            // (a gap below 0 the earlier children say, by their margins on the side the flow goes to: layoutFromCss's `first`,
            // its length as written, or as rendered for a token's or where a child's own excess is in it; the start side's
            // pull was read above, and both on one gap is said)
            const written = ms.length > 1 && ms[0] && ['top', 'end', 'bottom', 'start'].some((k) => ms[0][k] < 0) ? await marginsOf(sels[0]) : null;
            const far = written && layoutFromCss(own, null, written), side = far && far.pulled && sideOf(far.pulled), ends = side && endPull(ms, side);
            if (ends && pulledBy[e.id]) { const w = `its children pull back on both sides of one gap, ${ends.gap}px of it by ${far.pulled}: only the other side read`; once(notes, `${e.id}: ${w}`); }
            else if (ends) { e.layout.gap = (ends.own ? lengthOf(far.gap) : null) ?? ends.gap; pulledBy[e.id] = { from: sels[0], props: INSET_PROPS[side] }; }
            // (a reversed flow's gap is on the later children's far margin: the gap's, never the box's padding too)
            const near = pulledBy[e.id] && pulledBy[e.id].from === nextSel ? sideOf(lay.pulled) : null, rest = /^(end|bottom)$/.test(near) ? ms.map((m, i) => (m && i ? { ...m, [near]: 0, size: null } : m)) : ms;
            // (the side the first child stands at, asked of layoutFromCss, which side of a later child faces the one before it)
            const faces = sideOf(layoutFromCss({ display: own.display, 'flex-direction': own['flex-direction'] }, Object.fromEntries(Object.values(INSET_PROPS).map(([p]) => [p, '-1px']))).pulled);
            const got = insetPadding(e.layout.padding, lay.direction, ends ? ends.margins : rest, faces);
            if (got) { e.layout.padding = got.padding; insetBy[e.id] = Object.fromEntries(Object.entries(got.from).map(([k, i]) => [k, { from: sels[i], props: INSET_PROPS[k] }])); }
          }
        }
        for (const [axis, i] of [['width', 0], ['height', 1]]) {
          const { value: v, lossy } = sizeFromCss(axis, sizingOn(axis, own, up, e.parent == null), up, { root: e.parent == null, stretched });
          const share = /%$/.test(v);
          if (lossy) once(notes, `${e.id}: ${axis} ${lossy}`);
          // (on a part turned a quarter it is a share of its parent's other side)
          else if (share && turnedHere) once(notes, `${e.id}: ${axis} \`${v}\`: a share of its parent on a part turned a quarter, which is not read; read as the px drawn`);
          // (by its size along its parent's flow, the wrapper's where it is turned a quarter: before the two are swapped)
          if (shrink != null && (axis === 'height') === /column/.test(String(up['flex-direction'] || ''))) { const n = shrinkFromCss(shrink, v); if (n != null) e.flexShrink = n; }
          if (turnedHere) { const k = axis === 'width' ? 'height' : 'width', j = 1 - i; e[k] = v === 'hug' || v === 'fill' ? v : lengthOf(v) ?? (e.box ? e.box[j] : e[k]); continue; }
          e[axis] = v === 'hug' || v === 'fill' || share ? v : lengthOf(v) ?? (e.box ? e.box[i] : e[axis]);
          // a root sized by the room it is read in (the room's own width, which from-code set): what it renders at, never
          // the room's number, so a max-width, a margin or a min-width of its own still shows
          if (e.parent == null && room && axis === 'width' && v === `${room}px` && e.box) e.width = e.box[0];
          // a box that hugs but holds no part (a native control's own text, an empty slot): what it hugs is nothing
          // Figma can hold, so the size it renders at is its size (Figma draws an empty box at 100)
          // (a slot holding words is a text that hugs them, not an empty box)
          if (v === 'hug' && ['container', 'slot'].includes(e.kind) && !e.asText && !e.layout && !boxPadding(e) && e.box && !raw.some((x) => x.parent === e.id)) e[axis] = e.box[i];
          // the outer box filling the room it is given, or a share of it: what it came to there, a canvas fact, as derive
          // records Figma's root fill
          if (e.parent == null && (v === 'fill' || share) && e.box) e.canvas = { ...(e.canvas || {}), [axis]: e.box[i] };
        }
        // (the room is the design's width: a root read at it holds the design's number)
        if (e.parent == null && room && !turnedHere) {
          const taken = sizingOn('width', own, {}, true), said = sizeFromCss('width', taken, {}, { root: true }).value;
          A.add('design-room', ...roomTaken(e, room, rootSaysWidth(taken, /^var\(/.test(said) ? await call(L.tab, varWidthOn, [ownSel, said]) : null)));
        } else A.add('design-room', ...roomTaken(e, room));
        // how a text resizes is its sizes, said as Figma says it (rules.mjs)
        if (e.kind === 'text') {
          await readCut(e, loose);
        }
      }
  for (const e of raw) delete e.columns;
}
