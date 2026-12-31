/*
 * tools/claude-hooks/heredoc.mjs — where a here-doc of a shell command begins and ends: the one pattern of every hook
 * that reads a command, a module of its own so that none loads another for it.
 *
 * A here-doc, from its << to the end of its body: opener's word, the rest of its line, the body ('' where it has none).
 * It ends at a line that is its word alone (tabs before it only under <<-, which the look back at its own opener tells), or the word with what closes the text around it
 * (`E)`, `E"`). A line that only begins with the word (python's `E = 1` or `E.append(1)` under <<E) does not end it: the
 * rest was read as shell (reports ff47615e, d5191156). A here-string (<<<) opens none.
 */
export const HEREDOC = /(?<!<)<<(?!<)-?\s*['"]?([^\s'"\\`$<>|&;()]+)(?![^\s'"\\`$<>|&;()])['"]?([^\n]*)\n([\s\S]*?)(?:\n|(?<=\n))(?:\t+(?=\1)(?<=<<-\s*['"]?\1['"]?\2\n\3\n?\t+))?\1(?=[ \t]*(?:[\n)"'`]|$))/g;
