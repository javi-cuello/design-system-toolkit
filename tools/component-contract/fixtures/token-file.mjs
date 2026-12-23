/* A small token file (from-snapshot.mjs's shape): an alias across collections, two modes, a hidden variable and one of a
   type a COLOR or a FLOAT is not. Read by test-to-figma-tokens.mjs and toolkit-check/traced-values.mjs. */
export const file = { collections: {
  Roles: { modes: ['Light', 'Dark'], defaultMode: 'Light', types: { Text: 'COLOR' }, values: { Light: { Text: '#ff000080' }, Dark: { Text: '#00ff00' } }, alias: { Light: { Text: 'Red' } }, scopes: { Text: ['TEXT_FILL', 'SHAPE_FILL'] }, codeSyntax: { Text: { WEB: 'var(--text)' } }, descriptions: { Text: 'Words.' } },
  Base: { modes: ['Value'], defaultMode: 'Value', types: { Red: 'COLOR', Gap: 'FLOAT', Fast: 'TIMING' }, values: { Value: { Red: '#ff000080', Gap: 8, Fast: 0.2 } }, hidden: ['Red'] } } };
