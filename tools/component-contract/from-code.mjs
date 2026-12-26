#!/usr/bin/env node
/*
 * tools/component-contract/from-code.mjs — a component's contract read from code: the
 * same shape derive.cjs reads from Figma (contract 1), so a reader of
 * contracts cannot tell, and need not ask, where one came from.
 *
 *   node tools/component-contract/from-code.mjs --project <label> <component> [--rebuild] [--code-only]
 *
 * The component is one the project's parity mappings name, governed or
 * compared (tools/parity loadParity): rendered on its own host (a Storybook,
 * a site's fragments) through the engine's session (from-code-sources.mjs openSource), and
 *
 *   props     the story's controls: an enum where it lists options, a boolean,
 *             a string or a number where its control or source type is one;
 *             the default the component declares, else the story's own arg;
 *             required where the source says so;
 *             a slot where it takes content (a ReactNode, a snippet, an
 *             element the story starts it with): a stand-in word is put in
 *             it, and the element the word lands in is the slot
 *   anatomy   the rendered tree at the defaults, one element per DOM element
 *             (an svg is one graphic), named by the stored layer it is
 *             (data-figma-id), else the framework's slot class (its profile's
 *             partClass) or by tag, numbered when repeated
 *   values    each computed style matched to the token holding that value,
 *             among the tokens of its kind (a background among Background
 *             colours), the one the code wrote it with first; where several
 *             hold it, a tie, reported with each and the value kept, never
 *             one picked by use (a text style tied, the one the design names
 *             there if it is among them: styleFor); no token, the value
 *   variants  each prop value rendered with the rest at their defaults, and
 *             what it changes against the default render
 *
 * Self-checked as derive.cjs is: expand() rebuilds every render it saw.
 * Then compared with the contract derived from Figma, element by element
 * through the parity map's selectors: the trial's question is whether the
 * two describe the same component in the same words.
 *
 * Writes <project home>/parity/from-code/<component>.json. The contract editor's
 * Pull from code runs it, on any project the parity engine reads. Not read:
 * pointer states, and sizes a layout resolves (hug, fill).
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { outlineDrawn } from '../shared/outline.mjs';
import { main } from './from-code-run.mjs';
import { refusalLine } from './from-code-paint.mjs';
export { NOT_READING, readerCode, isSlot, showsNothing, drawnByCode, slotMark, isSlotMark, looseSelector, wordsOf, wordsDrawn, opensPlaced, cssOrderOf, keptPlace, cellOf, ownBoxOf, rootBelowHost, hostIn, boxOpacity, placedBoxOf, laidOutOf, laidOutRect, turnOf, wordNodes, runsAsDrawn, wordsRect, stackOf, wordsAsDrawn, markStandIns, standInAttrs, shownState, aroundGone, layerShown, drawnAtZero, glyphBox, repeatId, listWrapper, fillsBox, markFill, alignedOf, ringCorner, ringRadius, afterRing, MARK_FIELDS, glyphless, ownLayer, glyphsDrawn, unreadWhere, partsReader, sourceParts, unreadParts, partsById, swappedLayers, nameInside, withStated, statedName, insidePlaced, centredEdges, farEdge, borderSides, changedPaths, assistsOf, PROOFS, proofAt, codeProps, assistProofs, roomGiven, roomTaken, rootSaysWidth, varWidthOn, inheritsColour, keywordFill, glyphKeywordByDesign, setsColour, paintsAsBox, markInherits, markDesignFill, childrenMeet, paintedClear, iconColour, clearValue } from './from-code-boxes.mjs';
export { shadowOnlyRings, shadowDrops, readCleared, inheritedDisabled, codeStyled, nameBorrowed, colourKept, layerNames, ringKeyOf, designCombo, placedLooks, inDesignStates, valuesOffDefault, combinationsToRead, readCombinations, readInOrder, sayUntold, scratchOf, colouredIn, librarySettings, keepsRing, placeRings, UNKEYED_RING, BROWSER_RING, browserRing, outlineIsOwn, namedLayers, elementOfLayer, lengthAt, snappedOffset, lineCap, centreRing, outsideRing, borderGradient, shadowsWithPlaces, shadowLayers, blurLayers, withBlurs, booleansOf, visibilityOf, visibleAgrees, lineEdge, boxSelector, flowSelector, cornerOf, cornersOf, tokenTable, offerFor, designTokenFor, strokeProps, writtenAs, namedBy, shadeIn, designedNames, styleFor, flagsTakenBy, flagsInside, attrOf, carries, mappingArgs } from './from-code-looks.mjs';
export { textTypeSource, typedText } from './from-code-type.mjs';
export { axisDefault, attrsByArg, axisValueOf, restStated, defaultsByArg, placedAxes, renamedJoins, joinedNames, propNames, declaredKeys, propSwaps, saidGlyph, labelGlyphs, labelSlots, slotSaid, emptyShows, unsetSlots, axisSlots, booleanProp, startArgs, emptiedArgs, stateHidden, forcedFocus, subjectOf, onlyInCode, standIn, selfControl, selfSlotControl, dropPlaced, slotProp, asDesignSwaps, shownRead, figmaNameIn, glyphSwaps, swapsRead, boundText, placedEcho, modeKeysOf, keepsName, stateModes, stateModesSource, INSTANCE_CSS, ringKnobbed, outlineIsRing } from './from-code-props.mjs';
export { lengthsAt, markGlyph, markColourInside, modesInside, ownGlyphColour, boxFillKept, ownColourIds, heldBy, heldRead, heldOn } from './from-code-marks.mjs';
export { selectorParts, writtenByHolder, sheetsOf, sheetOwner, nestedRule, holderOf, ownIconsRead, markWithRead, markOwnOnly, markOwn, placedWith, sameWhen, propSwapped, dropOwnGlyph, instanceInsides, axisOptionOf, designDraws, booleansAsEnumValues, joinedPropKeys, joinedValues, joinsOf, axisNames, windingOf, insetsStretch, shareOf, turnedBack, designHugsOn, huggedRoom, unplacedLength, stretchedLength, paddingSaid, paddingWritten, squareCorner, opacityRead, paddingRead, boxPadding, ownPaddingRead, codeKeys, codeName, keyInstances, swapReading, placedOver, codeFigma, designKeyOf, swappedMark, designSetsColour, unstatedHere, dropAround, glyphKnown, iconHere, keepsRoom, foreignAsInstance, swapKeyOf, INSET_PROPS, insetPadding, paddingOf } from './from-code-parts.mjs';
export { flowOf, paddingCss, wholeShadowStyle, anyWrites, instanceWrites, unstatedOf, asShape, drawnShape, withsOf, wrapGlyph, placedHere, seeThrough, ownImage, combosFor, zeroKin, undrawnLayer, zeroTokens, spilledBoxes, placedSpills, drawsPast, stackLikeDesign, stackPaths, delta, addedIn, asFigma, readFrom, figmaNamesOf, drawnAsSeen, forwardedAt, pageReusable, selfPlan, planLabel, cachedRender, selfPageCode, cacheSaid, cacheStatsOf } from './from-code-figma.mjs';
export { openSource, markupNames, argsAtDefaults, governedReading, controlsApi, governedSource, argsInPlace, slotsDrawn, mainlessIcon, glyphsDown, tokenReader } from './from-code-sources.mjs';
export { statedIn, placedLayoutOf, unplacedIn, BOUND_CSS, EMPTY_FORMS, emptyRuleSource, insetsIn, autoSized, statedCentre, outOfFlowIn, unturn, stateProp, restOf, swapLayerOf, slotState, passedSwaps, namedAt, layerNamesOf } from './from-code-places.mjs';
export { secondsStale, noFirstReading, refusalLine } from './from-code-paint.mjs';
// (the outline a style paints, one rule with the parity probe's: passed into the page as source, from-code-page.mjs)
export { outlineDrawn };
export { shorthandOf, sidePiece } from '../parity/values.mjs';

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) main().catch((e) => { if (e.refusal) { console.error(refusalLine(e)); process.exit(3); } if (!e.usage) { console.error(e); process.exit(1); } console.error(e.message); process.exit(2); });
