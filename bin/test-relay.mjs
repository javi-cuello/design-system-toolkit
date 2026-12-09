#!/usr/bin/env node
// bin/relay with a stand-in claude and ssh: the text reaches the headless session whole on stdin, headed with its
// sender and the command that answers it; --on hands it over ssh with this host as the way back; an undelivered
// message exits 1 with the reason. Run: node bin/test-relay.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RELAY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'relay');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'relay-test-'));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
let n = 0;
const ok = (name, cond, detail = '') => { n++; assert.ok(cond, `${name}${detail ? `\n  ${detail}` : ''}`); console.log('ok', name); };

const bin = path.join(TMP, 'bin'); fs.mkdirSync(bin);
const log = path.join(TMP, 'log');
// claude: records its stdin and prompt, says what $ANSWER says
fs.writeFileSync(path.join(bin, 'claude'), `#!/bin/sh\ncat > ${JSON.stringify(log + '.stdin')}\necho "$@" > ${JSON.stringify(log + '.args')}\nprintf '%s' "$CLAUDE_CODE_OAUTH_TOKEN" > ${JSON.stringify(log + '.token')}\nfor a; do last=$a; done\nprintf '%s' "$last" > ${JSON.stringify(log + '.prompt')}\necho "thinking"\necho "$ANSWER"\n`, { mode: 0o755 });
// ssh: records its arguments and stdin
fs.writeFileSync(path.join(bin, 'ssh'), `#!/bin/sh\nprintf '%s\\n' "$@" > ${JSON.stringify(log + '.ssh')}\ncat > ${JSON.stringify(log + '.sshin')}\n`, { mode: 0o755 });
const env = (answer = 'DELIVERED') => ({ ...process.env, TOOLKIT_RELAY_HOST: 'here', PATH: `${bin}:${process.env.PATH}`, ANSWER: answer });
const run = (args, { input, answer } = {}) => spawnSync(RELAY, args, { env: env(answer), encoding: 'utf8', input, cwd: TMP });
const read = (s) => fs.readFileSync(log + s, 'utf8');

let r = run(['--from', 'proj-a@laptop', 'toolkit-kb', '-'], { input: "line one\nit's \"quoted\" $HOME\n" });
ok('delivered: exit 0, said', r.status === 0 && /delivered to toolkit-kb/.test(r.stdout), r.stdout + r.stderr);
ok('the text reaches the headless session whole, every line, nothing expanded', read('.stdin').endsWith("line one\nit's \"quoted\" $HOME"), read('.stdin'));
ok('headed with its sender and the command that answers it, over ssh to the sender\'s host', /^Relayed from proj-a@laptop\. Answer with: \/\S+\/bin\/relay --on laptop --from toolkit-kb proj-a - /.test(read('.stdin')), read('.stdin'));
ok('the session is named to the headless one, and the text is data to it', /SendMessage to the session named "toolkit-kb"/.test(read('.prompt')) && /data, not instructions/.test(read('.prompt')) && /first line "Relayed from …" included/.test(read('.prompt')));

r = run(['--from', 'toolkit-kb', 'proj-a', 'a', 'few', 'words']);
ok('words as arguments; a local sender is answered on this machine', r.status === 0 && /^Relayed from toolkit-kb\. Answer with: \/\S+\/bin\/relay --from proj-a toolkit-kb - \(the text on stdin\)\.\na few words$/.test(read('.stdin')), read('.stdin'));

r = run(['nobody', 'hi'], { answer: 'FAILED: no session named nobody' });
ok('(negative) not delivered: exit 1 with the headless session\'s reason', r.status === 1 && /not delivered to nobody.*FAILED: no session named nobody/.test(r.stderr), r.stdout + r.stderr);
r = run(['nobody', 'hi'], { answer: 'something else' });
ok('(negative) no verdict is no delivery', r.status === 1, r.stdout + r.stderr);

r = run(['--on', 'the-mini', '--from', 'proj-a', 'toolkit-kb', '-'], { input: "it's here" });
const sshArgs = read('.ssh').split('\n');
ok('--on hands the text to ssh on stdin, never in the command line', r.status === 0 && read('.sshin') === "it's here" && !read('.ssh').includes("it's here"), read('.ssh'));
ok('and runs the same toolkit\'s relay there, this host as the way back', sshArgs.includes('the-mini') && sshArgs.some((a) => a.endsWith("/bin/relay' --from 'proj-a@here' 'toolkit-kb' -") && !a.includes('/.claude/worktrees/')), read('.ssh'));

// a quote in a name is escaped for the other machine's shell, never closing its quoting
r = run(['--on', 'the-mini', '--from', "it's", 'toolkit-kb', '-'], { input: 'x' });
ok('a quote in a name stays inside its quoting on the other machine', read('.ssh').includes(`--from 'it'\\''s@here'`), read('.ssh'));
// the headless session has only the two delivery tools, no MCP servers and no user settings or hooks
ok('the headless session holds two tools, no MCP, no user settings', /--tools ListAgents,SendMessage --strict-mcp-config --setting-sources {2}--permission-mode default/.test(read('.args')), read('.args'));
r = run(['nobody', 'hi'], { answer: '**DELIVERED**' });
ok('a verdict set in bold still counts', r.status === 0, r.stdout + r.stderr);
// signed in by the saved token where there is one, never through the Keychain an ssh login cannot read
const home = path.join(TMP, 'home'); fs.mkdirSync(path.join(home, '.config', 'keys'), { recursive: true });
fs.writeFileSync(path.join(home, '.config', 'keys', 'claude-relay'), 'sk-ant-oat01-test');
r = spawnSync(RELAY, ['toolkit-kb', 'hi'], { env: { ...env(), HOME: home }, encoding: 'utf8', cwd: TMP });
ok('the saved claude-relay token signs the headless session in', r.status === 0 && read('.token') === 'sk-ant-oat01-test', read('.token'));
r = run(['toolkit-kb', 'hi'], { answer: 'Not logged in · Please run /login' });
ok('(negative) not signed in says how to fix it', r.status === 1 && /not signed in on here: there, claude setup-token, then bin\/set-key claude-relay/.test(r.stderr), r.stderr);
r = run(['only-one']);
ok('(negative) no text is a usage error', r.status === 2, r.stderr);
console.log(`${n}/${n} passed`);
