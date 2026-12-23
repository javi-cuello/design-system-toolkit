// What a suite's stand-in answers a call with: a promise of the one value it is given.
export const gives = (x) => async () => x;
