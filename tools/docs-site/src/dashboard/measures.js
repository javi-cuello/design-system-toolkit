// The About view's account of the measures, the
// queue's figures strip, the run history table and the plugin's status line.
import { cssEsc, fmtDate, num, percent, plural } from './format.js';
import { DASH, ctx } from './context.js';
import { settleFirstRun, showList, state } from './queue.js';
import { isBreaking, isOpen, OWNER_LABEL, platformLabel } from './labels.js';
import { ownerChipLabel } from './owners.js';
import { kpiStyles } from './kpis.js';

// The About view's account of each measure; the figures themselves are the
// overview's Library health (lib/measures.js), drawn at build from the record.
export function loadMeasures(doc) {
  if (doc && Array.isArray(doc.measures)) renderAboutMeasures(doc);
}
export function renderLibrary(lib) {
  if (!lib) return;
  // Has this project ever been measured? Everything below the title depends
  // on it, and a project set up five minutes ago is the normal case, not an
  // error state.
  const measured = !!(lib.metrics && Object.keys(lib.metrics).length) || DASH.dataset.scanned === "no";
  DASH.dataset.firstRun = measured ? "no" : "yes";
  settleFirstRun();
  // the file's line under the figures ("Checked from its snapshot…", Open in Figma) removed (the maintainer,
  // 2026-11-26); the hero's file list says each file's state.
}
// What the last checks of the file in view could not read: the gaps of the record's `unstated`
// (tools/figma-audit/rows.mjs), so a clear queue is not taken for a full reading (toolkit-standard §D 15). A value worked
// out by a rule was read, and stays in the record.
// A place as its writer says it: a component, its variant and the layer inside it ("Button | State=Rest | /Row/Label"),
// or one name whole (a page, a property). A name that holds the separator itself has more than two parts before its
// layer: which are the variant is not recorded, so they are shown together.
function placeOf(at) {
  const [, whole, layer] = String(at).match(/^([^]*?)(?: \| \/([^]*))?$/), parts = whole.split(" | ");
  const known = layer !== undefined && parts.length === 2;
  return { name: known ? parts[0] : parts.join(" › "), variant: known ? parts[1] : "", layer: layer || "" };
}
// a fact's kind in words, "strokeWeight" as "Stroke weight"
function inWords(kind) {
  const x = String(kind).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return x.charAt(0).toUpperCase() + x.slice(1);
}
// One group per check, fact and reason, the longest first; in it a row per component and layer, with the variants it is in.
function unreadGroups(unstated) {
  const groups = new Map();
  for (const [key, u] of Object.entries(unstated || {})) {
    const [owner, target] = key.split("|"), label = ownerChipLabel(owner, target);
    const check = label === owner && !OWNER_LABEL[owner] ? "Another check" : label;
    // (an entry not written as a list or an object still counts, so one odd entry hides nothing)
    for (const g of [].concat((u && u.gaps) || [])) {
      const { kind, why, at } = g || {};
      // (a reason is said without a style's id at its end)
      const reason = why ? String(why).replace(/:? S:[0-9a-f]+,[\d:]*$/i, "") : "no reason recorded";
      const id = JSON.stringify([key, kind, reason]), place = placeOf(at == null ? "Place not recorded" : at), row = JSON.stringify([place.name, place.layer, !place.variant]);
      if (!groups.has(id)) groups.set(id, { fact: kind ? inWords(kind) : "Unnamed", reason, check, count: 0, rows: new Map() });
      const { rows } = groups.get(id);
      groups.get(id).count++;
      if (!rows.has(row)) rows.set(row, { name: place.name, layer: place.layer, variants: [] });
      if (place.variant && !rows.get(row).variants.includes(place.variant)) rows.get(row).variants.push(place.variant);
    }
  }
  return [...groups.values()].map((g) => ({ ...g, rows: [...g.rows.values()] })).sort((a, b) => b.count - a.count);
}
let unreadShown = "";
export function renderUnread(unstated = ctx.unstated) {
  ctx.unstated = unstated;
  const line = document.getElementById("unread"), dlg = document.getElementById("unreadDialog"), list = document.getElementById("unreadList");
  const groups = unreadGroups(unstated), said = JSON.stringify(groups);
  line.hidden = !groups.length;
  // nothing left to show: the button that opened the dialog goes with the line, so focus goes to the tab in view
  if (line.hidden && dlg.open) { dlg.close(); document.querySelector('.status-tabs [aria-selected="true"]').focus(); }
  // the record is read every 15 seconds: the same answer leaves the table, and a reader's place in it, alone
  if (said === unreadShown) return;
  unreadShown = said;
  document.getElementById("unreadCount").textContent = `The last checks could not read ${plural(groups.reduce((n, g) => n + g.count, 0), "thing")} in this file`;
  const el = (tag, text = "", attrs = {}) => {
    const x = document.createElement(tag);
    if (text) x.append(text);
    for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v);
    return x;
  };
  // a reason's name between two backticks is code; a layer's own name may hold one, so names are left as they are
  const coded = (why) => why.split(/`([^`]+)`/).map((t, i) => (i % 2 ? el("code", t) : t));
  list.replaceChildren(list.caption, list.tHead, ...groups.map((g) => {
    const part = el("tbody"), head = el("tr"), th = el("th", g.fact, { colspan: "2", scope: "rowgroup" });
    const why = el("p", `${g.check}: `);
    why.append(...coded(g.reason));
    th.append(why);
    head.append(th);
    part.append(head, ...g.rows.map((r) => {
      const tr = el("tr"), name = el("th", r.name, { scope: "row" });
      if (r.layer) name.append(el("small", r.layer));
      tr.append(name, el("td", r.variants.length > 3 ? plural(r.variants.length, "variant") : r.variants.join("\n")));
      return tr;
    }));
    return part;
  }));
}
// the figures are the project's, every file's rows, the same whatever file, tab or filter is in view (the
// maintainer, 2026-11-26: they changed with each choice). The file in view counts from its live rows; the others from
// their records, read when the file in view changes (readFor: the file in view they were read for).
const others = { for: null, open: 0, total: 0, breaking: 0, missing: 0 };
async function readOthers() {
  const key = ctx.libKey;
  if (others.for !== key) others.retry = 0;     // a new file's failures back off from the start, not from the last file's
  others.for = key; others.at = Date.now(); // a render while this read is pending does not start another
  const libs = (window.DASH_LIBS || []).filter((l) => l.key !== key);
  const recs = await Promise.all(libs.map(async (l) => {
    try {
      const live = DASH.dataset.readonly !== "yes";
      const r = await fetch(live ? "/data?lib=" + encodeURIComponent(l.key) : "/audit/" + encodeURIComponent(l.key) + ".json", { cache: "no-store" });
      return r.ok ? await r.json() : r.status === 404 ? {} : null;
    } catch (e) { return null; }
  }));
  if (others.for !== key) return;               // the file changed while they were read
  let open = 0, total = 0, breaking = 0, missing = 0;
  for (const rec of recs) {
    if (!rec) { missing++; continue; }
    // their ages, for the hero's file list, now in hand
    ctx.libRecords = Object.assign({}, ctx.libRecords, rec.libraries || {});
    const rows = Object.values(rec.rows || {}).filter(Boolean);
    total += rows.length;
    open += rows.filter((r) => isOpen(r) && !isBreaking(r)).length;
    breaking += rows.filter((r) => isOpen(r) && isBreaking(r)).length;
  }
  // a file that could not be read is read again on a later render, not left at a dash until the file changes
  // a file that keeps failing is tried less often: 10s, 20s, 40s, then each minute
  others.retry = missing ? Math.min((others.retry || OTHERS_RETRY / 2) * 2, OTHERS_EVERY) : 0;
  Object.assign(others, { open, total, breaking, missing, read: true, readFor: key, at: Date.now() });
  renderQueuePane();
  if (lastStatus) paintFiles(lastStatus);
}
// Read again on a render a while after the last read (the record polls every 15s): another session's writes to the
// other files reach the figures within a minute, and a file that could not be read is tried again sooner.
const OTHERS_EVERY = 60000, OTHERS_RETRY = 10000;
export function renderQueuePane() {
  const tiles = document.getElementById("queueTiles");
  // a new file in view keeps the last figures until its others are read (a dash, then a number, moved the strip)
  if (others.for !== ctx.libKey) readOthers();
  else if (others.readFor === ctx.libKey && Date.now() - others.at > (others.missing ? others.retry : OTHERS_EVERY)) readOthers();
  const rows = Object.values(state).filter(Boolean);
  // until the other files are read, or when one could not be, a figure would be a part passed off as the whole
  // the file in view's own rows count only once its record is in (switchLib empties them while it reads)
  const known = others.readFor === ctx.libKey && !others.missing && ctx.recordFor === ctx.libKey;
  // while this file's others or its own record are still being read, the strip keeps what it showed (a dash, then a
  // number, moved it); once a read has failed it says so with dashes rather than keep old numbers as current
  const failed = (others.readFor === ctx.libKey && others.missing) || ctx.recordFailed === ctx.libKey;
  if (!known && tiles.children.length && !failed) return;
  // Open is the findings to fix or rule; the breaking changes are counted apart (95970cc0), and only the file in
  // view's, as their tab and section count them (the maintainer, 2026-12-04: 23 on the tile, 19 in the file), the
  // figure shown once the file has had any
  const open = known ? rows.filter((r) => isOpen(r) && !isBreaking(r)).length + others.open : null;
  const breaking = known ? rows.filter((r) => isOpen(r) && isBreaking(r)).length : null;
  const anyBreaking = rows.some(isBreaking);
  const total = known ? rows.length + others.total : null;
  tiles.textContent = "";
  const cells = [
    // each of the two leads to its list (showList): its tab, its section's heading focused
    ["Open", open === null ? "\u2014" : String(open), open === 0 ? "good" : open === null ? null : "warn", "open"],
    anyBreaking && ["Breaking changes", breaking === null ? "\u2014" : String(breaking), breaking === 0 ? "good" : breaking === null ? null : "warn", "changes"],
    ["Raised to date", total === null ? "\u2014" : String(total), null],
    ["Closed", (open !== null && total !== null) ? String(total - open - (breaking || 0) - others.breaking) : "\u2014", null]
  ].filter(Boolean);
  // The verdict is a word as well as the dot's colour (WCAG 1.4.1).
  // Balanced like every other strip, so no row is left with an empty cell.
  const styles = kpiStyles(cells.map(() => 1));
  cells.forEach(([label, value, tone, list], i) => {
    // the first figure's note line is there before its words are, so the strip does not grow when they arrive
    const li = kpi(label, value, tone === "good" ? "Good: none open" : tone === "warn" ? (i === 0 ? "Attention: to fix or rule" : "Attention: to dismiss") : i === 0 ? "\u00a0" : "", tone, null, list);
    li.style.cssText = styles[i];
    tiles.appendChild(li);
  });
}
// One figure in the site's KPI strip (stock-ui .kpis), the shape the
// overview and the Tracker use: a label, the value, and a note whose dot
// confirms its words (good, warn, or idle for a measure a ruling defers).
function kpi(label, value, note, state, why, list) {
  const li = document.createElement("li");
  // a tile that leads to its list is a link (stock-ui a.kpi, as KpiStrip's): a plain click opens the list here, a
  // modified one is the browser's (code-standard rule 21)
  const box = document.createElement(list ? "a" : "div"); box.className = "kpi";
  if (list) {
    box.href = "#queue";
    box.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); showList(list); });
  }
  const l = document.createElement("span"); l.className = "kpi__label"; l.textContent = label;
  const v = document.createElement("span"); v.className = "kpi__value"; v.textContent = value;
  box.append(l, v);
  if (note) {
    const n = document.createElement("span");
    n.className = "kpi__note" + (state === "good" ? " kpi__note--ok" : state === "idle" ? " kpi__note--idle" : state === "warn" ? "" : " kpi__note--plain");
    n.textContent = note;
    box.appendChild(n);
  }
  if (why) { const w = document.createElement("span"); w.className = "kpi__why"; w.textContent = why; box.appendChild(w); }
  li.appendChild(box);
  return li;
}
function openRun(r) {
  const dlg = document.getElementById("runDialog");
  document.getElementById("runDialog-title").textContent =
    fmtDate(r.at) + ", " + new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
    (r.scope ? " \u2014 " + r.scope : "");
  const list = document.getElementById("runDialogList");
  list.textContent = "";
  // A sentence ends at a full stop followed by a capital; "6 of 6 0s." and
  // "e.g." inside a sentence are not followed by one.
  for (const sentence of r.note.split(/(?<=\.)\s+(?=[A-Z])/)) {
    const li = document.createElement("li");
    li.textContent = sentence;
    list.appendChild(li);
  }
  // The site's modal (Modal.astro); its open state stops the page behind
  // scrolling (site.scss, :root:has(.modal[open])).
  dlg.showModal();
}
export function renderRuns(runs) {
  const body = document.getElementById("runs");
  const empty = document.getElementById("runsEmpty");
  body.textContent = "";
  empty.hidden = runs.length > 0;
  const sorted = runs.slice().sort((a, b) => (a.at < b.at ? 1 : -1));
  for (const r of sorted) {
    const tr = document.createElement("tr");

    // The run's date heads its row, so a cell read alone says which run.
    const when = document.createElement("th");
    when.scope = "row";
    when.className = "when";
    when.textContent = fmtDate(r.at);
    const t = document.createElement("small");
    t.textContent = new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    when.appendChild(t);

    const kind = document.createElement("td");
    const chip = document.createElement("span");
    chip.className = "kind";
    chip.dataset.kind = /first/i.test(r.kind || "") ? "first" : "re";
    const k = r.kind || "re-run";
    chip.textContent = k[0].toUpperCase() + k.slice(1);
    kind.appendChild(chip);

    // What this run added, closed and left: a column each, right-aligned so
    // the figures line up down the table. One cell holding all three ("+10
    // found / 101 left open") could not be read by column or sorted by eye.
    const figure = (n, sign, tone) => {
      const td = document.createElement("td");
      td.className = "num";
      if (tone) td.dataset.delta = tone;
      td.textContent = n ? sign + num(n) : typeof n === "number" ? "0" : "\u2014";
      return td;
    };
    const found = figure(r.found, "+", r.found ? "up" : "");
    const cleared = figure(r.cleared, "\u2212", r.cleared ? "down" : "");
    const open = figure(typeof r.open === "number" ? r.open : undefined, "", "");

    const cov = document.createElement("td");
    cov.className = "num";
    cov.textContent = r.coverage == null ? "\u2014" : percent(r.coverage);

    // Full or changes. Runs from before `trigger` was written say so only when
    // their kind did ("full", "partial"); the rest are unknown, not guessed.
    const trig = r.trigger || (r.kind === "full" ? "full" : r.kind === "partial" ? "changes" : null);
    const scopeTd = document.createElement("td");
    scopeTd.textContent = trig ? trig[0].toUpperCase() + trig.slice(1) : "\u2014";

    // What the run's Claude calls cost. Runs before 2026-09-24 recorded none.
    const cost = document.createElement("td");
    cost.className = "num";
    const c = r.cost;
    cost.textContent = !c ? "\u2014" : c.usd == null ? (c.input + c.output).toLocaleString() + " tok" : "$" + c.usd.toFixed(2);
    if (c) cost.title = c.calls + " calls, " + c.input.toLocaleString() + " in, " + c.output.toLocaleString() + " out" + (c.model ? ", " + c.model : "");

    // The scope line stays in the row; the account opens as one bullet a
    // sentence, because a paragraph of stage results is read by scanning.
    const what = document.createElement("td");
    what.className = "what";
    if (r.scope) {
      const s = document.createElement("div");
      s.className = "what-scope";
      s.textContent = r.scope;
      what.appendChild(s);
    }
    if (r.note) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "what-open"; b.textContent = "Details";
      // Forty of these in a column: each names its run.
      b.setAttribute("aria-label", "Details of the run of " + fmtDate(r.at) + ", " + t.textContent);
      b.addEventListener("click", () => openRun(r));
      what.appendChild(b);
    }
    if (!r.scope && !r.note) what.textContent = "\u2014";

    tr.append(when, kind, scopeTd, found, cleared, open, cov, cost, what);
    body.appendChild(tr);
  }
}
// ---- the files this project audits ------------------------------------
// Which files are open in Figma is a fact about the machine, not the record,
// so it comes from /status and is refreshed on a timer. The list itself comes
// from the project's own settings, so it is there before any run and whether
// or not anything is connected: the question "which files does this audit
// need open?" is answerable at rest, and used not to be.
//
// The source library is a row too. It is not a library this project audits,
// but the link stage reads its keys through the same bridge, so a run fails
// at that stage when it is shut — which the old single line could not say,
// because it only ever described the library in view.
let lastStatus = null;
// Whether a file is open in Figma with the Desktop Bridge, as the last status poll said: null before the first one.
export const fileOpen = (key) => (lastStatus && lastStatus.files ? lastStatus.files.some((f) => f.fileKey === key) : null);
// What a run is doing, and to which file: { key, pct, label }. Null at rest.
let running = null;

// Which files the Audit runs: the reader's own ticks, once they have touched
// one; until then every audited file that can run (open, or a tokens or icons
// file, which falls back to its snapshot).
const picks = new Map();
// Per file key, from /freshness: { stale } when Figma saved it after its last snapshot.
let fresh = {};
export function setFreshness(files) { fresh = files || {}; paintFiles(); }
const canRun = (r, open) => r.role === "audited" && (open || r.kind !== "components");
// What the Audit reads for a file, said where it is chosen: one line, the reason in it when the file cannot be ticked.
const readsNote = (r, open) => open ? "Open in Figma \u00b7 audited live"
  : r.kind === "components" ? "Can\u2019t be audited: not open in Figma. Open it and run the Desktop Bridge plugin in it."
  : "Not open \u00b7 checked from its last snapshot";
// The Audit dialog's file list, built fresh each time it opens. Each file: its name first and strongest, what it is
// beside it, then one line of what the Audit will read, and a stale snapshot said as its own line with what to do
// (the maintainer, 2026-12-04: one long line of equal-weight text, the reason a box could not be ticked in grey).
export function paintPicks() {
  const host = document.getElementById("auditFiles");
  if (!host) return;
  const files = (lastStatus && lastStatus.files) || [];
  host.textContent = "";
  for (const r of fileRows().filter((x) => x.role === "audited")) {
    const open = files.some((f) => f.fileKey === r.key);
    const runnable = canRun(r, open);
    const li = document.createElement("li"); li.className = "pick";
    if (!runnable) li.dataset.blocked = "";
    const box = document.createElement("input"); box.type = "checkbox"; box.className = "checkbox"; box.id = "pick-" + r.key; box.value = r.key;
    box.disabled = !runnable;
    box.checked = runnable && (picks.has(r.key) ? picks.get(r.key) : true);
    box.addEventListener("change", () => picks.set(r.key, box.checked));
    const label = document.createElement("label"); label.htmlFor = box.id; label.className = "pick__head";
    const name = document.createElement("span"); name.className = "pick__name"; name.textContent = r.name || r.label;
    label.append(box, name);
    if (r.name) { const role = document.createElement("span"); role.className = "pick__role"; role.textContent = r.label; label.append(role); }
    const note = document.createElement("p"); note.className = "pick__note"; note.id = "pick-note-" + r.key; note.textContent = readsNote(r, open);
    box.setAttribute("aria-describedby", note.id);
    li.append(label, note);
    const f = fresh[r.key];
    if (f && f.stale) {
      const st = document.createElement("p"); st.className = "pick__stale"; st.id = "pick-stale-" + r.key;
      st.textContent = "Changed in Figma since its last snapshot" + (f.edited ? " (saved " + fmtDate(f.edited) + ")" : "") +
        ". Run the snapshot plugin in it, or the stored checks read the older copy.";
      box.setAttribute("aria-describedby", note.id + " " + st.id);
      li.append(st);
    }
    host.appendChild(li);
  }
}
export function pickedFiles() {
  const files = (lastStatus && lastStatus.files) || [];
  return fileRows().filter((r) => {
    const box = document.getElementById("pick-" + r.key);
    return box && box.checked && !box.disabled;
  }).map((r) => ({ key: r.key, kind: r.kind, open: files.some((f) => f.fileKey === r.key), label: r.label }));
}
const fileRows = () => {
  const libs = window.DASH_LIBS || [];
  const settings = (window.DASH_CONTEXT && window.DASH_CONTEXT.libraries) || {};
  const rows = libs.map((l) => ({
    key: l.key,
    label: (l.roles || []).includes("components") ? platformLabel(l.platform) : (l.roles || []).includes("tokens") ? "Tokens" : "Icons",
    kind: (l.roles || []).includes("components") ? "components" : "library",
    name: (settings[l.key] || {}).name || l.name || null,
    role: "audited",
  }));
  // One row per distinct source library, and never a second row for a file
  // that is already one of this project's own.
  for (const l of libs) {
    const src = (settings[l.key] || {}).sourceLibrary;
    if (!src || rows.some((r) => r.key === src)) continue;
    // "Source library" rather than "Source", because the project's settings
    // name only the libraries it audits: this row would otherwise be one word
    // until Figma opened the file and told the page what it is called.
    rows.push({ key: src, label: "Source library", name: (settings[src] || {}).name || null, role: "source" });
  }
  return rows;
};

/*
 * Painted IN PLACE, never rebuilt.
 *
 * This ran `host.textContent = ""` and recreated every row — and while a run
 * is going it is called once a second by the ticker and again every five by
 * the status poll. Destroying the spinner's element restarts its CSS
 * animation from zero, so it rotated for a second, jumped back and rotated
 * again: a spinner that reads as broken rather than busy. An element that
 * animates must outlive the repaints, which means reusing the node and
 * changing only what differs.
 */
export function paintFiles(st) {
  if (st) lastStatus = st;
  const host = document.getElementById("fileList");
  if (!host) return;
  const files = (lastStatus && lastStatus.files) || [];
  const rows = fileRows();
  host.hidden = !rows.length;
  // Rows only ever change when the project's settings do, so the list is
  // built once and addressed by file key thereafter.
  const want = rows.map((r) => r.key).join("\n");
  if (host.dataset.keys !== want) {
    host.textContent = "";
    for (const r of rows) {
      const li = document.createElement("li");
      li.className = "file";
      li.dataset.key = r.key;
      const dot = document.createElement("span"); dot.className = "file-dot";
      const name = document.createElement("span"); name.className = "file-what";
      const note = document.createElement("span"); note.className = "file-note";
      const stale = document.createElement("span"); stale.className = "file-stale"; stale.hidden = true;
      stale.textContent = "Snapshot again"; // its mark is a dot in the lines' column, like the others
      // the file's age, a line like the two above it
      const age = document.createElement("span"); age.className = "file-age"; age.hidden = true;
      li.append(dot, name, note, stale, age);
      host.appendChild(li);
    }
    host.dataset.keys = want;
  }
  for (const r of rows) {
    const li = host.querySelector('[data-key="' + cssEsc(r.key) + '"]');
    if (!li) continue;
    const open = files.find((f) => f.fileKey === r.key) || null;
    const set = (k, v) => { if (v === null) { if (k in li.dataset) delete li.dataset[k]; } else if (li.dataset[k] !== v) li.dataset[k] = v; };
    set("on", String(!!open));
    set("role", r.role);
    const busy = !!(running && running.key === r.key);
    set("busy", busy ? "1" : null);
    // The file's own name where Figma has told us one, the project's recorded
    // name otherwise, and never a bare key: a key names nothing to a reader.
    const label = r.label + (r.name || (open && open.fileName) ? " \u00b7 " + (r.name || open.fileName) : "");
    const note = busy
      // The seconds tick even while the percentage cannot move. A stage is
      // often ONE call the page cannot subdivide, so the band it sits in is
      // static for its whole duration \u2014 which read as stalled, repeatedly,
      // and was the whole reason a progress figure was asked for.
      ? running.label + " \u00b7 " + Math.round(running.pct) + "% \u00b7 " + running.secs + "s"
      // Status only: what the Audit reads is said in its dialog.
      : open ? "open" : "not open";
    const [, nameEl, noteEl, staleEl, ageEl] = li.children;
    const ran = ((ctx.libRecords || {})[r.key] || {}).lastRunAt;
    const days = ran ? Math.floor((Date.now() - new Date(ran)) / 86400000) : null;
    // its line's room kept while the age is unknown (a file's record is read when it is opened), so the hero's height
    // does not change as files are switched (the maintainer, 2026-11-26)
    ageEl.hidden = false;
    ageEl.style.visibility = days === null ? "hidden" : "";
    if (days === null) ageEl.textContent = "\u00a0";
    else { ageEl.textContent = days <= 0 ? "measured today" : days === 1 ? "measured 1 day ago" : "measured " + days + " days ago"; ageEl.dataset.tone = days <= 7 ? "ok" : "warn"; }
    const f = fresh[r.key];
    staleEl.hidden = !(f && f.stale);
    staleEl.title = f && f.stale ? "Saved in Figma at " + f.edited + ", after its last snapshot" + (f.snapped ? " (" + f.snapped + ")" : "") + ". Run the snapshot plugin in it again." : "";
    if (nameEl.textContent !== label) nameEl.textContent = label;
    if (noteEl.textContent !== note) noteEl.textContent = note;
  }
}
// A run names the file it is talking to and how far through it is, so the
// spinner sits on the file being read rather than on the page as a whole —
// the link stage reads two files, and a run that looks stuck is usually
// waiting on the one nobody opened.
let ticker = null;
export function runProgress(key, pct, label) {
  if (ticker) { clearInterval(ticker); ticker = null; }
  if (!key) { running = null; paintFiles(); return; }
  const at = Date.now();
  running = { key, pct, label, secs: 0 };
  paintFiles();
  // One timer for the whole run, restarted per stage: the file list is the
  // only place a run reports progress now, so it has to be the place that
  // shows it is alive.
  ticker = setInterval(() => {
    if (!running) return;
    running.secs = Math.round((Date.now() - at) / 1000);
    paintFiles();
  }, 1000);
}
export const endProgress = () => runProgress(null);

// The check catalogue is NOT here: `renderChecks` lives in `scores.js`. This
// header and its paragraph stayed behind when the renderer moved.
//
// The About tab's account of the measures, from the same document the tiles
// come from. Two renderings of one source, rather than two sources.
function renderAboutMeasures(doc) {
  const intro = document.getElementById("measuresIntro");
  const host = document.getElementById("measuresAbout");
  if (!intro || !host || !doc) return;
  intro.innerHTML = doc.intro || "";           // authored in the skill's measures.json
  host.textContent = "";
  for (const def of doc.measures || []) {
    const wrap = document.createElement("div");
    wrap.className = "measure";
    const h3 = document.createElement("h3");
    h3.textContent = def.label;
    const grade = document.createElement("div");
    grade.className = "grade";
    grade.innerHTML = def.grade || "";        // authored in the skill; carries <br>
    // A measure whose check is not built takes no tile, and saying so here is
    // the same honesty the check catalogue applies: the audit intends this
    // measure and does not yet take it.
    if (def.status && def.status !== "scanner") {
      wrap.dataset.off = "1";
      const tag = document.createElement("span");
      tag.className = "runs-tag";
      tag.textContent = "not yet measured";
      grade.appendChild(document.createElement("br"));
      grade.appendChild(tag);
    }
    const body = document.createElement("div");
    body.className = "body";
    for (const para of def.about || []) {
      const p = document.createElement("p");
      p.innerHTML = para;                      // authored in the skill; carries <b>/<code>
      body.appendChild(p);
    }
    wrap.append(h3, grade, body);
    host.appendChild(wrap);
  }
}
