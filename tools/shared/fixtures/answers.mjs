// What a suite's stand-in answers a call with, whatever it is asked: the one value it is given (`always`), or a promise of it (`gives`).
export const always = (x) => () => x;
export const gives = (x) => async () => x;
// …what a table holds under the id asked for, or null (`heldIn`); a refusal, in the words given (`refuses`);
export const heldIn = (held) => async (id) => held[id] || null;
export const refuses = (why) => async () => { throw new Error(why); };
// …what it was given, as it is (`itself`); or nothing, ever (`never`).
export const itself = (x) => x;
export const never = () => new Promise(() => {});
// …and one that keeps in `list` each thing it is told.
export const keeps = (list) => (x) => { list.push(x); };
