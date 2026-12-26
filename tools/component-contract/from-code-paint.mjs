/* What from-code.mjs makes of a reading: its paint as tokens, held to the design, and the design's names taken.
   Reached through from-code.mjs only. */
import { createRequire } from 'node:module';
import { shadowOrder, splitTop, parseColour } from '../parity/values.mjs';
import { swapsOf } from './layers.mjs';
import { swapKeysOf } from './to-markup.mjs';
import { inModes, modesAt, valueOn, shareOf, autoResizeOf, UNCLIPPED, angularRingRead, fillsFromCss, pathsOfBox, maskOfBox, blendFromCss, unroundPaths, namedStyles, lengthPx, CLEARED, noPaintEither, oneParagraph, PARAGRAPH_SPACING, sameAsRead, FIGMA_SCALE, FIGMA_STACKS, SCALE_UNDRAWN } from './rules.mjs';
import { textStyleFields } from '../tokens/build-tokens.mjs';
import { cssName } from '../tokens/names.mjs';
import { atProps, glyphKeywordByDesign, keywordFill, iconColour, setsColour, markInherits, insidePlaced, ringRadius, variantDefaults, expand } from './from-code-boxes.mjs';
import { once, px2, nameBorrowed, sayUntold, borderGradient, strokeProps, lineEdge, keepsRing, browserRing, outlineRules, BROWSER_RING, outlineIsOwn, writtenAs, shadeIn, shadowLayers, shadowsWithPlaces, ringStrokes, blurLayers, filterRead, isolatedBlend, textParts, sharedOnce, withBlurs, booleansOf, visibilityOf, visibleAgrees, codeStyled, shadowLengths, castBound, styleUnsaid, videoPaint, svgStroke, mixRead, mixedPaint } from './from-code-looks.mjs';
import { axesUnsaid, typeBound, sharesStated, TYPE_VARS } from './from-code-type.mjs';
import { INSTANCE_CSS, outlineIsRing, boundText, placedEcho, declaredKeys, labelSlots, slotSaid, declaredLost, labelGlyphs, propNames, joinedNames } from './from-code-props.mjs';
import { boxFillKept, ownColourIds, ownGlyphColour, markColourInside, modesInside, heldIn, heldOn } from './from-code-marks.mjs';
import { ownPaddingRead, paddingRead, markOwn, selectorParts, iconHere, markOwnOnly, squareCorner, opacityRead, windingOf, placedOver, boxPadding, joinedPropKeys, booleansAsEnumValues, swapReading, designKeyOf, designSetsColour, dropAround, swapKeyOf, dropOwnGlyph, propSwapped, swappedMark, sameWhen, axisNames } from './from-code-parts.mjs';
import { instanceWrites, anyWrites, ownImage, drawnShape, asShape, placedHere, paddingCss, wholeShadowStyle, figmaNamesOf, wrapGlyph, withsOf, isToken, zeroTokens, zeroKin, undrawnLayer, stackLikeDesign, stackPaths, seeThroughIn } from './from-code-figma.mjs';
import { SIZE_CSS, otherAxis } from './from-code-places.mjs';
const req = createRequire(import.meta.url);

/* Each walked part's values as the anatomy's fields, a token where the code names one (main's read): fills `anatomy`,
   `drawn`, `ring` and `heldAt`. */
