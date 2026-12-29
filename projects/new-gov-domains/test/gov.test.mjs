import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse, diff, broken, blanked, append, readLog, state, update } from '../core.mjs';
import { model, same, alike } from '../model.mjs';
import { nameServers } from '../fetch.mjs';
const NEW = 'Domain name,Domain type,Organization name,Suborganization name,City,State,Security contact email\n', row = (d, o, s = '', t = 'Federal - Executive') => `${d},${t},${o},${s},Washington,DC,secret@x.gov\n`;
test('reads every layout the list ever had, and never the contact', () => {
  const now = parse(`${NEW}${row('Aliens.gov', 'Executive Office of the President', 'White House Office')}abc.gov,City - Election,"Town of A, B",,A,TX,(blank)\n`);
  assert.deepEqual(now.get('aliens.gov'), ['X', 'Executive Office of the President', 'White House Office', 'Washington', 'DC']); assert.deepEqual(now.get('abc.gov'), ['C', 'Town of A, B', '', 'A', 'TX']); assert.ok(!JSON.stringify([...now]).includes('secret'));
  const old = parse('\ufeffDomain Name,Domain Type,Agency,Organization,City,State,Security Contact Email\r\nNASA.GOV,Federal Agency - Executive,NASA,NASA HQ,Huntsville,AL,x\r\nTOWN.GOV,City,Non-Federal Agency,Town of T,T,OH,x\r\n');
  assert.deepEqual(old.get('nasa.gov').slice(0, 3), ['X', 'NASA', 'NASA HQ']); assert.deepEqual(old.get('town.gov').slice(0, 3), ['C', 'Town of T', '']);
  assert.deepEqual(parse('Domain Name,Domain Type,Agency,City,State\nX.GOV,Native Sovereign Nation,Non-Federal Agency,X,AZ\n').get('x.gov'), ['T', '', '', 'X', 'AZ']); assert.equal(parse('.gov domain data has moved'), null); assert.equal(parse(`${NEW}q.gov,Something new,Q,,Q,QQ,\n`).get('q.gov')[0], 'U');
});
test('log lines, and versions that look broken', () => {
  const a = parse(NEW + row('a.gov', 'Department of X') + row('b.gov', 'B')), b = parse(NEW + row('a.gov', 'DEPARTMENT OF X') + row('c.gov', 'C'));
  assert.deepEqual(diff('2027-01-02', a, b).map((l) => l.slice(0, 4)), [['2027-01-02', '@', 2], ['2027-01-02', '+', 'c.gov', 'X'], ['2027-01-02', '-', 'b.gov']]);
  const big = new Map(Array.from({ length: 200 }, (_, i) => [`${i}.gov`, ['X', 'O', 'S', 'C', 'DC']])), half = new Map([...big].slice(0, 100)), empty = new Map([...big].map(([k, v]) => [k, ['X', 'O', '', '', '']]));
  assert.equal(blanked(big, empty), 200); assert.equal(broken(big, half, [big, big, big, big]), true); assert.equal(broken(big, empty, [empty, big, big, big]), true); assert.equal(broken(big, half, [half, half, half, half]), false); assert.equal(broken(big, big, []), false); assert.equal(broken(big, half, []), true);
});
test('one record per address: first seen, new owner, gone, back', () => {
  const v = (d, n) => [d, '@', String(n)], e = (d, op, n, o) => [d, op, n, 'X', o, '', '', ''], m = model([v('2026-01-01', 1), e('2026-01-01', '+', 'old.gov', 'Department of State'), v('2026-01-02', 2), e('2026-01-02', '+', 'x.gov', 'Executive Office of the President'), v('2026-01-05', 1), ['2026-01-05', '-', 'old.gov'], v('2026-03-01', 2), e('2026-03-01', '+', 'old.gov', 'Department of State'), e('2026-03-01', '=', 'x.gov', 'Department of Energy'), v('2026-03-02', 2), e('2026-03-02', '=', 'x.gov', 'U.S. Department of Energy')]);
  const x = m.by.get('x.gov'), o = m.by.get('old.gov'); assert.deepEqual([x.first, x.before, x.start, x.moves], ['2026-01-02', '2026-01-01', false, [['2026-03-01', 'Executive Office of the President', 'Department of Energy']]]); assert.equal(o.start, true); assert.deepEqual(o.breaks, [['2026-01-05', '2026-03-01']]); assert.equal(o.gone, null);
});
test('wordings, similar names, name servers', () => {
  assert.equal(same('Federal Reserve Board of Governors', 'Board of Governors of the Federal Reserve'), true); assert.equal(same('U.S. Department of Energy', 'Department of Energy'), true); assert.equal(same('Department of State', 'Department of the Treasury'), false);
  const l = ['alien', 'aguacaliente-nsn', 'trumpcard', 'trumprx'].map((x) => ({ name: `${x}.gov` })); assert.deepEqual(alike('aliens.gov', l).map((x) => x.name), ['alien.gov']); assert.deepEqual(alike('trumprx.gov', l).map((x) => x.name), ['trumpcard.gov']);
  assert.deepEqual(nameServers('aliens.gov.\t10800\tIN\tNS\twally.ns.cloudflare.com.\na.aliens.gov.\t1\tIN\tNS\tx.y.\nn.gov. 1 IN NS a1-32.akam.net.\n'), { 'aliens.gov': ['Cloudflare'], 'n.gov': ['Akamai'] });
});
test('follows the source from version to version and skips a broken one', () => {
  const d = mkdtempSync(join(tmpdir(), 'gov-')), g = (...a) => execFileSync('git', a, { cwd: d, env: { ...process.env, GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x', GIT_COMMITTER_DATE: when } }), logs = `${d}/log/`; let when = '2027-01-01T12:00:00Z'; g('init', '-q', '.');
  const many = Array.from({ length: 60 }, (_, i) => row(`n${i}.gov`, 'O')).join(''), put = (day, t) => { when = `${day}T12:00:00Z`; writeFileSync(join(d, 'current-full.csv'), NEW + t); g('add', 'current-full.csv'); g('commit', '-qm', day); };
  put('2027-01-01', many); put('2027-01-02', many + row('new.gov', 'N')); assert.equal(update(d, logs).lines, 63); assert.equal(update(d, logs).lines, 0);
  put('2027-01-03', row('new.gov', 'N')); put('2027-01-04', many + row('new.gov', 'N') + row('two.gov', 'N')); const r = update(d, logs); assert.deepEqual(r.skipped, ['2027-01-03']); assert.equal(state(readLog(logs)).list.size, 62);
});
test('builds the whole site from the log', () => {
  const d = mkdtempSync(join(tmpdir(), 'gov-')); writeFileSync(join(d, 'in.json'), JSON.stringify({ checked: '2027-01-01', ns: {} }));
  const o = execFileSync(process.execPath, ['projects/new-gov-domains/build.mjs', d, join(d, 'out')], { env: { ...process.env, META: join(d, 'meta.json') } }).toString(); assert.match(o, /"problems":0/);
  const p = readFileSync(join(d, 'out/address/aliens/index.html'), 'utf8'); assert.match(p, /March 18, 2026/); assert.match(p, /Not a government website/); assert.equal(/@[a-z0-9.-]+\.gov/i.test(readFileSync(join(d, 'out/gov-addresses.csv'), 'utf8')), false);
});
