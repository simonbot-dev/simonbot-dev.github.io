// Reading lists, working out what replaces what, and the odd cases that once were or could be wrong. No network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { cmp, upstream, rel } from '../deb.mjs';
import { add, load, releases } from '../lists.mjs';
import { relations, answer, successor, typed, remember, removals, deleted } from '../why.mjs';
import { look, pick, REPOS } from '../repos.mjs';
import { brew } from '../brew.mjs';
import { read } from '../client.mjs';

const pkg = (n, v, more = {}) => Object.entries({ Package: n, Version: v, Section: 'universe/net', ...more }).map((e) => e.join(': ')).join('\n');
const side = (list, known = []) => { const map = new Map(), refs = new Set(); add(map, refs, list.join('\n\n'), 'main'); return relations({ map, refs }, new Set(known), {}); };
const last = (v, s, t) => ({ v, s, t });

test('versions are ordered as dpkg orders them', () => {
  for (const [a, b] of [['1.0~rc1', '1.0'], ['1.9', '1.10'], ['9', '1:1'], ['1.0-1', '1.0-1ubuntu1'], ['2.0', '2.0a'], ['1.0-1', '1.0.1-1'], ['0', '0.0-1']]) { assert.ok(cmp(a, b) < 0, `${a} < ${b}`); assert.ok(cmp(b, a) > 0); }
  assert.equal(cmp('1.0', '1.0-0'), 0); assert.equal(cmp('01', '1'), 0); assert.equal(upstream('2:8.39-15build1'), '8.39'); assert.equal(upstream('2.9.14+dfsg-1.3'), '2.9.14');
  assert.deepEqual(rel('libc6 (>= 2.1), foo:any | bar'), [['libc6', '>=', '2.1'], ['foo'], ['bar']]);
});

test('a list is read only when its checksum fits, and names that are no names are dropped', async () => {
  const many = Array.from({ length: 21000 }, (_, i) => pkg(`p${i}`, '1')), list = [...many, pkg('nano', '7.2-1'), pkg('$(reboot)', '1'), pkg('nano', '7.10-1', { Description: 'small editor' })].join('\n\n'), gz = gzipSync(list), sum = (b) => createHash('sha256').update(b).digest('hex');
  const site = (hash) => async (u) => (/\/trusty\/InRelease$/.test(u) ? Buffer.from(`Date: Thu, 01 Jan 2026 00:00:00 UTC\nSHA256:\n ${hash} ${gz.length} main/binary-amd64/Packages.gz\n`) : /trusty\/main\/binary-amd64\/Packages\.gz$/.test(u) ? gz : null);
  const r = { code: 'trusty', os: 'ubuntu', version: '14.04' }, l = await load(r, site(sum(gz)));
  assert.deepEqual([...l.map.keys()].slice(21000), ['nano']); assert.equal(l.map.get('nano').v, '7.10-1');
  await assert.rejects(load(r, Object.assign(site('0'.repeat(64)), { wait: 1 })), /checksum/);
});