export async function readPaint({
  self, name, authoredWidth, authoredVars, layerVars, authoredValue, authoredOwn, authoredStated, authoredSide, authoredSelector,
  authoredCurrentColor, authoredPaintKeyword, cssShadows, shadowKey, call, official, settings, figmaContract,
  table, props, joinedProps, mainOf, C, L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone,
  inherited, args, focused, drawnHere, raw, styles, styledAt, layoutAt, ruledAt, flowAt, sizeBoxes, viaVar, boxMark, svgWrap, mark,
  pulledBy, insetBy, shown, placedProps, anatomy, drawn, ring, heldAt, tok, tokenNames, partsRead, combo }) {
      for (const e of raw) {
        const { id, under: u, nameBorrowed: borrowed, nameMapped, unspoken, ellipse, wordsOf: wordsSaid, scrollBox, entryNamed, ...x } = e, laidBy = scrollBox ? layoutAt(id) : null;
        // (the page says a name differs; a name unsaid and the one its id spells back are one: nameBorrowed)
        if (borrowed && nameBorrowed(borrowed.inside, borrowed.at, borrowed.markup, { [borrowed.at]: x.name ?? null })) A.add('design-name-inside-placed', `anatomy.${id}.name`);
        if (nameMapped) declared.add('mapped-layer-names');
        // (the design's own id for it, and with the id the layer's name)
        if (entryNamed) { A.add('design-entry-text', `anatomy.${id}`); const at = drawnHere()[id]; if (at && at.name) x.name = at.name; }
        // where a governed mapping gives the design's layer, a part the code draws the same way is built as the
        // design builds it: content that is only words where the design draws a text, a round empty box where
        // it draws an ellipse
        // (in the base anatomy, or added at some props: a divider an action bar draws only with two actions)
        const fa = L.governed && figmaContract && figmaContract.anatomy && (figmaContract.anatomy[id] || (figmaContract.variants || []).map((v) => (v.add || {})[id]).find(Boolean));
        if (x.kind === 'slot' && x.asText && fa && fa.kind === 'text') { A.add('design-text-kind', `anatomy.${id}.kind`); x.kind = 'text'; x.color = x.asText.color; x.type = x.asText.type; x.textAlign = x.asText.textAlign; x.autoResize = autoResizeOf(x.width, x.height); }
        delete x.asText;
        // another component's instance at the props its markup shows: each axis of that component's mapping at the value
        // whose args the markup carries (an attribute with that value, or one named for a true flag), else the value
        // that sets nothing; a swap at the icon it draws
        if (x.kind === 'instance' && x.attrs) {
          const { w, enabledAs, glyphOf } = placedProps(id, x);
          if (Object.keys(enabledAs).length) x.enabledAs = { ...(x.enabledAs || {}), ...enabledAs };
          if (Object.keys(w).length) x.with = w;
          // which of them name the glyph it draws: content, which the swap test below sets aside
          if (glyphOf.length) Object.defineProperty(x, 'glyphOf', { value: glyphOf });
        }
        // (a box computing no clip with nothing drawn past it, `openBox`, looks as a clip would; whether its clip is stopped
        // is said by the rule that wins its overflow: this component's own, written on the instance (css.mjs writes UNCLIPPED
        // as `visible`), stops its component's clip, `clipless` as one drawn past it is; a rule of the placed component's
        // own says nothing. Asked only where that component's root clips at the instance's props, readCleared's own test.
        // S2 F45: a list item whose clip a swipe row stops, read back as its component's clip)
        if (x.kind === 'instance' && x.openBox && !x.clipless && (((m) => (m ? atProps(m, x.with || {}).root || {} : {}))(mainOf(x.component, x.key))).overflow === 'hidden') { if (instanceWrites('overflow', ...await ruledAt(id, styledAt(id), 'overflow'))) x.clipless = true; }
        // (an icon mark, a placed component drawn as one box, likewise: a clip this component's own rule stops there is
        // said, UNCLIPPED, as the design states it on the instance; unsaid it reads as its component's own clip, and the
        // part as the component's own. S2: a swipe row's list item's trailing icon, more_vert's clip stopped. Asked only
        // where the component its mark names (data-key, else its name) clips at the props it says, as for an instance)
        if (x.kind === 'graphic' && x.openBox && x.overflow === undefined && (((m) => (m ? atProps(m, x.markWith || {}).root || {} : {}))(mainOf(x.asset, x.markKey))).overflow === 'hidden') { if (instanceWrites('overflow', ...await ruledAt(id, styledAt(id), 'overflow', ([...official].find(([, y]) => y === mainOf(x.asset, x.markKey)) || [])[0]))) x.overflow = UNCLIPPED; }
        delete x.slug; delete x.attrs; delete x.statedWith; delete x.innerDisabled; delete x.takes; delete x.inner; delete x.glyphs; delete x.layerGlyphs; delete x.texts; delete x.shown; delete x.openBox;
        // an instance's own styling is what this component writes on it: a field whose CSS wins from a rule of the placed
        // component's own (its sheet, a theme) is that component's drawing, whatever the design's root says, never an override
        if (x.kind === 'instance') for (const [f, css] of Object.entries(INSTANCE_CSS)) {
          if (x[f] === undefined) continue;
          // (its opacity compounds its host's and its root's, placedBoxOf: written on either is its own)
          const ats = f === 'opacity' && styledAt(id) !== flowAt(id) ? [styledAt(id), flowAt(id)] : [styledAt(id)];
          let mine = await anyWrites(ats.flatMap((at) => css.map((p) => async (say) => { const [sel, by] = await ruledAt(id, at, p, undefined, say); return instanceWrites(f, sel, by, sel ? null : await authoredValue(L.tab, at, p, styles)); })), (why) => sayUntold(C, why));
          // (an outline on it that is a focus ring is no override: on the toolkit's own page, one written through its ring knob
          // (ringKnobbed, its own naming); on a project's code, whose names are its own, any outline of a focused render)
          if (mine && f === 'ownOutline' && outlineIsRing(L.self, focused, L.self ? [await authoredValue(L.tab, styledAt(id), 'outline', styles), await authoredValue(L.tab, styledAt(id), 'outline-color', styles)] : [])) mine = false;
          if (!mine) delete x[f];
        }
        // (a picture inside it that its component draws itself, at its props, is that component's: ownImage)
        if (x.kind === 'instance' && x.image && ownImage(mainOf(x.component, x.key), x.with, mainOf)) delete x.image;
        // (a drawing the code says is one, by its own markup, is read so first, a rectangle by its structure: drawnShape;
        // the design takes the name back only where it draws a vector with no path, or a line: design-shape, whose rectangle
        // is always the code's own; a box the code does not say is a drawing takes the design's kind, and its shape with
        // it: design-kind, a guess)
        const hasKids = raw.some((r) => r.parent === id), aDrawing = drawnShape(x, { self: !!L.self, unspoken, ellipse }, hasKids);
        A.take(aDrawing ? 'design-shape' : 'design-kind', { anatomy: { [id]: x } }, () => asShape(x, fa, hasKids, fa && (drawnHere()[id] || placedHere(drawnHere(), id, mainOf)), aDrawing));
        drawn[id] = { background: x.background || x.icon || null, color: x.color || null, under: u, border: x.border ? x.border.color : null, box: x.box, layers: !!x.paint };
        delete x.box;
        // (a box with no layout: its padding the sides it has or the code writes, each by its token, ownPaddingRead)
        if (x.padding && !x.layout) { const own = await ownPaddingRead(x.padding, x.rtl, (p) => authoredSide(L.tab, layoutAt(id), p, !!x.rtl, styles), (v, p) => tok('space', v, `${id}.padding`, [p], laidBy)); if (own) x.padding = own; else delete x.padding; }
        if (x.layout) {
          // a 0 padding the code writes is said, as it writes it (paddingSaid)
          // (its padding as written, each side's token: paddingRead)
          // (a side below 0 its children say: its token on the child's margin, insetBy)
          const insetSide = (p) => { const k = Object.entries(paddingCss(x.rtl)).find(([, q]) => q === p)?.[0]; return insetBy[id] && insetBy[id][k]; };
          await paddingRead(x.layout, x.rtl, (p) => authoredSide(L.tab, layoutAt(id), p, !!x.rtl, styles), (v, p) => (insetSide(p) ? tok('space', v, `${id}.padding`, insetSide(p).props, insetSide(p).from) : tok('space', v, `${id}.padding`, [p], laidBy)));
          // a gap below 0 was written as the second child's pull back: its token is there
          const pulled = pulledBy[id];
          if ('gap' in x.layout) x.layout.gap = pulled ? await tok('space', x.layout.gap, `${id}.gap`, pulled.props, pulled.from) : await tok('space', x.layout.gap, `${id}.gap`, [x.layout.direction === 'column' ? 'row-gap' : 'column-gap', 'gap'], laidBy);
          if ('crossGap' in x.layout) x.layout.crossGap = await tok('space', x.layout.crossGap, `${id}.crossGap`, [x.layout.direction === 'column' ? 'column-gap' : 'row-gap', 'gap'], laidBy);
          // (a grid's gaps, each by its longhand as css.mjs writes it)
          if (x.layout.grid) for (const [k, p] of [['rowGap', 'row-gap'], ['columnGap', 'column-gap']]) if (k in x.layout.grid) x.layout.grid[k] = await tok('space', x.layout.grid[k], `${id}.${k}`, [p, 'gap'], laidBy);
        }
        // (its direction, for the border's sides below: right to left, Figma's end is the left)
        const boxRtl = !!x.rtl;
        delete x.rtl;
        // a gradient stroke (css.mjs's border-image): its paint as fillsFromCss reads a gradient layer, every stop named by
        // its token where the code names one; one no Figma paint reads is said
        if (x.border && typeof x.border === 'object' && x.border.image) {
          const im = x.border.image; delete x.border.image;
          const g = await borderGradient(im, async (c) => tok('background', c, `${id}.border`, ['border-image', 'border-image-source']));
          if (g) x.border.color = g; else notes.push(`${id}: border (a border-image no Figma paint reads)`);
        }
        // an angular gradient stroke drawn as a conic ring on the ::after (rules.mjs angularRingRead), every stop named by
        // its token where the code names one, else the raw hex the writer drew (angularRingCss takes no other); one it
        // cannot take back is said
        if (x.conicRing) {
          const o = x.conicRing; delete x.conicRing;
          const ring = angularRingRead(o, o.w, o.h);
          if (!ring) notes.push(`${id}: border (a conic ring on its ::after no Figma stroke reads)`);
          else if (x.border) notes.push(`${id}: border (a conic ring on its ::after beside a stroke of its own)`);
          else {
            const named = async (p) => ({ ...p, stops: await Promise.all(p.stops.map(async (st) => { const c = await tok('background', st.color, `${id}.border`, ['background::after', 'background-image::after']); return { ...st, color: /^(rgba?\(|#)/.test(c) ? st.color : c }; })) });
            x.border = { ...ring, color: Array.isArray(ring.color) ? await Promise.all(ring.color.map(named)) : await named(ring.color) };
          }
        }
        // (a mark's fill read here is its box's, markFill: kept below as its own where nothing replaces it, boxFillKept)
        let boxFill;
        // its fills bottom up (rules.mjs fillsFromCss): the colour, then each layer over it, every colour named by its token
        if (x.paint) {
          const { fills, unread: lost, unsaid = [] } = fillsFromCss(x.background, x.paint.image, { w: x.paint.w, h: x.paint.h }, (c) => !c, { size: x.paint.size, repeat: x.paint.repeat });
          const named = [];
          // (each layer's colour a token only where a var the code wrote names it, tok: written raw, it stays raw)
          for (const [i, f] of fills.entries()) named.push(typeof f === 'string' && /^IMAGE:/.test(f) ? f : typeof f === 'string' ? await tok('background', f, `${id}.background`, ['background-color', 'background', 'background:base', 'background-image'])
            : await (async () => {
              return { ...f, stops: await Promise.all(f.stops.map(async (st) => ({ ...st, color: await tok('background', st.color, `${id}.background`, ['background-image', 'background']) }))) };
            })());
          // (once, however many renders read it)
          for (const why of [...lost, ...unsaid]) once(notes, `${id}: ${why}`);
          // a layer over the colour that is not read: what shows is not the colour alone
          if (lost.length) layered.add(id);
          delete x.paint;
          if (named.length) x.background = named.length === 1 ? named[0] : named;
          boxFill = x.background;
        } else if (x.background) {
          // (a fill the code writes as currentColor, followed up its var chain, painted in the very colour the box
          // inherits, measured: that keyword (to-code writes it); else the token its var chain names (tok))
          // (on the self leg, a glyph ownGlyphColour is run over (saidGlyph, the one set labelGlyphs reads) is no box
          // keywordFill reads: whether its keyword is the glyph's colour is markInherits' decision at this render, below,
          // so a keyword on it at a render is markInherits' alone; a box the code paints that keyword is no surface of its
          // own. Another leg runs no ownGlyphColour: keywordFill reads every box, a mark's too)
          const says = await authoredCurrentColor(L.tab, styledAt(id), 'background', styles);
          const byDesign = glyphKeywordByDesign(L.self, L.figmaOf ? (L.figmaOf(name) || {}).glyphs : null, x);
          const colour = says && !byDesign ? await call(L.tab, (sel) => { const n = document.querySelector(sel); return n ? getComputedStyle(n).color : null; }, styledAt(id)) : null;
          // (where the library holds a variable of that very name, the keyword is never said by it: the two would read alike)
          x.background = !(settings && settings.currentColorToken) && keywordFill(x.background, colour, says) ? 'currentColor' : await tok('background', x.background, `${id}.background`, ['background-color', 'background']);
          boxFill = byDesign && says === true ? undefined : x.background;
        }
        // (a video's own fill, over the colour of its box: videoPaint)
        if (x.video) {
          const { paint, unsaid } = videoPaint(x.video);
          x.background = x.background === undefined ? paint : [].concat(x.background, paint);
          for (const w of unsaid) once(notes, `${id}: ${w}`);
          delete x.video;
        }
        // a paint style the code names by its custom property, and two colours it mixes, said: what is read is what they draw
        { const says = [], paintStyles = L.tokens.paintStyles || [], border = x.border && typeof x.border === 'object';
          if (paintStyles.length) for (const [field, on, props] of [['background', x.background, ['background-color', 'background']], ['border', border, ['border-color', 'border']]]) if (on) says.push(...styleUnsaid(field, (await Promise.all(props.map((p) => authoredVars(L.tab, styledAt(id), p, styles)))).flat(), paintStyles, table, tokenNames));
          if (typeof x.background === 'string' && !/^IMAGE:/.test(x.background)) for (const p of ['background-color', 'background']) { const v = await authoredValue(L.tab, styledAt(id), p, styles), m = mixRead(v), solid = mixedPaint(v, x.background, table, tokenNames); if (solid) { x.background = solid; heldAt.push(...heldIn(`${id}.background`, solid.color ?? solid, v.match(/--[\w-]+/g), table, tokenNames)); break; } if (m && m.mixed) { says.push(`background \`${v}\`: two colours mixed, read as the colour they make`); break; } if (m && m.relative) { says.push(`background \`${v}\`: a colour made from another, its channels or its alpha no paint's opacity says, read as the colour it makes`); break; } }
          for (const w of says) once(notes, `${id}: ${w}`); }
        const icon = await iconColour(x.icon, (v) => tok('icon', v, `${id}.icon`, ['fill', 'color']));
        delete x.icon;
        if (icon !== undefined) {
          // a glyph whose colour the code sets on it, in any render: else it is the colour around it (asIcon)
          const at = `[data-contract-id="${id}"]`;
          // (a reset that hands it on, svg { fill: currentColor } or color: inherit, or a stroke icon's fill: none, sets none of its own)
          const sets = setsColour;
          // (on the toolkit's own page, a colour its rule keys to the mark, a swapped drawing's own (to-code's `::icon=`),
          // is that drawing's, no colour this component sets: markOwn)
          const keyed = async (p) => { const sel = L.self && await authoredSelector(L.tab, at, p, styles); return !!sel && await call(L.tab, markOwn, selectorParts(sel), at); };
          const said = { color: sets(await authoredValue(L.tab, at, 'color', styles)), fill: sets(await authoredValue(L.tab, at, 'fill', styles)) };
          const byMark = { color: said.color && await keyed('color'), fill: said.fill && await keyed('fill') };
          const own = (said.color && !byMark.color) || (said.fill && !byMark.fill);
          if (own) ownIcon.add(id);
          // (and at a combination where the design leaves a placed icon of another library its own colour, one the code
          // sets none on there either has none read there: the colour around it is no override, unstatedHere)
          // (nor where the colour drawn there is the code's rule keyed to the mark alone, the swapped drawing's own colour
          // (to-code's `::icon=`): the code states it is no override there, so none is read, markOwnOnly)
          // (its own box fill is the mark's drawing there too, never kept as the mark's own colour: boxGone)
          // (a mark the code sets no colour on, its own paint followed up its var chain the keyword, where the design paints
          // its glyphs currentColor: that keyword, the code's own statement, never the token the inherited colour resolves
          // to; a mark painted with a token stays that token: markInherits)
        if (iconHere(own, figmaContract ? drawnHere() : null, id, mainOf, byMark)) {
            const paint = figmaContract && await authoredPaintKeyword(L.tab, svgWrap.has(id) ? `${styledAt(id)} > svg` : styledAt(id), boxMark.has(id), styles);
            const kw = markInherits(mark.has(id), own, figmaContract ? drawnHere() : null, id, paint, settings && settings.currentColorToken);
            x.background = kw ? 'currentColor' : icon;
            if (kw) inherited.add(id);
            if (boxFill != null) boxGone.add(id);
          }
          else if (boxFill != null && markOwnOnly(own, byMark)) boxGone.add(id);
        }
        if (boxFillKept(mark.has(id), boxFill, x.background, settings && settings.currentColorToken) && !boxGone.has(id)) boxKept.add(id);
        // (an entry's Placeholder is read from its ::placeholder, its colour and the token it was written with alike)
        // (a text read from its ::placeholder, as the walk marked it, names its token from there too)
        // a text's fills stacked, as css.mjs writes them (background layers clipped to its glyphs,
        // browser-fact:background-clip-text-unprefixed): read back bottom up as a box's are (fillsFromCss), each named by its token
        if (x.textPaint) {
          const { fills, unread: lost, unsaid = [] } = fillsFromCss(x.color, x.textPaint.image, { w: x.textPaint.w, h: x.textPaint.h }, undefined, { size: x.textPaint.size, repeat: x.textPaint.repeat });
          delete x.textPaint;
          for (const why of [...lost, ...unsaid]) once(notes, `${id}: ${why}`);
          const named = [];
          for (const f of fills) named.push(typeof f === 'string' && !/^IMAGE:/.test(f) ? await tok('text', f, `${id}.color`, ['background-color', 'background', 'background-image']) : f);
          x.color = named.length === 1 ? named[0] : named.length ? named : null;
          if (x.color == null) delete x.color;
        } else if (x.color) x.color = await tok('text', x.color, `${id}.color`, [x.placeheld ? 'color::placeholder' : 'color']);
        // each colour run of a text (runsAsDrawn) its token, read off its own span's rule (to-code's `::run=`), and the runs
        // of one colour side by side one, as Figma's own are; fewer than two left, none
        // (parts that differ in more, the walk gives each its type and its link: textParts)
        if (Array.isArray(x.colorRanges) && x.colorRanges.some((r) => r.type)) {
          const parts = [];
          for (const r of x.colorRanges) {
            for (const w of r.type.unsaid || []) once(notes, `${id}: ${w}`);
            await sharesStated(r.type, authoredStated, L.tab, `${styledAt(id)} > [data-run="${r.run}"]`, styles);
            const { fields, unsaid = [] } = codeStyled(r.type, [], L.tokens.textStyles || [], {});
            for (const w of unsaid) once(notes, `${id}: ${w}`);
            parts.push({ start: r.start, end: r.end, color: await tok('text', r.color, `${id}.colorRanges`, ['color'], `${styledAt(id)} > [data-run="${r.run}"]`), fields: { ...fields, ...(r.href && { hyperlink: { type: 'URL', value: r.href } }) } });
          }
          delete x.colorRanges; Object.assign(x, textParts(parts));
        } else if (Array.isArray(x.colorRanges)) {
          const runs = [];
          for (const r of x.colorRanges) {
            const color = await tok('text', r.color, `${id}.colorRanges`, ['color'], `${styledAt(id)} > [data-run="${r.run}"]`), last = runs[runs.length - 1];
            if (last && JSON.stringify(last.color) === JSON.stringify(color) && last.end === r.start) last.end = r.end; else runs.push({ start: r.start, end: r.end, color });
          }
          if (runs.length > 1) x.colorRanges = runs; else delete x.colorRanges;
        }
        delete x.placeheld;
        // a size the code wrote as a token (a column span, the screen's width), and a minimum or maximum (a container's max
        // width, the screen's height): that token, sought on each box the size may be written on (sizeBoxes)
        for (const f of Object.keys(SIZE_CSS)) if (typeof x[f] === 'number') {
          for (const [at, turned] of sizeBoxes(id, x.kind === 'instance' ? flowAt(id) : null)) if (typeof x[f] === 'number') x[f] = await tok('size', x[f], `${id}.${f}`, SIZE_CSS[turned ? otherAxis(f) : f], at);
          if (typeof x[f] !== 'string' && viaVar.has(`${id}.${f}`)) delete x[f];
        }
        // (a corner, fully round or not, is a token only where the var the code wrote names it, tok: never the library's
        // fullest radius, nor a token found by its number)
        for (const w of x.unsaid || []) once(notes, `${id}: ${w}`);
        delete x.unsaid;
        if (x.radiusUnread) { const why = `${id}: border-radius \`${x.radiusUnread}\`: an elliptical corner, Figma's is one radius`; once(notes, why); }
        if (Array.isArray(x.radius)) {
          // a radius per corner (cornersOf), each corner its own token as to-code writes each (css.mjs), a square one 0
          const CORNER = ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'];
          x.radius = await Promise.all(x.radius.map(async (c, i) => (typeof c === 'object' ? await tok('radius', c.radius, `${id}.radius`, [CORNER[i], 'border-radius']) : c === 0 ? 0 : await tok('radius', c, `${id}.radius`, [CORNER[i], 'border-radius']))));
        } else if (x.radius) x.radius = await tok('radius', x.radius, `${id}.radius`, ['border-top-left-radius', 'border-radius']);
        // a square box the code writes with a token (var(--corner-radius-0)): that token, read from its words, where the walk
        // reads corners (a box, never a text or an svg) and all four name it (a corner left unset or written a raw 0 stays
        // unsaid, as cornersOf has it)
        else if (x.radius === undefined && !x.radiusUnread && e.kind !== 'text' && (e.kind !== 'graphic' || mark.has(id))) { const t = await squareCorner((c) => tok('radius', 0, `${id}.radius`, [c])); if (t) x.radius = t; }
        delete x.full; delete x.radiusUnread;
        // an opacity the code writes with a token (var(--state-disabled-opacity)): that token, read from its words, as the
        // percentage its token holds (0.5 is 50); written raw, the number stays
        if (typeof x.opacity === 'number') x.opacity = await opacityRead(x.opacity, async (pct, at) => tok('opacity', pct, `${id}.opacity`, ['opacity'], at), [styledAt(id), flowAt(id)]);
        if (x.clipBox) { const d = figmaContract && [figmaContract.anatomy || {}, ...(figmaContract.variants || []).map((v) => v.add || {})].map((a) => a[id]).find(Boolean), p = pathsOfBox(x.clipBox, d && d.kind);
          // (its corners rounded vertex by vertex, drawn as arcs in its paths: each vertex and radius back, and the radius
          // Figma reads off such a vector, mixed; rules.mjs unroundPaths)
          // (inside a placed component, at any size, its radii alone in the box's pixels and no
          // paths, as the walk records an instance's part: rules.mjs maskOfBox; scaled unevenly, no one radius, unread)
          const o = maskOfBox(p, x.clipBox.maskImage, x.clipBox.width, x.clipBox.height, insidePlaced(raw, id, mark));
          if (o) { const { arcs, ...said } = o; Object.assign(x, said, arcs && (x.radius === undefined || x.radius === 0) ? { radius: 'mixed' } : {}); }
          delete x.clipBox; }
        // the scale an instance's own rule carries (css.mjs), as the design holds it, and said: the code does not draw what
        // it holds at that scale. Written through a hook a component placing this one sets (to-code edgeHooks), the value
        // drawn. Only a placed component has one (Figma's InstanceNode.scaleFactor): an instance, one drawn open (foreign)
        // or an icon the code draws by name or as a mark; on any other element it is said, never read
        { const own = await authoredOwn(L.tab, styledAt(id), FIGMA_SCALE, styles);
          const v = parseFloat(/^\s*var\(/.test(own || '') ? await call(L.tab, ([q, p]) => { const n = document.querySelector(q); return n ? getComputedStyle(n).getPropertyValue(p) : null; }, [styledAt(id), FIGMA_SCALE]) : own);
          const placed = e.kind === 'instance' || typeof e.foreign === 'string' || typeof e.asset === 'string' || mark.has(id);
          if (Number.isFinite(v) && placed) x.scaleFactor = v;
          // (an icon is one drawing its box scales: nothing undrawn)
          if (Number.isFinite(v) && !(typeof e.asset === 'string' || mark.has(id))) once(notes, `${id}: \`${FIGMA_SCALE}: ${v}\`: ${placed ? SCALE_UNDRAWN : 'on no placed component, the only layer Figma scales so; not read'}`); }
        if (x.mixBlend) { if (x.blend === undefined) x.blend = blendFromCss(x.mixBlend); delete x.mixBlend; }
        if (x.isolation) { const b = isolatedBlend(x.isolation, await authoredValue(L.tab, styledAt(id), 'mix-blend-mode', styles), await authoredOwn(L.tab, styledAt(id), FIGMA_STACKS, styles) === 'true'); delete x.isolation; if (b && x.blend === undefined) x.blend = b; }
        if (x.border) {
          const clearRing = x.border.clearRing;
          const raw0 = x.border.width;
          // a width per side where the sides differ: each side's token, 0 where it draws none. The token is the one the code
          // wrote, in a border or in the inset shadow to-code draws a stroke inside the box with (Figma's inside stroke); a
          // side's from whichever of its longhands and border shorthands wins the cascade (sideWinner), never one that lost
          const width = Array.isArray(x.border.width) ? await Promise.all(x.border.width.map((v, i) => (v ? tok('width', v, `${id}.border-width`, strokeProps(x.border, 'width', (boxRtl ? ['top', 'left', 'bottom', 'right'] : ['top', 'right', 'bottom', 'left'])[i])) : 0))) : await tok('width', x.border.width, `${id}.border-width`, strokeProps(x.border, 'width'));
          x.border = { color: await tok('stroke', x.border.color, `${id}.border`, strokeProps(x.border, 'colour')), width, ...(x.border.sides && { sides: x.border.sides }), ...(x.border.align && { align: x.border.align }), ...(x.border.inLayout && { inLayout: true }), ...(x.border.dash && { dash: x.border.dash }), ...(x.border.cap && { cap: x.border.cap }) };
          // (a clear side ring is a stroke only where the code names its colour, a Transparent token as to-code writes
          // one; a raw transparent ring is a placeholder a transition starts from, drawing nothing: no border)
          if (clearRing && typeof x.border.color === 'string' && /^(rgba?\(|transparent$)/.test(x.border.color)) delete x.border;
          lineEdge(x, width, raw0);
        }
        // a vector drawn as an SVG of its paths (`x.vectorSvg`, set by from-code-page.mjs): each path's d, its fill rule the one the sheet writes
        // (windingOf: as written; none written, SVG's initial nonzero, or on the toolkit's own page Figma's NONE), its corners rounded vertex by vertex back off the
        // arcs (rules.mjs unroundPaths), its fill and stroke the path's, their tokens from the sheet's words; the stroke
        // centred, as an SVG strokes and as Figma strokes the vectors drawn so (rules.mjs vectorAsSvg)
        if (x.vectorSvg) {
          const v = x.vectorSvg, rule = String(await authoredValue(L.tab, styledAt(id), 'fill-rule', styles) || '').trim().toUpperCase();
          const ps = v.paths.filter(Boolean).map((d) => ({ windingRule: windingOf(rule, self), data: d }));
          const u = ps.length ? unroundPaths(ps) : null;
          if (u) Object.assign(x, { paths: u.paths, vertexRadii: u.vertexRadii }, x.radius === undefined || x.radius === 0 ? { radius: 'mixed' } : {}); else if (ps.length) x.paths = ps;
          if (v.fill && v.fill !== 'none') x.background = await tok('background', v.fill, `${id}.background`, ['fill']);
          if (v.stroke && v.stroke !== 'none' && px2(v.width) > 0) {
            const { stroke, unsaid } = svgStroke(v);
            for (const w of unsaid) once(notes, `${id}: ${w}`);
            x.border = { color: await tok('stroke', v.stroke, `${id}.border`, ['stroke']), width: await tok('width', px2(v.width), `${id}.border-width`, ['stroke-width']), align: 'center', ...stroke };
          }
          delete x.vectorSvg;
        }
        // an outline is the design's focus ring: a stroke-only box stretched past this one by how far the outline's outer
        // edge clears it, its corners this box's own grown by as much, as to-code's ringOf writes it the other way
        // the box's own outline beside a ring of a box of its own, or a dashed one: its own stroke (css.mjs), its alignment
        // where the outline stands, no focus ring
        // (a clear outline at rest is a placeholder, high contrast's, drawing nothing; and a box with a border of its own
        // keeps it: there the outline is no stroke of the design's)
        // (inside a placed component's insides, an outline is that part's own stroke at any state: insidePlaced)
        // (a design that keeps a ring there keeps it a ring: outlineIsOwn)
        { const inPlaced = insidePlaced(raw, id, mark), ringed = keepsRing(L.drawnFrom || figmaContract, id, settings), own = outlineIsOwn(x, focused, inPlaced, ringed);
          // (a ring the design keeps decides it: taken from the design)
          if (own !== outlineIsOwn(x, focused, inPlaced, false)) A.add('design-keeps-ring', `anatomy.${id}.outline`);
          if (own) { x.ownOutline = x.outline; delete x.outline; } }
        if (x.ownOutline) {
          const o = x.ownOutline, align = o.offset <= -o.width + 0.01 ? 'inside' : o.offset < -0.01 ? 'center' : 'outside';
          x.border = { color: await tok('stroke', o.color, `${id}.outline`, ['outline-color', 'outline']), width: await tok('width', o.width, `${id}.outline-width`, o.auto ? [] : ['outline-width', 'outline']), ...(align !== 'inside' && { align }), ...(o.dashed && { dash: 'dashed' }) };
          // (a stroke an outline draws, never an effect style's ring: kept below where the shadow is a style)
          delete x.ownOutline; x.ownStroke = true;
        }
        // (the browser's own ring where the design draws none: said, no layer. browserRing)
        if (x.outline && x.outline.auto && browserRing(x.outline, L.drawnFrom || figmaContract, id, settings, await outlineRules(L.tab, styledAt(id), styles), combo)) { once(notes, `${id}: ${BROWSER_RING}`); delete x.outline; }
        if (x.outline) {
          const o = x.outline, clear = +(o.offset + o.width).toFixed(2);
          ring.push([id, { kind: 'graphic', shape: 'rectangle', parent: id, position: 'absolute', absolute: { x: -clear, y: -clear, end: -clear, bottom: -clear }, constraints: { horizontal: 'stretch', vertical: 'stretch' },
            // (its tokens where the ring was written: the box's own outline, or its ::after's)
            border: { color: await tok('stroke', o.color, `${id}.outline`, (o.after ? ['outline-color::after', 'outline::after'] : ['outline-color', 'outline'])), width: await tok('width', o.width, `${id}.outline-width`, (o.auto ? [] : o.after ? ['outline-width::after', 'outline::after'] : ['outline-width', 'outline'])) },
            // (its corner: the box's grown by the clear, the token the box's own var names where it holds that number,
            // ringRadius; a full one, rounder than its box, stays full however far out it is drawn, so the token the code
            // writes that corner with where nothing names the grown one)
            // (a full one the code wrote raw is grown too: to-code's ringOf writes the box's corner as the ring's less its
            // clearance, so the box's own corner read as the ring's lost that clearance at each round, 999 to 995 to 991)
            ...(o.radius > 0 && { radius: await ringRadius(o, clear, (v, css) => tok('radius', v, `${id}.ring-radius`, css)) }) }, { after: !!o.after }]);
          delete x.outline;
        }
        // a shadow is the library's effect style that draws it (layers matched by what they draw); none, its css
        // the effect style the code wrote (box-shadow: var(--elevation-raised)), else the one that draws the same layers
        if (x.shadow || x.shadowAll) {
          const at = styledAt(id);
          const said = [...await authoredVars(L.tab, at, 'box-shadow', styles, { leading: true }), ...await layerVars(L.tab, at, 'box-shadow', styles)];
          const effects = L.tokens.effects || [];
          const named = said.length && effects.find((fx) => said.some((v) => writtenAs(v, fx.name)));
          const shadeOf = (l) => shadeIn(table, l);
          const keyOf = (fx) => shadowKey(shadowOrder((fx.layers || []).filter((l) => /SHADOW/.test(l.type))).map((l) => ({ inset: l.type === 'INNER_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: l.color })));
          // a sharp offset layer read as a side's stroke may be the style's own (an inset highlight, a 1px drop): where the
          // whole shadow is a style, or every ring taken is a layer the style the code names draws itself, it is the
          // style's, not a border; a ring the style does not draw (a divider beside an elevation) stays the border
          const theirs = (l) => (named.layers || []).some((nl) => /SHADOW/.test(nl.type) && keyOf({ layers: [nl] }) === shadowKey(cssShadows(l)));
          // (but a shadow that is all strokes, every layer read as a side's, the code naming no style: a border that looks
          // like a style, an inside bottom stroke as a library's `Border bottom` draws it, is the border it was written as)
          const strokesOnly = !named && (x.ringsUsed || []).length && x.ringsUsed.length === cssShadows(x.shadowAll || '').length;
          const whole = x.shadowAll && !strokesOnly && wholeShadowStyle(cssShadows(x.shadowAll), named, effects, shadowKey, shadeOf);
          if (whole || (x.shadowAll && named && (x.ringsUsed || []).length && x.ringsUsed.every(theirs))) { x.shadow = (whole || named).name; if (!x.ownStroke) delete x.border; }
          else if (x.shadow) {
            const hit = named || effects.find((fx) => keyOf(fx) === shadowKey(cssShadows(x.shadow)));
            // (no style draws it: its layers as css.mjs writes an effect with no style, each a shadow's type, offset, blur,
            // spread and colour, the colour the token the code names in its box-shadow, else its value)
            // (each layer's colour from that layer's own text, `box-shadow:layer<i>of<n>`: where it stands is unknown, no
            // property's var names it, and it is read as its value)
            const where = x.shadowAt;
            let layers = hit ? [] : await shadowsWithPlaces(x.shadow, where);
            // (more strokes under the one read: ringStrokes. Never on the toolkit's own page, where css.mjs says a list of
            // strokes and draws none, so such a ring is an effect's)
            if (!hit && !self && x.border && typeof x.border.color === 'string' && !x.border.sides && !x.border.inLayout && !x.border.align) {
              const more = ringStrokes(layers, e.border.width), under = [];
              for (const l of more.strokes) under.push(await tok('stroke', l.color, `${id}.border`, [`box-shadow:layer${l.at}of${where.of}`]));
              if (under.length) { x.border.color = [...under, x.border.color]; layers = more.rest; }
            }
            // (its lengths' tokens, from the layer's own text where the value written lists the layers computed)
            const lines = hit || !where ? [] : splitTop(await authoredValue(L.tab, at, 'box-shadow', styles) || '');
            const lengthsOf = (l) => { const said = l.at != null && lines.length === where.of ? shadowLengths(lines[l.at], l, table, tokenNames) : {};
              heldAt.push(...heldIn(`${id}.shadow`, said, lines[l.at] && lines[l.at].match(/--[\w-]+/g), table, tokenNames)); return said; };
            if (!hit && !layers.length) delete x.shadow; else x.shadow = hit ? hit.name : await shadowLayers(layers, (c, l) => tok('background', c, `${id}.shadow`, l.at == null ? [] : [`box-shadow:layer${l.at}of${where.of}`]), lengthsOf);
            // a ring all round inside the effect style the code names (an elevation that draws its own stroke) is the
            // style's, not a border, where the code writes no ring of its own beside it: no inset layer of its own, and no
            // other custom property that could hold one
            const ownRing = () => import('../parity/values.mjs').then(({ splitTop: st }) => authoredValue(L.tab, at, 'box-shadow', styles).then((v) => st(v || '').some((p) => (/\binset\b/.test(p) && !/^\s*var\(/.test(p)) || (/var\(/.test(p) && !writtenAs((/var\(\s*(--[\w-]+)/.exec(p) || [])[1] || '', named.name)))));
            if (named && x.border && !x.ownStroke && !x.border.sides && !x.border.inLayout && (named.layers || []).some((l) => l.type === 'INNER_SHADOW' && !l.x && !l.y && !l.blur && l.spread > 0) && !(await ownRing())) delete x.border;
          }
        }
        delete x.shadowAll; delete x.shadowAt; delete x.ringsUsed; delete x.ownStroke;
        // the blended layers a ::before draws over the box (css.mjs), on top of its own, each in that ::before's blend
        if (x.blendShadow) {
          const { css: bc, blend } = x.blendShadow; delete x.blendShadow;
          if (typeof x.shadow === 'string') notes.push(`${id}: a blended shadow beside the effect style ${x.shadow}, which the contract holds as one effect style alone`);
          else {
            const lifted = await shadowLayers(await shadowsWithPlaces(bc, null), (c) => tok('background', c, `${id}.shadow`, ['box-shadow::before']));
            x.shadow = { layers: [...((x.shadow && x.shadow.layers) || []), ...lifted.layers.map((l) => ({ ...l, blendMode: blendFromCss(blend).toUpperCase() }))] };
          }
        }
        // a blur, a filter or backdrop-filter that is one blur() (css.mjs): a layer of the shadow, after its shadows
        // (its drop shadows, and a text's text-shadow, are its shadows; its other functions the part's own filter: filterRead)
        { const f = filterRead(x.filterCss), behind = filterRead(x.backdropCss), glyphs = x.textShadow ? cssShadows(x.textShadow) : []; delete x.textShadow;
          const cast = [[glyphs, 'text-shadow'], [f.shadows, 'filter']].filter(([l]) => l.length);
          for (const [list, prop] of cast) {
            if (x.shadow !== undefined) { notes.push(`${id}: a ${prop} beside the shadow already read, which the contract holds as one effect`); continue; }
            // (each shadow's lengths and colour from its own text, castBound; a colour its text names no token for, by the whole value's vars)
            const css = await authoredValue(L.tab, styledAt(id), prop, styles), bound = castBound(prop, css, list, table, tokenNames), of = (l) => bound[list.indexOf(l)];
            const kept = (v) => { heldAt.push(...heldIn(`${id}.shadow`, v, (css || '').match(/--[\w-]+/g), table, tokenNames)); return v; };
            x.shadow = await shadowLayers(list, (c, l) => (of(l).color ? kept(of(l).color) : tok('background', c, `${id}.shadow`, [prop])), (l) => kept(of(l).lengths));
          }
          if (f.rest) x.filter = f.rest;
          for (const why of [...f.unread, ...behind.unread, ...(behind.rest ? [`backdrop-filter \`${behind.rest}\`: the contract has no word for it`] : [])]) once(notes, `${id}: ${why}`); }
        { const blurs = blurLayers(x.filterCss, x.backdropCss); delete x.filterCss; delete x.backdropCss; const was = x.shadow; x.shadow = withBlurs(x.shadow, blurs); if (x.shadow === undefined && was === undefined) delete x.shadow;
          // (beside an effect style's name, a blur the contract cannot hold with it: said, never dropped quietly)
          if (blurs.length && typeof was === 'string') notes.push(`${id}: a blur beside the shadow ${was}, which the contract holds as one effect style alone`); }
        // a part a boolean variable shows or hides per mode (to-code: display through that variable's property): the
        // variable its display names, held where, under each mode's attribute on the part, it computes none exactly where
        // that variable is false (visibleAgrees), each mode read off the page, the attribute put back as it was
        // (asked only of a library whose tokens hold a boolean a mode axis moves: booleansOf, once per tokens)
        if (booleansOf(L.tokens).size) { const v = visibilityOf(await authoredValue(L.tab, styledAt(id), 'display', styles), L.tokens);
          if (v) {
            const displays = await call(L.tab, ([sel, attr, modes]) => { const n = document.querySelector(sel); if (!n) return {}; const was = n.getAttribute(attr), out = {}; try { for (const m of modes) { n.setAttribute(attr, m); out[m] = getComputedStyle(n).display; } } finally { if (was === null) n.removeAttribute(attr); else n.setAttribute(attr, was); } return out; }, [styledAt(id), v.attribute, Object.keys(v.modes)]);
            if (visibleAgrees(v, displays)) x.visible = v.name;
          } }
        // a text style named by the declarations that say it (rules.mjs), else by its values
        // (several it names by one spelling: told apart by the values drawn below, codeStyled)
        const authored = x.type && x.kind === 'text' ? Object.fromEntries(await Promise.all(['font-family', 'font-weight', 'font-size', 'line-height', 'letter-spacing'].map(async (p) => [p, await authoredWidth(L.tab, `[data-contract-id="${id in shown ? id : x.parent}"]`, p, { raw: true, cache: styles })]))) : null;
        const namedHere = authored ? namedStyles(authored, (L.tokens.textStyles || []).map((t) => t.name), (n) => textStyleFields(cssName('', n).slice(2))) : [];
        const fluid = authored && shareOf(authored['font-size'] || '');
        for (const w of [...((x.type && x.type.unsaid) || []), ...(fluid ? [`font-size ${fluid}; read as the px drawn at the width read`] : [])]) once(notes, `${id}: ${w}`);
        const said = namedHere.length === 1 ? namedHere[0] : null;
        if (said) { for (const w of axesUnsaid(x.type)) once(notes, `${id}: ${w}`); x.typography = said; Object.assign(x, x.type.face); delete x.type; }
        if (x.type) {
          const sel = `[data-contract-id="${id in shown ? id : x.parent}"]`;
          await sharesStated(x.type, authoredStated, L.tab, sel, styles);
          // (the toolkit's own rendering writes a style's fields var() for var(): a size it wrote raw is the design's own
          // values, never a style that happens to share them, as a raw colour is never a token guessed by value)
          const raw = self && lengthPx(await authoredWidth(L.tab, sel, 'font-size', { raw: true, cache: styles }), C.remPx) != null;
          const { pick, fields, unsaid = [] } = codeStyled(x.type, namedHere, L.tokens.textStyles || [], { raw, designed: (drawnHere()[id] || {}).typography || null });
          if (pick.tie) ties.push({ at: `${id}.typography`, token: pick.token, tie: pick.tie });
          // (no style: each field the code wrote var() keeps its token)
          const typeVars = pick.token ? {} : Object.fromEntries(await Promise.all(TYPE_VARS.map(async (p) => [p, await authoredVars(L.tab, sel, p, styles)])));
          const kept = pick.token ? { fields, unsaid } : typeBound(x.type, fields, typeVars, table, tokenNames);
          if (!pick.token) for (const [k, v] of Object.entries(kept.fields)) heldAt.push(...heldIn(`${id}.${k}`, v, Object.values(typeVars).flat(), table, tokenNames));
          for (const w of kept.unsaid) once(notes, `${id}: ${w}`);
          Object.assign(x, kept.fields); Object.assign(x, sharedOnce(x)); delete x.type;
        }
        // (two props holding the same words, a value's and a suffix's "Label": the one the design has set this layer first)
        // (inside a placed instance, words a code prop no design prop joins passes down are the words drawn: placedEcho)
        if (x.kind === 'text') { let alike = false; const k = boundText(x.content, id, props, args, figmaContract, joinedProps, wordsSaid, () => { alike = true; }); if (k && placedEcho(id, k, props, partsRead, figmaContract, joinedProps)) A.add('placed-words-echo', `anatomy.${id}.content`); else { if (k && figmaContract && k !== boundText(x.content, id, props, args, null, joinedProps, wordsSaid)) A.add('design-bound-text', `anatomy.${id}.content`); if (alike) A.add('first-prop-for-words', `anatomy.${id}.content`); if (k) x.content = `{${k}}`; } }
        // (and the collections its tokens were read from, where the build writes them per collection: heldBy)
        heldOn(id, x, heldAt);
        anatomy[id] = x;
      }
}

/* The code read at each combination the design draws, field by field against it (main): fills `compare`, `structure` and
   `whens`, and joins a slot in `side.map` where it is filled. */
export async function compareWithDesign({
  judge, whyUnread, elementIn, invisibleBorder, call, L, m, layered, props, defaults, read, base, fromCode, compare,
  structure, whens, side, figma }) {
      // a governed mapping's elements already carry Figma's ids in the walk; a compared library's are found where its selectors land
      const pairs = L.governed ? Object.fromEntries(Object.keys(m.elements).map((k) => [k, k])) : await pairUp(L, m, read, call, defaults);
      // a slot is joined where it is filled: the code's slot that fills the element Figma's slot fills
      for (const [k, p] of Object.entries(figma.props)) {
        const had = (side.map.props || {})[k];
        if (p.type !== 'slot' || typeof had === 'string' || (had && (had.arg || had.code))) continue;
        const fid = Object.keys(figma.anatomy).find((id) => figma.anatomy[id].content === `{${k}}`);
        const filled = fid && pairs[fid] && fromCode.anatomy[pairs[fid]] && String(fromCode.anatomy[pairs[fid]].content || '').match(/^\{(.+)\}$/);
        if (filled && props[filled[1]] && props[filled[1]].type === 'slot') side.map = { ...side.map, props: { ...(side.map.props || {}), [k]: { arg: props[filled[1]].code } } };
      }
      const fDefaults = variantDefaults(figma);
      for (const [k, p] of Object.entries(figma.props)) {
        if (p.role === 'interaction' || !(k in (m.props || {}))) continue;
        for (const v of p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : []) if (v !== p.default && !(((m.props[k] || {}).skip) || []).includes(v)) whens.push({ [k]: v });
      }
      const value = (t, e) => (typeof t === 'string' ? L.value(t, ((e && e.collections) || {})[t], e && e.modesIn) : t);
      for (const when of whens) {
        // a text prop's default is the design's sample copy: the map's fixed sample stands in, as in the code audit
        const all = { ...fDefaults, ...Object.fromEntries(Object.entries(m.props || {}).filter(([, x]) => x && typeof x === 'object' && x.fixed != null).map(([k, x]) => [k, x.fixed])), ...when };
        const single = L.oneWindow ? L.oneWindow(when, fDefaults) : null, from = compare.length;
        if (single && single.excused) { compare.push({ when, figma: 'root', code: 'root', field: `look at ${Object.entries(when).map(([k, v]) => `${k} ${v}`).join(', ')}`, verdict: 'not compared', why: single.why }); continue; }
        const f = inModes(expand(figma, all));
        // the code's own starting values give way to every prop the map drives, under whichever name it
        // drives it (a switch's `checked` set through `defaultChecked`)
        const driven = new Set(Object.values(m.props || {}).flatMap((x) => (typeof x === 'string' ? [x] : x ? [x.arg, x.code].filter(Boolean) : [])));
        // unset first, so the story's own starting value (checked: true) gives way too
        const sent = { ...Object.fromEntries(Object.entries(defaults).filter(([k]) => !driven.has(k))), ...Object.fromEntries([...driven].map((k) => [k, undefined])), ...L.argsOf(all, m) };
        // except a prop the component requires that the map names no value for: it keeps the story's own (the icon
        // sidebar menu item and context menu item action require; unset, they do not draw)
        for (const p of Object.values(props)) if (p.required && sent[p.code] === undefined && (p.type === 'swap' ? defaults[p.code] : p.type === 'string' ? p.sample : undefined) !== undefined) sent[p.code] = p.type === 'swap' ? defaults[p.code] : p.sample;
        // (read at the window the project states for this combination's breakpoint, where it states one)
        const at = L.windowOf ? L.windowOf(all) : null;
        const c = await read(at ? { ...sent, __window: at } : sent);
        for (const [mapped, cid] of Object.entries(pairs).filter(([k]) => !k.includes('@'))) {
          const fid = elementIn(f, mapped, pairs) || mapped;
          if (!f[fid] && !c[cid]) continue;
          // (a layer inside a placed instance the design leaves unsaid at these props is its component's own, drawn there)
          if (!f[fid] && c[cid] && placedOver(f, fid)) continue;
          if (!f[fid] || !c[cid]) { compare.push({ when, figma: fid, code: cid, verdict: f[fid] ? 'code draws none' : 'figma draws none' }); continue; }
          for (const k of ['background', 'color', 'typography', 'radius', 'border']) {
            // a shape Figma draws as an ellipse is a fully round box in code: its roundness is the shape's
            if (k === 'radius' && f[fid].kind === 'graphic' && f[fid].shape === 'ellipse') continue;
            if (!(k in f[fid]) && !(k in c[cid])) continue;
            const fv = k === 'border' && f[fid].border ? { color: f[fid].border.color, width: [].concat(f[fid].border.width)[0] } : f[fid][k] ?? null;
            // a border is compared by its colour and width, as Figma's is read: where it sits (inLayout) is drawing, not paint
            const cv = k === 'border' && c[cid].border ? { color: c[cid].border.color, width: c[cid].border.width } : c[cid][k] ?? null;
            let verdict = JSON.stringify(fv) === JSON.stringify(cv) ? 'same token' : 'differs', why;
            // (a fill or ring Figma says cleared, `none`, and code draws none of: both draw nothing)
            if (verdict === 'differs' && f[fid][k] === CLEARED && noPaintEither(f[fid][k], cv) && (k === 'background' || k === 'border')) verdict = 'same token';
            // another token, or none, that draws the same colour
            // (only a fill read whole: a layer laid over the colour changes what shows, which the colour alone does not say)
            if (verdict === 'differs' && (k === 'background' || k === 'color') && fv && (cv === null || typeof cv === 'string') && !(k === 'background' && layered.has(cid))) {
              // (a token left unread gives its name back, no colour to judge: not compared, with the code audit's reason, but
              // against no paint in code, which differs whatever it is; a
              // paint cleared and a picture are read, and are no one colour)
              const from = (f[fid].collections || {})[fv];
              if (cv !== null && cv !== CLEARED && typeof fv === 'string' && fv !== CLEARED && !/^IMAGE:/.test(fv) && value(fv, f[fid]) === fv && !parseColour(fv)) { verdict = 'not compared'; why = whyUnread(L.tokens, L.mode, k, fv, L.tokenHome ? L.tokenHome(fv, from) : from, f[fid].modesIn); }
              // (a part the reading adds that the walk never drew, a focus ring it builds from an outline, has no colour on screen)
              const d = (c.drawn || {})[cid], got = d && (k === 'color' ? d.color : d.background);
              if (verdict === 'differs' && cv && got && judge({ color: value(fv, f[fid]) }, got, d.under) !== 'differs') verdict = 'same on screen';
            }
            // a border the design does not draw that code draws in a colour its own fill hides, as the audit judges it
            if (verdict === 'differs' && k === 'border' && !fv && c.drawn[cid].border && !c.drawn[cid].layers && invisibleBorder({ 'border-color': c.drawn[cid].border, background: c.drawn[cid].background, under: c.drawn[cid].under })) verdict = 'same on screen';
            compare.push({ when, figma: fid, code: cid, field: k, figmaValue: fv, codeValue: cv, verdict, ...(why && { why }) });
          }
        }
        // (an axis the code is sent nothing new for keeps its rows, each difference saying so)
        if (single) for (const x of compare.slice(from)) if (/^(differs|(code|figma) draws none)$/.test(x.verdict)) x.why = single.why;
      }
      // built differently: where a paired element is another kind of thing, or sits at another depth,
      // or a size comes from padding on one side and a set size on the other — the visual audit judges
      // whether they come out the same, this says how they are made
      const cBase = inModes(base), fBase = inModes(expand(figma, { ...fDefaults, ...Object.fromEntries(Object.entries(m.props || {}).filter(([, x]) => x && typeof x === 'object' && x.fixed != null).map(([k, x]) => [k, x.fixed])) }));
      for (const [mapped, cid] of Object.entries(pairs).filter(([k]) => !k.includes('@'))) {
        const fid = elementIn(fBase, mapped, pairs), f = fid && fBase[fid], c = cBase[cid];
        if (!f || !c) continue;
        const fDepth = fid.split('/').length, cDepth = cid.split('/').length;
        const wraps = fid.split('/').slice(0, -1).filter((seg, i, a) => fBase[a.slice(0, i + 1).join('/')]?.kind === 'instance');
        if (f.kind !== c.kind || fDepth !== cDepth) structure.push(`${fid}: a ${f.kind} ${fDepth > cDepth ? `inside ${wraps.length ? `the ${wraps.map((w) => fBase[fid.split('/').slice(0, fid.split('/').indexOf(w) + 1).join('/')]?.component || w).join(' and ')} instance` : `${fDepth - cDepth} more layer(s)`}` : ''} in Figma; a ${c.kind} (${cid}) in code`);
        const row = heightRow(fid, f, c, value);
        if (row) structure.push(row);
      }
}

/* How a paired element comes to its height where a set height is on either side and the two paddings differ, else null.
   A padding token left unread (`value` gives its name back) is never compared: the row says which, so it is not taken
   as the same. `value(token, element)` reads a token in the collection that element binds it in. */
export function heightRow(fid, f, c, value) {
  if (f.minHeight == null && c.minHeight == null) return null;
  const pad = (e) => boxPadding(e) ? ['top', 'bottom'].map((k) => value(boxPadding(e)[k], e) || 0) : [0, 0];
  const [fp, cp] = [pad(f), pad(c)], unread = [...new Set([...fp, ...cp].filter((x) => Number.isNaN(Number(x))))];
  if (unread.length) return `${fid}: its padding is not compared, the value of ${unread.join(' and ')} not read`;
  return fp[0] !== cp[0] || fp[1] !== cp[1] ? `${fid}: its height from ${f.minHeight != null ? `a set height of ${value(f.minHeight, f)}` : `padding (${fp[0]} top, ${fp[1]} bottom)`} in Figma, from ${c.minHeight != null ? `a set height of ${c.minHeight}` : `padding (${cp[0]} top, ${cp[1]} bottom)`} in code` : null;
}
/* A wrapper the markup needs (a list's li) that the design does not draw, holding one layer at that layer's size and
   styling nothing: drawn the same without it, so it is taken out of `anatomy` and its layer sits where it sat, giving way
   as far as it did (its shrink is the place's, as its order is, never the one read inside it). `design` the design's
   anatomy, `said(id)` whether a variant says anything of a part. Returns the ids taken out. Tested by test-from-code.mjs. */
export function dropWrappers(anatomy, design, said) {
  const out = [];
  for (const [id, e] of Object.entries(anatomy)) {
    if (e.kind !== 'container' || design[id] || !e.parent || !design[e.parent] || said(id)) continue;
    if (Object.keys(e).some((k) => !['kind', 'parent', 'order', 'width', 'height', 'name', 'flexShrink'].includes(k))) continue;
    const held = Object.entries(anatomy).filter(([, c]) => c.parent === id);
    if (held.length !== 1 || ['width', 'height'].some((d) => typeof e[d] === 'number' && e[d] !== held[0][1][d])) continue;
    const [cid, { flexShrink: _, ...own }] = held[0];
    delete anatomy[id];
    anatomy[cid] = { ...own, parent: e.parent, order: e.order, ...(e.flexShrink !== undefined && { flexShrink: e.flexShrink }) };
    out.push(id);
  }
  return out;
}

/* Where a governed mapping gives the design's layers, the code's contract said as the design says it: its names, keys,
   order and samples (main). Changes `fromCode` in place. */
export function takeDesignNames({
  name, L, official, settings, figmaContract, contracts, ownIcon, boxKept, boxGone, inherited, A, notes,
  keyOfPlaced, keyFromCode, declared, mainOf, base, fromCode, compare, side }) {
    if (L.governed && figmaContract) {
      // the boxes each layer was drawn at, under the ids the layers end with
      let boxesBy = (base && base.drawn) || {};
      // ids the code's markup named, renamed to the design's (a layer and everything under it), wherever an id is said
      const renameIds = (map) => {
        const to = (id) => { if (typeof id !== 'string') return id; for (const [a, b] of Object.entries(map)) if (id === a || id.startsWith(`${a}/`)) return b + id.slice(a.length); return id; };
        const field = (k) => { const i = k.indexOf('.'); return i < 0 ? to(k) : to(k.slice(0, i)) + k.slice(i); };
        const els = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, e]) => [to(k), e && e.parent ? { ...e, parent: to(e.parent) } : e]));
        fromCode.anatomy = els(fromCode.anatomy);
        for (const v of fromCode.variants) {
          if (v.set) v.set = Object.fromEntries(Object.entries(v.set).map(([k, x]) => [field(k), /\.parent$/.test(k) ? to(x) : x]));
          if (v.add) v.add = els(v.add);
          if (v.remove) v.remove = v.remove.map(to);
        }
        for (const p of Object.values(fromCode.props)) for (const l of ['shows', 'sets', 'swaps']) if (Array.isArray(p[l])) p[l] = p[l].map(to);
        boxesBy = els(boxesBy);
      };
      const kids = (o, id) => Object.entries(o).filter(([, e]) => e.parent === id);
      // a code prop the mapping joins to a design prop of another name takes the design's key, name and values (joinedPropKeys)
      // (self: first the key the code's own label gives each argument its markup renamed: declaredKeys, declared)
      const labels = L.figmaOf ? (L.figmaOf(name) || {}).props : null;
      if (L.self && L.figmaOf && declaredKeys(fromCode, (L.figmaOf(name) || {}).renamed)) declared.add('prop-keys');
      joinedPropKeys(fromCode, figmaContract.props, (side.map || {}).props, { notes, add: (k) => A.add('joined-prop', k), said: labels });
      // a code boolean that is a value of one of the design's enums (a button's Loading, which the design draws as
      // State=Loading): the enum takes the value, and the boolean goes; a combination the design cannot draw (loading
      // while hovered) goes with it. Matched by name, where the code's enum lacks the value and nothing else is named so
      booleansAsEnumValues(fromCode, figmaContract.props, (L.m || {}).axes, (k) => A.add('boolean-as-enum-value', k));
      const said = (id) => fromCode.variants.some((v) => Object.keys(v.set || {}).some((k) => k.split('.')[0] === id) || Object.values(v.set || {}).includes(id) || (v.add || {})[id] || Object.values(v.add || {}).some((c) => c && c.parent === id) || (v.remove || []).includes(id));
      for (const id of dropWrappers(fromCode.anatomy, figmaContract.anatomy, said)) A.add('dropped-wrapper', `anatomy.${id}`);
      // another component's instance the markup named by its component (sidebarMenuItem), where the design holds the
      // same number of that component's instances under the same parent: each takes the design's id, in order
      {
      const groups = {};
      // (one already under a design id counts too: button and button2 against the design's button and button_2)
      for (const [id, e] of Object.entries(fromCode.anatomy)) if (e.kind === 'instance' && e.component && e.parent) (groups[`${e.parent}\u0000${e.component}`] = groups[`${e.parent}\u0000${e.component}`] || []).push(id);
      const map = {};
      for (const [g, ids] of Object.entries(groups)) {
        const [parent, component] = g.split('\u0000');
        const theirs = kids(figmaContract.anatomy, parent).filter(([, e]) => e.kind === 'instance' && e.component === component).sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0)).map(([k]) => k);
        const ours = ids.sort((a, b) => (fromCode.anatomy[a].order ?? 0) - (fromCode.anatomy[b].order ?? 0));
        const taken = (k) => fromCode.anatomy[k] || fromCode.variants.some((v) => (v.add || {})[k]);
        if (ours.every((k) => figmaContract.anatomy[k]) || theirs.length !== ours.length || !theirs.every((k) => !taken(k) || ours.includes(k))) continue;
        ours.forEach((k, i) => { if (k !== theirs[i]) map[k] = theirs[i]; });
      }
      if (Object.keys(map).length) renameIds(map);
      // (once per instance renamed, not per field its subtree moves)
      for (const b of Object.values(map)) A.add('instance-ids-in-order', `anatomy.${b}`);
      }
      {
      // (self: a slot the module says it answers to, by name with the design's settings and preferred instances, read
      // from the code first: labelSlots, declared; what that leaves the same is nothing for the design to give)
      if (L.self && L.figmaOf && labelSlots(fromCode.props, (L.figmaOf(name) || {}).props)) declared.add('slot-labels');
      for (const [k, p] of Object.entries({ ...fromCode.props })) {
        // a slot of words, or a word prop under the code's name (button's children, the design's Label)
        if (p.type !== 'slot' && p.type !== 'string') continue;
        // (in the base anatomy, or added by a variant: a slot or a text a boolean shows, the design's Actions slot under
        // Show action footer; the base first, then the variants in order, the first that adds an id keeping it)
        // (in that order as the keys are walked too: a find takes the base's own layer before a variant's, tabs' Content
        // slot before the list a variant adds inside it)
        const added = (c) => { const o = { ...c.anatomy }; for (const v of c.variants || []) for (const [id, e] of Object.entries(v.add || {})) if (!(id in o)) o[id] = e; return o; };
        const el = Object.entries(added(fromCode)).find(([, e]) => e.content === `{${k}}` && e.kind === 'text');
        const fa = el && added(figmaContract)[el[0]];
        const fk = fa && fa.kind === 'text' && (/^\{(.+)\}$/.exec(fa.content || '') || [])[1];
        const fp = fk && figmaContract.props[fk];
        if (!fp || fp.type !== 'string' || (fk === k ? p.type === 'string' : fromCode.props[fk])) {
          // a slot the design draws as a slot of its own name (children, the design's Options slot): that slot, with
          // the design's settings and preferred instances, as a slot's are the design's to state
          const sl = p.type === 'slot' && Object.entries(added(fromCode)).find(([, e]) => e.content === `{${k}}` && e.kind === 'slot');
          const sa = sl && added(figmaContract)[sl[0]];
          const sk = sa && sa.kind === 'slot' && (/^\{(.+)\}$/.exec(sa.content || '') || [])[1];
          const sp = sk && figmaContract.props[sk];
          if (!sp || sp.type !== 'slot' || (sk !== k && fromCode.props[sk])) continue;
          // (one the code's label already gave every field the design's holds, under its key, takes nothing)
          if (sk === k && slotSaid(p, sp)) continue;
          // (once per prop, not per field its rename moves)
          A.add('design-prop-for-words', `props.${sk}`);
          notes.push(...declaredLost(p, sp, labels, 'design-prop-for-words'));
          if (sk === k) { fromCode.props[k] = { ...sp, code: p.code, ...(p.required && { required: true }) }; continue; }
          delete fromCode.props[k];
          fromCode.props[sk] = { ...sp, code: p.code, ...(p.required && { required: true }) };
          const swap = (x) => JSON.parse(JSON.stringify(x).split(`"{${k}}"`).join(`"{${sk}}"`));
          fromCode.anatomy = swap(fromCode.anatomy); fromCode.variants = swap(fromCode.variants);
          continue;
        }
        delete fromCode.props[k];
        fromCode.props[fk] = { type: 'string', code: p.code, default: fp.default, ...(p.required && { required: true }) };
        A.add('design-prop-for-words', `props.${fk}`);
        notes.push(...declaredLost(p, fromCode.props[fk], labels, 'design-prop-for-words'));
        const swap = (x) => JSON.parse(JSON.stringify(x).split(`"{${k}}"`).join(`"{${fk}}"`));
        fromCode.anatomy = swap(fromCode.anatomy); fromCode.variants = swap(fromCode.variants);
      }
      }
      // a slot holds the design's sample (its Context menu items), as a text prop holds the design's sample words: the
      // code's slot holds whatever its caller passes, so a reading has nothing of its own to put there
      const under = (o, top) => Object.keys(o).filter((id) => { let x = o[id] && o[id].parent, n = 0; while (x && x !== top && n++ < 50) x = o[x] && o[x].parent; return x === top; });
      A.take('slot-sample', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        const sample = fe && under(figmaContract.anatomy, id);
        // all of it or none: an id the code already uses elsewhere would take the sample's children
        if (e.kind !== 'slot' || !fe || fe.kind !== 'slot' || under(fromCode.anatomy, id).length || sample.some((k) => fromCode.anatomy[k])) continue;
        for (const k of sample) {
          const c = JSON.parse(JSON.stringify(figmaContract.anatomy[k]));
          // the sample's words, not a binding to a prop of the design's this component does not have
          const ref = typeof c.content === 'string' && /^\{(.+)\}$/.exec(c.content);
          if (ref && !fromCode.props[ref[1]]) c.content = (figmaContract.props[ref[1]] || {}).default ?? '';
          delete c.shownBy; delete c.text;
          fromCode.anatomy[k] = c;
        }
      }
      });
      // a glyph the code draws where the design draws an icon component's instance (Icon/house): that component at the
      // code's glyph, sized as the code sizes it, so the drawing places the library's icon, not a frame
      const figmaEl = (id) => figmaContract.anatomy[id] || (figmaContract.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
      const mainsOfAll = req('./derive.cjs').byComponentName(contracts);
      // (self: each mark the module names as a design component is that component's instance, read from the code, with the
      // key it says: labelGlyphs; what follows reads only the rest of it, its size and its colour)
      // (and each swap's key, by the component drawn there: which props are swaps, the placed component's own to say)
      const saidGlyphs = L.self && L.figmaOf ? labelGlyphs(fromCode, (L.figmaOf(name) || {}).glyphs, swapReading(mainOf, figmaNamesOf(official.values()), keyFromCode, keyOfPlaced, A)) : new Set();
      if (saidGlyphs.size) declared.add('glyph-instances');
      // (self: such a mark the code sets no colour on of its own takes the colour around it, no override of the placed
      // icon: to-code writes a colour the design sets on an icon, or inside it, as the icon's own color; read from the
      // code, so what asIcon would drop on the design's word is gone first: ownGlyphColour)
      const ownColour = ownColourIds(ownIcon, boxKept, boxGone);
      if (L.self && ownGlyphColour(fromCode, saidGlyphs, ownColour, inherited)) declared.add('glyph-colour');
      const asIcon = (id, e, when = null) => {
        const fe = figmaEl(id), said = saidGlyphs.has(e);
        // (an icon in a folder, Icon/house, or one named bare, as a library that keeps its icons unfoldered names them: Add)
        if (!said && (!e || e.kind !== 'graphic' || !e.asset || !fe || fe.kind !== 'instance' || !fe.component)) return;
        let swapped = false, wrapped = false, whole = null;
        if (!said) {
          // a layer a swap shows draws the design's own glyph there (button's house), as the swap's content is a choice
          swapped = Object.values(fromCode.props).some((p) => p.type === 'swap' && (p.shows || []).includes(id));
          // else only where the design's component is that glyph, or its set holds it elsewhere in the design: an
          // instance of another kind (Avatar/Small) or a glyph outside the set (a logo) stays the code's graphic
          // a glyph named whole (to-markup's mark says Icon/house) is that name; one named alone (house) is in the design's set
          const set = fe.component.split('/').slice(0, -1).join('/'), named = (whole = (g) => (!set || g.startsWith(`${set}/`) ? g : `${set}/${g}`))(e.asset);
          // (with no folder to scope it, only a component the design places, never any word of it: a layer named Close)
          const placed = () => [figmaContract.anatomy, ...(figmaContract.variants || []).map((v) => v.add || {})].flatMap((a) => Object.values(a).map((x) => x.component))
            .concat(swapsOf(figmaContract).map((x) => x.component));
          const held = (n) => fe.component === n || (set ? JSON.stringify(figmaContract).includes(JSON.stringify(n)) : placed().includes(n));
          // and every glyph a variant changes it to, held the same way, or the whole layer stays the code's graphic
          const glyphs = fromCode.variants.map((v) => (v.set || {})[`${id}.asset`]).filter((g) => typeof g === 'string');
          // a wrapper the library does not hold whose own prop names the glyph it places (a <icon>: Warning): that
          // wrapper, its prop at the glyph the code draws, in the design's spelling, where every glyph drawn is one the
          // design gives that prop (to-markup marks the glyph, swapKeysOf)
          // (where the design lists nothing inside it, a placed component's own contract that does: its nearest)
          const keysOf = () => { const ks = swapKeysOf(figmaContract, id), segs = id.split('/'); for (let i = segs.length - 1; !ks.size && i > 0; i--) { const h = figmaEl(segs.slice(0, i).join('/')), m = h && h.kind === 'instance' && mainOf(h.component, h.key); if (m) return swapKeysOf(m, segs.slice(i).join('/')); } return ks; };
          // (and the glyph a placed component draws there of its own, where the design overrides it and code cannot pass the
          // override: that glyph, read as such, so the override stays the difference it is)
          const host = (() => { const segs = id.split('/'); for (let i = segs.length - 1; i > 0; i--) { const h = figmaEl(segs.slice(0, i).join('/')), m = h && h.kind === 'instance' && mainOf(h.component, h.key); if (m) return { m, rel: segs.slice(i).join('/') }; } return null; })();
          wrapped = !swapped && !mainOf(fe.component, fe.key) && wrapGlyph(id, e, fromCode.variants, [...keysOf()], [...withsOf(figmaContract, id), ...(host ? withsOf(host.m, host.rel) : [])]);
          if (!swapped && !wrapped && (!held(named) || !glyphs.every((g) => held(whole(g))))) return;
          e.kind = 'instance'; e.component = swapped || wrapped ? fe.component : named; delete e.asset;
          // (with the design's key, so it stays that icon and is never a same-named component of the library: designKeyOf)
          { const k = designKeyOf(figmaContract, fe, e.component); if (k) e.key = k; else delete e.key; }
        }
        // the glyph's own size the mark says (to-markup's data-icon-size): its set's variant, as Figma's Size
        if (e.iconSize) { e.with = { ...(e.with || {}), Size: e.iconSize }; delete e.iconSize; }
        // a colour it only takes from around it is no override of the placed icon: the design leaves it the icon's own
        // (where the design sets the icon's colour, on it or inside it, the code's is read as drawn and compared)
        // (a colour inside a component the library holds no contract for is that component's own: designSetsColour)
        // (but one whose own colour the library knows without a contract of it, an icon its placing contracts record the
        // glyph colour of, keeps the colour read: held to that colour, as code drawn in another is a difference: glyphKnown)
        if (!ownColour.has(id) && !designSetsColour(figmaContract, id, mainOf)) dropAround(id, e, fromCode.variants, mainOf);
        // a variant that changes the glyph (an alert's error icon) changes the component in the same set, with its key
        // (one the code said is an instance: only the glyphs its module names change it, labelGlyphs; another is left as read)
        if (!said && !swapped && !wrapped) for (const v of fromCode.variants) if (v.set && typeof v.set[`${id}.asset`] === 'string') { v.set[`${id}.component`] = whole ? whole(v.set[`${id}.asset`]) : v.set[`${id}.asset`]; delete v.set[`${id}.asset`]; const k = swapKeyOf(figmaContract, e.key, v.set[`${id}.component`]); if (k === undefined) delete v.set[`${id}.key`]; else v.set[`${id}.key`] = k; }
        // a colour the component placed draws its glyph in itself is no override (after the swaps above, so each variant is
        // held to the component it places)
        // (a layer a design's instance prop swaps: its mark states no props, held to the design's placement there, in
        // each combination)
        // (the design's own prop, or one of a component it places, as an icon button's icon swaps its content/icon:
        // propSwapped; a mark a code variant adds, at that variant's props)
        // (not the project's own icon drawn in place, to-markup's data-own-icon: its colour is read as drawn, never
        // cleared by the design's record of it, and eval.mjs holds the icon's own colour said two ways the same, ownColourRows)
        if (!e.ownIcon) dropOwnGlyph(id, e, fromCode.variants, mainsOfAll, fe && propSwapped(figmaContract, id, mainOf) ? figmaContract : null, when);
      };
      A.take('icon-as-instance', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) asIcon(id, e);
      for (const v of fromCode.variants) for (const [id, e] of Object.entries(v.add || {})) asIcon(id, e, v.when || {});
      swappedMark(fromCode, figmaContract);
      });
      markColourInside(fromCode, mainOf, atProps, notes);
      modesInside(fromCode, mainOf, atProps, notes);
      // a swap that shows a layer the design shows and swaps: the design's boolean and swap names
      A.take('swap-names', fromCode, () => {
      for (const p of Object.values(fromCode.props)) {
        if (p.type !== 'swap' || !p.shows) continue;
        // only a design prop that covers this swap alone: one that also shows another of the code's swaps names neither
        const swaps = Object.values(fromCode.props).filter((q) => q.type === 'swap' && q.shows);
        const alone = (list) => swaps.filter((q) => q.shows.some((x) => (list || []).includes(x))).length === 1;
        const fb = Object.values(figmaContract.props).find((q) => q.type === 'boolean' && (q.shows || []).some((x) => p.shows.includes(x)) && alone(q.shows));
        const fs = Object.values(figmaContract.props).find((q) => (q.type === 'instance' || q.type === 'swap') && (q.swaps || []).some((x) => p.shows.includes(x)) && alone(q.swaps));
        if (fb) p.showName = fb.figma;
        if (fs) p.swapName = fs.figma;
        // shown at the design's own glyph, where the code offers it (button's house)
        const at = p.shows.map(figmaEl).find((x) => x && x.component);
        const g = at && at.component.split('/').pop();
        if (g && p.glyph) p.glyph = g;
      }
      });
      // a text that hugs its words aligns them nowhere: it takes the design's alignment, as it renders the same
      A.take('text-align', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        if (e.kind === 'text' && fe && fe.kind === 'text' && fe.textAlign && e.textAlign !== fe.textAlign && (e.width == null || e.width === 'hug')) e.textAlign = fe.textAlign;
      }
      });
      // spacing between paragraphs on words that are one paragraph draws nothing in any page (rules.mjs oneParagraph): the
      // design's, as it renders the same (eval.mjs COMPLEMENT, witnessed there)
      // (each part where it stands: the base anatomy, a variant's additions, and a variant's set of the field, the design's
      // variant of the same props, its part held one paragraph there)
      A.take('one-paragraph-spacing', fromCode, () => {
      const one = (e, fe) => { if (oneParagraph(e) && oneParagraph(fe)) for (const k of PARAGRAPH_SPACING) if (fe[k] != null && e[k] == null) e[k] = fe[k]; };
      for (const [id, e] of Object.entries(fromCode.anatomy)) one(e, figmaContract.anatomy[id]);
      for (const v of fromCode.variants || []) {
        const fv = (figmaContract.variants || []).find((x) => sameWhen(x.when, v.when)) || {};
        for (const [id, e] of Object.entries(v.add || {})) one(e, (fv.add || {})[id] || figmaContract.anatomy[id]);
        for (const [k, x] of Object.entries(fv.set || {})) {
          const m = /^(.+)\.(paragraphSpacing|listSpacing)$/.exec(k), id = m && m[1];
          if (!m || (v.set && k in v.set)) continue;
          const e = (v.add || {})[id] || fromCode.anatomy[id], fe = (fv.add || {})[id] || figmaContract.anatomy[id];
          const words = (c, set) => (c && set && `${id}.content` in set ? { ...c, content: set[`${id}.content`] } : c);
          if (oneParagraph(words(e, v.set)) && oneParagraph(words(fe, fv.set))) v.set = { ...(v.set || {}), [k]: x };
        }
      }
      });
      // the design's name for the component, not the code folder's (Board card, not Board-card)
      A.take('component-name', fromCode, () => {
      fromCode.component = figmaContract.component;
      });
      // a value the code draws as the design does, written raw or left unset (a 0 padding, no radius), takes the
      // design's token for it: the drawing binds what the design binds. The compare above keeps what the code wrote
      const val = (t, id) => { const on = valueOn(L.value, fromCode.anatomy[id], modesAt(fromCode.anatomy, id)); return isToken(t, on) ? on(t) : t; };
      // a size the design states that the code renders the same: hug or fill where the code sets no size of its own
      // (an instance hugs what it holds), a number where the code's box is that number
      const boxes = boxesBy;
      A.take('design-size', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id], box = boxes[id] && boxes[id].box;
        if (!fe || fe.kind !== e.kind) continue;
        for (const [dim, i] of [['width', 0], ['height', 1]]) {
          const want = fe[dim], have = e[dim];
          // (a number read that the compare already holds the same as the design's, rules.mjs sameAsRead, stays as read: the
          // served 14.666672 of a 14.666667, a box's 14.67; never the design's written in its place)
          if (typeof have === 'number' && sameAsRead(have, want)) continue;
          // fill only where the box spans its parent's room (its box less the parent's padding on that axis)
          const pe = e.parent && fromCode.anatomy[e.parent], pb = e.parent && boxes[e.parent] && boxes[e.parent].box;
          const pad = boxPadding(pe) ? (i ? ['top', 'bottom'] : ['start', 'end']).reduce((t, k) => t + (+val(boxPadding(pe)[k], e.parent) || 0), 0) : 0;
          // on the parent's main axis the room is what its other children and gaps leave
          const main = pe && pe.layout && (pe.layout.direction === 'column' ? 1 : 0) === i;
          const sibs = main ? Object.entries(fromCode.anatomy).filter(([k, o]) => k !== id && o.parent === e.parent && boxes[k] && boxes[k].box) : [];
          const taken = sibs.reduce((t, [k]) => t + boxes[k].box[i], 0) + (sibs.length ? sibs.length * (+val(pe.layout.gap, e.parent) || 0) : 0);
          // and a css border takes room too
          const edge = pe && pe.border && pe.border.inLayout ? 2 * (+val([].concat(pe.border.width)[0], e.parent) || 0) : 0;
          const fills = box && pb && box[i] >= pb[i] - pad - edge - taken - 1;
          // hug and fill are the code's own, read from its css above; only a number the box renders at takes the design's
          if (typeof want === 'number' && box && Math.abs(box[i] - want) < 0.5 && (have == null || have === 'hug' || typeof have === 'number')) e[dim] = want;
        }
      }
      });
      // (the design as drawn at a combination, for the modes its part `id` is in there)
      const drawnAt = new Map(), designAt = (when = {}) => { const k = JSON.stringify(when); if (!drawnAt.has(k)) drawnAt.set(k, expand(figmaContract, { ...variantDefaults(figmaContract), ...when })); return drawnAt.get(k); };
      const zeroFill = (e, fe, id, when) => zeroTokens(e, { ...fe, modesIn: modesAt(designAt(when), id) }, L.value);
      A.take('design-zero-token', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        if (fe && zeroKin(fe.kind, e.kind)) zeroFill(e, fe, id);
      }
      });
      // and what a variant layer adds or sets whole (a layout set in one variant), held to the design's same part
      // the design's same part in its variant of the same props where it has one (its own tokens there), else its base
      const designOf = (id, when) => {
        const dv = (figmaContract.variants || []).find((x) => sameWhen(x.when, when));
        if (dv && (dv.add || {})[id]) return dv.add[id];
        const base = figmaContract.anatomy[id] || (figmaContract.variants || []).map((x) => (x.add || {})[id]).find(Boolean);
        const layout = dv && (dv.set || {})[`${id}.layout`];
        return base && layout && typeof layout === 'object' ? { ...base, layout } : base;
      };
      A.take('design-zero-token', fromCode, () => {
      for (const v of fromCode.variants || []) {
        if (undrawnLayer(v.when, figmaContract)) continue;
        for (const [id, e] of Object.entries(v.add || {})) { const fe = designOf(id, v.when); if (fe && zeroKin(fe.kind, e.kind)) zeroFill(e, fe, id, v.when); }
        for (const [k, val] of Object.entries(v.set || {})) {
          // a corner a variant takes away (null), where the design binds a zero corner: that token (the one the design's
          // same variant sets there first, a 0 the base does not have)
          if (k.endsWith('.radius') && (val == null || val === 0)) { const dv = (figmaContract.variants || []).find((x) => sameWhen(x.when, v.when)), own = dv && (dv.set || {})[k], fe = own !== undefined ? { ...designOf(k.slice(0, -'.radius'.length), v.when), radius: own } : designOf(k.slice(0, -'.radius'.length), v.when), holder = {}; if (fe) { zeroFill(holder, fe, k.slice(0, -'.radius'.length), v.when); if (holder.radius !== undefined) v.set[k] = holder.radius; } continue; }
          if (!k.endsWith('.layout') || !val || typeof val !== 'object') continue;
          const id = k.slice(0, -'.layout'.length), fe = designOf(id, v.when), holder = { layout: val };
          if (fe) { zeroFill(holder, fe, id, v.when); v.set[k] = holder.layout; }
        }
      }
      });
      // stacking first on top, as the design does, at each combination where the box draws one child or none
      // (tagged by stackPaths: a layout the code draws but for its stacking, by that one field)
      { const was = JSON.parse(JSON.stringify(fromCode)); stackLikeDesign(fromCode, figmaContract, L.value, mainOf, settings, { ownPage: !!L.self }); A.add('stack-like-design', ...stackPaths(was, JSON.parse(JSON.stringify(fromCode)))); }
      // an opacity the code writes raw (0.5 when disabled) takes the design's opacity token that holds it, where exactly
      // one the design uses does (a number a layer's opacity is bound to is a percent whatever its size,
      // figma-fact:opacity-variable-counts-to-100: 50 is 0.5)
      const opacities = new Set();
      const seek = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (/(^|\.)opacity$/.test(k) && typeof v === 'string' && v.includes('/')) opacities.add(v); else seek(v); } };
      seek(figmaContract.anatomy); seek(figmaContract.variants);
      const opacityToken = (n, id) => { const hit = [...opacities].filter((t) => { const v = Number(val(t, id)); return v === +(n * 100).toFixed(3); }); return hit.length === 1 ? hit[0] : null; };
      const adopt = (o, key, id) => { if (typeof o[key] === 'number') { const t = opacityToken(o[key], id); if (t) o[key] = t; } };
      A.take('opacity-token', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) adopt(e, 'opacity', id);
      for (const v of fromCode.variants) {
        for (const k of Object.keys(v.set || {})) if (/\.opacity$/.test(k)) adopt(v.set, k, k.slice(0, -'.opacity'.length));
        for (const [id, e] of Object.entries(v.add || {})) adopt(e, 'opacity', id);
      }
      });
      // the name the code's mapping gives each enum (its axis), before the design's is looked for
      axisNames(fromCode.props, L.m && L.m.axes);
      A.take('design-enum-order', fromCode, () => {
      for (const p of Object.values(fromCode.props)) {
        if (p.type !== 'enum') continue;
        const low = (v) => String(v).toLowerCase();
        const same = (q) => q.type === 'enum' && q.values.length === p.values.length && q.values.every((v) => p.values.some((w) => low(w) === low(v)));
        // exactly one design enum with these words, and no other code enum with them: else the name is a guess
        const hits = Object.values(figmaContract.props).filter(same);
        const words = (q) => q.values.map(low).sort().join();
        const twins = Object.values(fromCode.props).filter((q) => q.type === 'enum' && words(q) === words(p));
        // the design's order where any design enum has these words; its name only where that one is certain
        if (hits.length) p.values = hits[0].values.map((v) => p.values.find((w) => low(w) === low(v)));
        const fp = hits.length === 1 && twins.length === 1 ? hits[0] : null;
        // and its name: the design's Hierarchy for the code's variant, where the values are the same words
        if (fp && fp.figma) p.figma = fp.figma;
      }
      });
      // and every other prop the mapping joins to a design prop of its kind: under the design's own name (isBold, ✏️ label),
      // never one made up by convention for the code's; first the names the code's own module says (self: the toolkit's
      // markup labels each argument with its design prop, propNames), declared, and only the rest taken from the design
      if (L.figmaOf && propNames(fromCode.props, (L.figmaOf(name) || {}).props)) declared.add('prop-names');
      A.take('joined-names', fromCode, () => {
      joinedNames(fromCode.props, figmaContract.props, (side.map || {}).props);
      });
      // a fill or colour the code draws as nothing where the design binds a token that draws the same (a tertiary
      // button's ghost-rest, which is see-through): the design's token, at that combination and every one that holds it
      A.take('see-through-fill', fromCode, () => {
      for (const r of compare) {
        const seeThrough = (t) => { const drawn = designAt(r.when), part = drawn[r.figma] || {}; return seeThroughIn(valueOn(L.value, part, modesAt(drawn, r.figma)), t); };
        if (r.codeValue != null || typeof r.figmaValue !== 'string' || !['background', 'color'].includes(r.field)) continue;
        if (r.verdict !== 'same on screen' && !(r.verdict === 'differs' && seeThrough(r.figmaValue))) continue;
        const f = `${r.figma}.${r.field}`, inWhen = (v) => Object.entries(r.when).every(([k, x]) => String(v.when[k]) === String(x));
        if (!Object.keys(r.when).length) {
          const e = fromCode.anatomy[r.figma];
          if (!e || e[r.field] != null) continue;
          e[r.field] = r.figmaValue;
          // and where the design draws no fill there (a drop area's while dragging), none: the code draws nothing at both
          // (never over a fill the code draws there: a layer of the reading that can meet this combination, none of its
          // keys at another value, and sets it, wider or narrower, keeps the null out)
          const meets = (v, dv) => Object.entries(v.when || {}).every(([k, x]) => !(k in dv.when) || String(dv.when[k]) === String(x));
          for (const dv of figmaContract.variants || []) if (dv.set && f in dv.set && dv.set[f] === null && !fromCode.variants.some((v) => meets(v, dv) && v.set && v.set[f] != null)) {
            const same = fromCode.variants.find((v) => JSON.stringify(v.when) === JSON.stringify(dv.when));
            if (same) same.set = { ...(same.set || {}), [f]: null }; else fromCode.variants.push({ when: { ...dv.when }, set: { [f]: null } });
          }
          continue;
        }
        let hit = false;
        for (const v of fromCode.variants) if (inWhen(v) && v.set && f in v.set && v.set[f] === null) { v.set[f] = r.figmaValue; hit = true; }
        if (!hit && !fromCode.variants.some((v) => JSON.stringify(v.when) === JSON.stringify(r.when))) fromCode.variants.push({ when: { ...r.when }, set: { [f]: r.figmaValue } });
      }
      });
    }
}

