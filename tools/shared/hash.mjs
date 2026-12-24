// A text's SHA-256, in hex: the one spelling of it, for a file that records what it was made from.
import { createHash } from 'node:crypto';

export const sha256 = (text) => createHash('sha256').update(text).digest('hex');
