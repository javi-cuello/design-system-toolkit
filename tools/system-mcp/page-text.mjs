// A built docs page's main content as Markdown: the one renderer, read by
// `read_page` (server.mjs) and by the docs site's build, which writes each
// page's index.md with it (tools/docs-site/agent-copy.mjs). So an agent reads
// the same text over HTTP, from a folder and in the .md.
const NAMED = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"' };
// (one pass: "&amp;lt;" is the text "&lt;", not a bracket)
export const decode = (t) => t.replace(/&(?:(nbsp|amp|lt|gt|quot)|#(\d+)|#x([0-9a-f]+));/gi, (_, name, dec, hex) =>
  name ? NAMED[name.toLowerCase()] : String.fromCodePoint(dec ? +dec : parseInt(hex, 16)));

// A tag's inside, quoted attributes read whole: one may hold ">" ("a > b").
const ATTRS = `(?:[^>"']|"[^"]*"|'[^']*')*`;
const ANY = new RegExp(`</?[a-z]${ATTRS}>`, "gi");
const flat = (h) => h.replace(ANY, " ").replace(/\s+/g, " ").trim();

// Code keeps its marks, or "<button>" written as code is taken for a tag by whoever renders the Markdown: a span in
// backticks, a block fenced, each fence longer than any run of backticks inside it (https://spec.commonmark.org/0.31.2/).
const PRE = new RegExp(`<pre(?=[\\s>])${ATTRS}>([\\s\\S]*?)</pre>`, "gi"), CODE = new RegExp(`<code(?=[\\s>])${ATTRS}>([\\s\\S]*?)</code>`, "gi");
const fence = (text, least) => "`".repeat(Math.max(least, ...(text.match(/`+/g) || []).map((r) => r.length + 1)));
const span = (_, inner) => {
  const text = inner.replace(ANY, "").replace(/\s+/g, " ").trim(), f = fence(text, 1), gap = /^`|`$/.test(text) ? " " : "";
  return text && `${f}${gap}${text}${gap}${f}`;
};
const block = (inner) => {
  const text = decode(inner.replace(ANY, "")).replace(/^\n/, "").trimEnd(), f = fence(text, 3);
  return `${f}\n${text}\n${f}`;
};
// A drawing's words are its alt text; one with none is decoration.
const IMG = new RegExp(`<img(?=\\s)(${ATTRS})>`, "gi");
const alt = (_, attrs) => ` ${((attrs.match(/\salt="([^"]*)"/) || [])[1] || "").replace(/</g, "&lt;")} `;
// A list item sits under its parent item: indented by the width of each marker above it. The lists an item may be in:
// https://html.spec.whatwg.org/multipage/grouping-content.html#the-li-element
const LIST = new RegExp(`<(/?)(ul|ol|menu|li)(?=[\\s>])${ATTRS}>`, "gi"), PAD = "\uE000", KEPT = "\uE001", MARK = "\uE002", CODED = new RegExp(`${KEPT}\\d+${KEPT}`, "g");
const lists = (h) => {
  const open = [], under = (ls) => PAD.repeat(ls.reduce((w, l) => w + l.mark.length, 0));
  // (code is under the item it is in)
  return h.replace(new RegExp(`${LIST.source}|${CODED.source}`, "gi"), (whole, end, tag) => {
    if (!tag) return `${under(open)}${whole}`;
    if (/li/i.test(tag)) {
      const own = open.at(-1);
      return end ? "" : `\n${under(open.slice(0, -1))}${own?.ol ? (own.mark = `${++own.n}. `) : "- "}${MARK}`;
    }
    if (end) open.pop(); else open.push({ ol: /ol/i.test(tag), n: 0, mark: "- " });
    // (what follows a whole list is no more of its last item)
    return end ? (open.length ? "\n" : "\n\n") : (open.length > 1 ? "" : "\n");
  });
};

const LINK = new RegExp(`<a(?=\\s)(${ATTRS})>([\\s\\S]*?)</a>`, "g");
const link = (whole, attrs, inner) => {
  const href = (attrs.match(/\shref="([^"]*)"/) || [])[1], label = flat(inner).replace(/(`+)[^`]*\1|[[\]]/g, (m, code) => (code ? m : `\\${m}`));
  // (a space or a bracket would end the target early)
  return href && label ? `[${label}](${href.replace(/[\s()]/g, (c) => (c === "(" ? "%28" : c === ")" ? "%29" : "%20"))})` : inner;
};

const ROW = new RegExp(`<tr(?=[\\s>])${ATTRS}>([\\s\\S]*?)</tr>`, "g"), CELL = new RegExp(`<(t[hd])(?=[\\s>])${ATTRS}>([\\s\\S]*?)</\\1>`, "g");
// Each outermost table of `h` redrawn, one inside a cell left to its own table's drawing.
const tables = (h, draw) => {
  let out = "", from = 0, depth = 0, open = 0;
  for (const m of h.matchAll(/<table(?=[\s>])|<\/table>/g)) {
    if (m[0] !== "</table>") { if (!depth++) open = m.index; continue; }
    if (!depth || --depth) continue;
    const end = m.index + m[0].length;
    out += h.slice(from, open) + draw(h.slice(open, end));
    from = end;
  }
  return out + h.slice(from);
};
const NEXT = new RegExp(`</li>\\s*<li(?=[\\s>])${ATTRS}>`, "gi");
// (a table inside a cell is one line of it, and so is a list: Markdown's cells hold no table)
// two blocks of one cell keep apart: by a semicolon, or by a space where the first ends in a mark of its own
// (the elements a browser draws as blocks: https://html.spec.whatwg.org/multipage/rendering.html#flow-content-3)
const EDGE = new RegExp(`</?(?:p|div|ul|ol|dl|dt|dd|section|figure|figcaption|h[1-6]|blockquote|br)(?=[\\s/>])${ATTRS}>`, "gi"), CUT = "\uE003", ITEM = "\uE004", CUTS = `[${CUT}${ITEM}]`;
// (its ends by hand: a pattern anchored at the end tries again from every cut before it)
const bare = (t) => { let end = t.length; while (end && ` ${CUT}${ITEM}`.includes(t[end - 1])) end--; return t.slice(0, end).replace(new RegExp(`^(?:${CUTS} ?)+`), ""); };
const cell = (c) => bare(flat(c.replace(NEXT, ITEM).replace(EDGE, CUT)))
  // (an entity's own semicolon ends nothing: "&gt;" is a sign)
  .replace(new RegExp(`(&#?\\w+;|[.!?:;,])?((?: ?${CUTS})+) ?`, "g"), (_, end = "", cuts) => (end.length === 1 ? `${end} ` : `${end}${cuts.includes(ITEM) ? "," : ";"} `));
const rowsOf = (h) => [...tables(h.slice(1), inline).matchAll(ROW)].map(([, r]) => [...r.matchAll(CELL)].map(([, kind, c]) => ({ kind, text: cell(c) }))).filter((r) => r.length);
const inline = (h) => ` ${rowsOf(h).map((r) => r.map((c) => c.text).join(", ")).join("; ")} `;
const table = (h) => {
  const caption = flat((h.match(/<caption[\s\S]*?<\/caption>/) || [""])[0]), rows = rowsOf(h);
  if (!rows.length) return h;
  const width = Math.max(...rows.map((r) => r.length));
  const row = (cells) => `| ${Array.from({ length: width }, (_, i) => cells[i] || "").join(" | ")} |`;
  const lines = rows.map((r) => row(r.map((c) => c.text.replace(/\|/g, "\\|"))));
  // Markdown has no table without a header row: one whose first row is data gets an empty header, never a promoted row
  if (!rows[0].every((c) => c.kind === "th")) lines.unshift(row([]));
  lines.splice(1, 0, row(Array(width).fill("---")));
  return `\n\n${caption ? `${caption}\n\n` : ""}${lines.join("\n")}\n\n`;
};

/** The page's <main>: headings, lists, tables, links and code as Markdown's, an image as its alt text. Scripts, styles and drawings go. */
export function textOf(h) {
  const main = (h.match(/<main[\s\S]*?<\/main>/) || [h])[0]
    // (no text a reader sees: https://html.spec.whatwg.org/multipage/rendering.html#hidden-elements, and a drawing)
    .replace(/<!--[\s\S]*?-->|<(script|style|svg|template)[\s\S]*?<\/\1>/g, "")
    // (a filter's "Nothing matches", shown only once a reader's words match nothing)
    .replace(new RegExp(`<div(?=[^>]*\\sdata-filter-empty[\\s>=])${ATTRS}>[\\s\\S]*?</div>`, "g"), "");
  const blocks = [];
  // (a block inside a table or a link is a span: a cell is one line, and so is a label)
  const marked = tables(main, (t) => t.replace(PRE, span)).replace(LINK, (t) => t.replace(PRE, span)).replace(PRE, (_, inner) => `\n\n${KEPT}${blocks.push(block(inner)) - 1}${KEPT}\n\n`)
    .replace(CODE, span).replace(IMG, alt)
    // (two links side by side, a row of buttons, are two words)
    .replace(/<\/a>(?=<a\s)/g, "</a> ").replace(LINK, link);
  return decode(lists(tables(marked, table))
    .replace(new RegExp(`<h([1-6])(?=[\\s>])${ATTRS}>`, "g"), (_, n) => "\n\n" + "#".repeat(+n) + " ").replace(/<\/h[1-6]>/g, "\n")
    .replace(/<(br|\/p|\/div|\/section|\/dt|\/dd|\/figcaption)[^>]*>/g, "\n")
    // A space, not nothing: a label and its number sit in sibling elements
    // ("Finished" and "41"), and removing the tags ran them together.
    .replace(ANY, " ")).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n\s*\n\s*\n+/g, "\n\n").trim()
    .replace(new RegExp(`${MARK}\\s*${PAD}*(?=${KEPT})`, "g"), "")
    // (an item's first words stand on its marker's line, whatever box they are in)
    .replace(new RegExp(`${MARK}\\s*(?![\\s${PAD}]|- |\\d+\\. )`, "g"), "").replaceAll(MARK, "").replaceAll(PAD, " ")
    // (code stands where its item puts it, the rest of it under its own first column)
    .replace(new RegExp(`^( *(?:- |\\d+\\. )?)${KEPT}(\\d+)${KEPT}`, "gm"), (_, item, i) => item + blocks[i].replace(/\n(?=.)/g, `\n${" ".repeat(item.length)}`));
}
