// Which file-watch events say nothing new. macOS's FSEvents, behind fs.watch, delivers events late: for files written
// just before the watch was made, and, on a recursive watch, for the watched folder itself, which libuv names by the
// folder's real basename (uv__fsevents_event_cb), so watching `audit` reports `audit`, a child that does not exist. A
// watcher that rebuilds on each of them builds twice for one change (test-own-pages, 2026-12-02: every land red).
import fs from "node:fs";
import path from "node:path";

// the name a recursive watch reports for its own folder: read once when the watch is made, as libuv reads it (the
// native realpath, so the case on disk and a link's target)
export function selfName(d) {
  try { return path.basename(fs.realpathSync.native(d)); } catch { return path.basename(d); }
}
// an event for the watched folder itself, named as a child that is not there. Its price: deleting a child named
// like the folder (`audit/audit`) is not seen until the next change.
export function selfEvent(d, name, me = selfName(d)) {
  return String(name) === me && !fs.existsSync(path.join(d, String(name)));
}
// An event that says nothing new for a build that started at `since` (ms): the folder's own event, or a path that is
// there and last changed before that build began, so the build read it. ctime, not mtime: a file moved into place
// keeps its old mtime, but its ctime is the move. A path that is gone is news (a deletion).
// Limits, said rather than solved: it trusts the clock (one stepped back after a build began hides the next writes
// until another change) and timestamps finer than a second (APFS has them; HFS+ or exFAT round down).
export function alreadyRead(d, name, since, me = selfName(d)) {
  if (name == null) return false;
  // an atomic save's temporary file is gone by the time its late event comes: the rename's event carries the change
  if (/\.tmp$/.test(String(name))) return true;
  if (selfEvent(d, name, me)) return true;
  try { return fs.lstatSync(path.join(d, String(name))).ctimeMs < since; } catch { return false; }
}
