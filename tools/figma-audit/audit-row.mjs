// The component an audit row is filed against: its `where` up to the first
// em dash (a panel) or chevron (a path), so "Button — properties panel" is
// Button. One definition, for the row writer (node) and the dashboard
// (browser): two copies had to agree by comment, and the separators are the
// whole of the rule (toolkit-standard §D 1).
export const componentOf = (where) =>
  String(where || "").split(" — ")[0].split(" › ")[0].replace(/\s+/g, " ").trim();

// Where a row points, for a person: its component and the layer in it. `where`
// alone is what a row is matched on, so the layer is a field beside it, and a
// layer renamed in the file never mints a second row.
export const placeOf = (r) => String((r && r.where) || "") + (r && r.layer ? " › " + r.layer : "");
// The node to open for it: the layer's, else the component's. `node` stays the component's, which its page is found by.
export const openNodeOf = (r) => (r && (r.layerNode || r.node)) || null;

// Is an audit row still in the queue? One definition, for the row writer
// (node) and the dashboard (browser) alike: a row is settled when a pass has
// read the file and said so — `verified === true`. Not `!done`: a row the
// maintainer ticked and nothing has verified is still drawn in the open list,
// and counting it closed made one project's site say 49 where its dashboard
// said 56. Two copies of this line drifted into "189 vs 190 open" once
// already (toolkit-standard §D 1).
export const isOpen = (r) => !!r && r.verified !== true;
