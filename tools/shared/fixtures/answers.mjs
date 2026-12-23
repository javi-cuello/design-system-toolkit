// What a suite's stand-in answers a call with, whatever it is asked: the one value it is given (`always`), or a promise of it (`gives`).
export const always = (x) => () => x;
export const gives = (x) => async () => x;
// …what it was given, as it is (`itself`); or nothing, ever (`never`).
export const itself = (x) => x;
export const never = () => new Promise(() => {});
