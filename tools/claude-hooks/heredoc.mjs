/*
 * tools/claude-hooks/heredoc.mjs — where a here-doc of a shell command begins and ends: the one pattern the hooks that
 * read a command share (gates.mjs, rules-read.mjs, stop-items.mjs, loose-ends.mjs, refusals.mjs), a module of its own so
 * that none loads another for it.
 *
 * A here-doc, from its << to the end of its body: opener's word, the rest of its line, the body. A line that sets a
 * variable of the word's name (python's `E = 1` under <<E) does not end it: the rest was read as shell (reports ff47615e,
 * d5191156). A here-string (<<<) opens none. deadline.mjs reads its own: a wind-down command's here-doc ends only at a
 * line that is its word alone, as the shell has it.
 */
export const HEREDOC = /(?<!<)<<(?!<)-?\s*['"]?(\w+)['"]?([^\n]*)\n([\s\S]*?)\n\1\b(?![ \t]*=)/g;