test('what apt says, and what takes the place of a missing package', () => {
  const r = side([pkg('fastfetch', '2.40', { Provides: 'neofetch' }), pkg('needs', '1', { Depends: 'ghost' }), pkg('libasound2t64', '1.2', { Source: 'alsa-lib', Section: 'libs' }), pkg('mta-a', '1', { Provides: 'mta' }), pkg('mta-b', '1', { Provides: 'mta' }),
    pkg('php8.5-cli', '8.5.1', { Source: 'php8.5' }), pkg('php-cli', '2:8.5', { Source: 'php-defaults', Depends: 'php8.5-cli' }), pkg('libicu78', '78.1', { Source: 'icu', Section: 'libs' }), pkg('libxml2-16', '2.14', { Source: 'libxml2', Section: 'libs' }), pkg('eza', '0.20', { Replaces: 'exa (<< 0.11)', Description: 'Modern replacement for ls' }), pkg('manpages', '6', { Replaces: 'initscripts (<< 3.0)', Description: 'Manual pages' }), pkg('squid', '6')],
  ['neofetch', 'ghost', 'libasound2', 'mta', 'php8.3-cli', 'libicu70', 'exa', 'libxml2', 'python2.7', 'initscripts', 'squid3']);
  assert.equal(answer(r, 'fastfetch').is, 'here'); assert.deepEqual(answer(r, 'neofetch'), { is: 'other', by: ['fastfetch'] }); assert.equal(answer(r, 'mta').is, 'choice'); assert.equal(answer(r, 'ghost').is, 'known'); assert.equal(answer(r, 'nothing').is, 'unknown');
  const next = (n, l) => { const s = successor(r, n, l); return [s?.kind, typed(n, s)?.join(' ') ?? null]; };
  assert.deepEqual(next('neofetch', last('7.1', 'neofetch')), ['provides', 'fastfetch']);
  assert.deepEqual(next('libasound2', last('1.1', 'alsa-lib')), ['t64', 'libasound2t64']);
  assert.deepEqual(next('php8.3-cli', last('8.3', 'php8.3')), ['family', 'php-cli']);
  assert.deepEqual(next('mta', last('1', 'mta')), ['choice', null]);
  assert.deepEqual(next('libicu70', last('70.1', 'icu')), ['family', null]); // another version of a library is no replacement
  assert.deepEqual(next('libxml2', last('2.12', 'libxml2')), ['family', null]);
  assert.deepEqual(next('exa', { ...last('0.10.1', 'exa'), d: 'Modern replacement for ls' }), ['replaces', 'eza']);
  assert.deepEqual(next('initscripts', { ...last('2.88', 'sysvinit'), d: 'Scripts for starting up' }), [undefined, null]); // manpages only took over one of its files
  assert.deepEqual(next('squid3', last('4.8', 'squid', ['lsb-base'])), ['bare', 'squid']); // the stand-in named only a helper
  assert.deepEqual(next('ghost', last('1', 'ghost')), [undefined, null]);
});

test('what stood in for a name in an older release still counts, a mere pointer to a snap does not', () => {
  const old = side([pkg('fastfetch', '2.0', { Provides: 'neofetch' }), pkg('maas', '1:0.7', { Provides: 'dhcpd', Description: 'Transitional package to the maas snap' })], ['neofetch', 'dhcpd']), past = {}; remember(past, 'plucky', old, ['neofetch', 'dhcpd']);
  const r = side([pkg('fastfetch', '2.9'), pkg('maas', '4')]); r.past = past; assert.deepEqual(successor(r, 'neofetch', last('7', 'neofetch')), { kind: 'past', to: ['fastfetch'], was: 'provides', in: 'plucky' }); assert.equal(successor(r, 'dhcpd', last('4', 'dhcp')), null);
});

test('Python 2 is never called an older Python 3', () => {
  const r = side([pkg('python3.13', '3.13', { Source: 'python3.13' }), pkg('libpython3.13', '3.13', { Source: 'python3.13', Section: 'libs' })], ['python2.7', 'libpython2.7']);
  assert.equal(successor(r, 'python2.7', last('2.7.18', 'python2.7')), null); assert.equal(successor(r, 'libpython2.7', last('2.7.18', 'python2.7')), null);
});

test('reasons for a removal: newest wins, other machines do not count, addresses are hidden', () => {
  const t = (day, why, body) => `Date: ${day}\nFtpmaster: Someone\nSuite: unstable\n${body}\nReason: ${why}\nBug: 12`;
  const m = removals([t('Tue, 05 Feb 2019 10:00:00 +0000', 'old', 'Sources:\n nano_1'), t('Wed, 05 Feb 2025 10:00:00 +0000', 'RoQA; ask me@example.org', 'Sources:\n nano_2\nBinaries:\n nano_2 [amd64]'), t('Thu, 06 Feb 2025 10:00:00 +0000', 'NBS', 'Binaries:\n nano_2 [mips]')].join('\n\n'), new Set(['nano']));
  assert.deepEqual(m.get('nano'), { day: '2025-02-05', why: 'RoQA; ask (address)', bug: '12', whole: true });
  assert.deepEqual(deleted([{ status: 'Deleted', pocket: 'Release', removal_comment: 'moved to noble-updates', date_superseded: '2024-01-01', distro_series_link: 'x/noble' }]), []);
});

