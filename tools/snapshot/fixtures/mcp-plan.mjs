// What the suites of mcp.mjs share (test-mcp.mjs, test-mcp-bridge.mjs): a plan of a library's pages and sets, and which
// calls only keep a part of the store call's code.
export const plan = [
  { index: 1, name: 'Button', sets: [{ id: '1:1', walks: 500 }, { id: '1:2', walks: 500 }] },
  { index: 2, name: 'Table', sets: [{ id: '2:1', walks: 4000 }] },
  { index: 4, name: 'Chip', sets: [{ id: '4:1', walks: 100 }, { id: '4:2', walks: 1000 }, { id: '4:3', walks: 450 }] },
];
export const kept = (w) => /its code, part \d+ of \d+, kept for the last/.test(w);
