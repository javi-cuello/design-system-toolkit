/* A JSON pointer from a list of keys (RFC 6901, https://www.rfc-editor.org/rfc/rfc6901 §3). One owner, read by the round trip. */

/* One key as a pointer's reference token: "~" becomes "~0" first, then "/" becomes "~1", the order §3 gives. */
const escapeKey = (key) => String(key).replace(/~/g, '~0').replace(/\//g, '~1');

export const pointer = (keys) => '/' + keys.map(escapeKey).join('/');