test('a repository: nothing there, empty, or packages', async () => {
  const at = (files) => async (u) => { const f = Object.entries(files).find(([k]) => u.endsWith(k)); return f ? Buffer.from(f[1]) : null; }, spec = 'https://repo.example/apt|noble|main';
  assert.equal(await look(spec, ['tool'], at({})), null); assert.equal(await look(spec, ['tool'], at({ InRelease: '<html>Not here</html>' })), null);
  assert.equal((await look(spec, ['tool'], at({ InRelease: 'Origin: X\nSHA256:\n abc 0 main/binary-amd64/Packages\n' }))).n, 0);
  const full = await look(spec, ['tool-#'], at({ InRelease: 'Origin: X\n', Packages: ['tool-9', 'tool-10', 'tool-2', 'tool-1'].map((n) => pkg(n, '1')).join('\n\n') }));
  assert.equal(full.n, 4); assert.deepEqual(Object.keys(full.main), ['tool-10', 'tool-9', 'tool-2']); assert.deepEqual(pick({ a: '1' }, ['a', 'b']), ['a']);
  await assert.rejects(look(spec, ['tool'], at({ InRelease: 'Origin: X\n' })), /without a package list/);
  assert.equal(new Set(REPOS.map((r) => r.id)).size, REPOS.length); for (const r of REPOS) assert.match(r.home, /^https:\/\//, r.id);
});

test('Homebrew: only what is on its way out, and no name that could break out of a command', () => {
  const l = brew([{ name: 'exa', disabled: true, disable_reason: 'unmaintained', disable_date: '2024-09-05', disable_replacement_formula: 'eza', versions: { stable: '1' } }, { name: 'fine', versions: {} }, { name: 'odd', deprecated: true, deprecation_reason: 'x', deprecation_replacement_formula: 'a; rm -rf ~', versions: {} }], [], { items: [{ formula: 'exa', count: '1,234' }] }, {});
  assert.deepEqual(l.map((e) => [e.key, e.data.to, e.data.inst]), [['formula/exa', ['formula', 'eza'], 1234], ['formula/odd', null, 0]]);
});

test('the search box understands pasted messages', () => {
  const n = (t) => read(t).names;
  assert.deepEqual(n('E: Unable to locate package a-one\nE: Unable to locate package b-two'), ['a-one', 'b-two']); assert.deepEqual(n("E: Package 'libasound2' has no installation candidate"), ['libasound2']);
  assert.deepEqual(n('Package ntp is not available, but is referred to by another package.'), ['ntp']); assert.deepEqual(n('sudo apt-get update && sudo apt-get install -y libssl1.1 exa:i386 && echo hi'), ['libssl1.1', 'exa']);
  assert.deepEqual(n('E: Unable to locate package php8.3.'), ['php8.3']); assert.deepEqual(n('Error: exa has been disabled because it is not maintained upstream!'), ['exa']); assert.deepEqual(n(' Neofetch '), ['neofetch']);
  const r = read("E: The repository 'http://ppa.launchpad.net/ondrej/php/ubuntu resolute Release' does not have a Release file."); assert.equal(r.repo, 'ppa.launchpadcontent.net/ondrej/php/ubuntu'); assert.equal(r.code, 'resolute');
  assert.equal(read('W: Failed to fetch https://repo.mongodb.org/apt/ubuntu/dists/resolute/mongodb-org/7.0/InRelease  403  Forbidden').code, 'resolute');
});

test('a new release is found by itself, and an ended one is known as ended', () => {
  const u = 'version,codename,series,created,release,eol,eol-server,eol-esm\n24.04 LTS,Noble,noble,2023-10-12,2024-04-25,2029-05-31,2029-05-31,2034-04-25\n27.10,Next,next,2027-04-20,2027-10-14,2028-07-14\n', d = 'version,codename,series,created,release,eol,eol-lts,eol-elts\n13,Trixie,trixie,2023-06-10,2025-08-09,2028-08-09,2030-06-30,2035-06-30\n,Sid,sid,1993-08-16\n';
  assert.deepEqual(releases(u, d, '2026-12-29').map((r) => r.code), ['noble', 'trixie', 'sid']); assert.equal(releases(u, d, '2027-05-01').find((r) => r.code === 'next').dev, true); assert.equal(releases(u, d, '2027-11-01').find((r) => r.code === 'next').dev, false);
});
