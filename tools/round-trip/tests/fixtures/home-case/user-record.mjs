/* The user record's home as test-sound.mjs reads it (os.userInfo()), the folder test-home-case.mjs names (PLANTED_HOME),
   in its own temp folder. Loaded by --import into test-sound.mjs alone. */
import os from 'node:os';

const real = os.userInfo;
os.userInfo = (o) => ({ ...real.call(os, o), homedir: process.env.PLANTED_HOME });