const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);

/* The map's selectors name the DOM element each Figma element landed on; the
   code contract names it by its own walk, so pair them by element. */
async function pairUp(L, m, read, call, defaults) {
  // the walk tags each element it reads with its id: a mapped element is the one its selector finds, or the
  // nearest tagged element holding it, so pairing names elements exactly as the walk does
  await read(defaults);
  return call(L.tab, (els) => Object.fromEntries(Object.entries(els).map(([fid, e]) => {
    const n = document.querySelector(e.selector);
    const tagged = n && n.closest('[data-contract-id]');
    return [fid, tagged ? tagged.getAttribute('data-contract-id') : null];
  })), m.elements);
}

/* Whether a reading's stored `seconds` (`was`) is too far from this run's (`now`) to keep: off by more than 5 s and by
   more than half, or none stored. A file otherwise the same is rewritten for it, so a reading kept for days still says
   about how long it takes, and a few seconds' jitter writes nothing. A run that never went to Chrome (`cold` false: the
   read cache answered it whole) is never stale: its seconds time the cache, not the reading. Tested by test-from-code.mjs. */
export const secondsStale = (was, now, cold = true) => cold && (typeof was !== 'number' || (Math.abs(was - now) > 5 && Math.max(was, now) > 2 * Math.min(was, now)));

/* Why a second trip has no first reading to go round from: the first was refused (its taken.json entry, `taken.self`, says
   so by the refusal's kind, `refused`), a refusal of its own kind, a finding about the component; or it broke or was never taken, a wrong call. Tested by
   test-from-code.mjs. */
export function noFirstReading(name, taken) {
  const { failed = '', refused } = ((taken || {}).self || {})[name] || {};
  return Object.assign(new Error(refused ? `${name}: its first self reading was refused (${refused}: ${failed.trim()}), so there is none to go round again from` : `${name}: no first self reading to go round again from (eval.mjs --self)`), refused ? { refusal: true, kind: 'first-refused' } : { usage: true });
}

/* A refusal as from-code prints it, its kind last in brackets, where eval readSelf reads it: a finding about one component,
   exit 3. A refusal with no kind is a defect in the code that threw it, said as one. Tested by test-eval.mjs. */
export const refusalLine = (e) => `${e.message} [refused: ${e.kind || 'no kind given (a defect: name one where it is thrown)'}]`;
