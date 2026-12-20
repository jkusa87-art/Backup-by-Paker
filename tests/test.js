const assert = require('assert');
const B = require('../shared/core.js');
const I = require('../shared/i18n.js');
const u8 = (s) => new TextEncoder().encode(s);

(async () => {
  // CRC-32 (wartość wzorcowa dla „123456789”)
  assert.strictEqual(B.crc32(u8('123456789')), 0xCBF43926);

  // ZIP: zapis, odczyt, kontrola
  const big = u8('abc'.repeat(5000));
  const entries = [
    { name: 'a.txt', data: u8('Zażółć gęślą jaźń'), mtime: Date.UTC(2024, 5, 1, 12, 0, 0) },
    { name: 'folder/duży.txt', data: big },
    { name: 'pusty.bin', data: new Uint8Array(0) },
  ];
  for (const compress of [true, false]) {
    const zip = await B.makeZip(entries, { compress });
    const idx = B.readZipIndex(zip);
    assert.deepStrictEqual(idx.map((e) => e.name), ['a.txt', 'folder/duży.txt', 'pusty.bin']);
    assert.strictEqual(idx[1].method, compress ? 8 : 0);
    if (compress) assert.ok(zip.length < big.length / 3, 'kompresja działa');
    const d = await B.readEntry(zip, idx[0]);
    assert.strictEqual(new TextDecoder().decode(d), 'Zażółć gęślą jaźń');
    assert.deepStrictEqual(await B.verifyZip(zip), { ok: true, bad: [], count: 3 });
    // uszkodzenie jednego bajtu danych musi zostać wykryte
    const bad = zip.slice(); bad[30 + 5 + 3] ^= 0xFF;
    const r = await B.verifyZip(bad);
    assert.strictEqual(r.ok, false);
  }
  // gotowy ZIP z systemu (python zipfile) odczytuje się poprawnie
  const { execFileSync } = require('child_process'); const fs = require('fs'), os = require('os'), path = require('path');
  try {
    const f = path.join(os.tmpdir(), 'paker-test-' + process.pid + '.zip');
    execFileSync('python3', ['-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED);z.writestr("x/y.txt","hello "*100);z.writestr("z.txt","ąę");z.close()', f]);
    const bytes = new Uint8Array(fs.readFileSync(f)); fs.unlinkSync(f);
    assert.deepStrictEqual(await B.verifyZip(bytes), { ok: true, bad: [], count: 2 });
    assert.strictEqual(new TextDecoder().decode(await B.readEntry(bytes, B.readZipIndex(bytes)[1])), 'ąę');
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  // zip nie powstaje z groźnych nazw
  await assert.rejects(B.makeZip([{ name: '../x', data: u8('1') }]));
  await assert.rejects(B.makeZip([{ name: 'a', data: u8('1') }, { name: 'a', data: u8('2') }]));
  assert.strictEqual(B.cleanName('C:\\Users\\x\\plik.txt'), 'Users/x/plik.txt');
  assert.strictEqual(B.cleanName('/../etc'), '');
  assert.throws(() => B.readZipIndex(u8('to nie jest zip')));

  // wykluczenia
  const ex = B.compileExcludes('node_modules\n*.tmp\n# komentarz\n\nbuild/out\n**/cache');
  assert.ok(B.isExcluded('node_modules/x/y.js', ex));
  assert.ok(B.isExcluded('src/node_modules/x.js', ex));
  assert.ok(B.isExcluded('a/b.tmp', ex));
  assert.ok(!B.isExcluded('a/b.tmpx', ex));
  assert.ok(B.isExcluded('build/out/a.js', ex));
  assert.ok(!B.isExcluded('src/build/out/a.js', ex)); // wzorzec ze „/” jest zakotwiczony
  assert.ok(B.isExcluded('x/y/cache/z', ex));
  assert.ok(!B.isExcluded('notes.txt', ex));

  // plan kopii
  const S = [{ rel: 'a', size: 1, mtimeMs: 1000 }, { rel: 'b', size: 2, mtimeMs: 5000 }, { rel: 'c', size: 3, mtimeMs: 9000 }, { rel: 'D.txt', size: 4, mtimeMs: 1 }];
  const D = [{ rel: 'a', size: 1, mtimeMs: 2500 }, { rel: 'b', size: 9, mtimeMs: 5000 }, { rel: 'old', size: 1, mtimeMs: 1 }, { rel: 'd.TXT', size: 4, mtimeMs: 1 }];
  const p = B.plan(S, D);
  assert.deepStrictEqual(p.copy, ['c']);
  assert.deepStrictEqual(p.update, ['b']);
  assert.strictEqual(p.skip, 2); // a (różnica 1,5 s < 2 s) i D.txt (wielkość liter nie ma znaczenia)
  assert.deepStrictEqual(p.extra, ['old']);
  assert.strictEqual(p.bytes, 5);
  // przywracanie nie nadpisuje nowszych plików
  const p2 = B.plan([{ rel: 'x', size: 1, mtimeMs: 1000 }, { rel: 'y', size: 1, mtimeMs: 9000 }], [{ rel: 'x', size: 2, mtimeMs: 50000 }, { rel: 'y', size: 2, mtimeMs: 1000 }], { onlyNewer: true });
  assert.deepStrictEqual(p2.update, ['y']);
  assert.strictEqual(p2.skip, 1);

  // ścieżki
  assert.ok(B.isInside('C:\\Dane\\Kopia', 'c:/dane'));
  assert.ok(B.isInside('/a/b', '/a/b/'));
  assert.ok(!B.isInside('/a/bc', '/a/b'));
  assert.strictEqual(B.safeName('a/b:c'), 'a_b_c');
  assert.strictEqual(B.safeName('NUL'), '_NUL');
  assert.strictEqual(B.fmtBytes(1536), '1.50 KB');
  assert.strictEqual(B.fmtBytes(5), '5 B');
  assert.ok(/^\d{8}-\d{6}$/.test(B.stamp()));

  // tłumaczenia
  for (const [k, v] of Object.entries(I.D)) {
    assert.strictEqual(v.length, 13, k);
    const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
    for (const t of v) assert.strictEqual(vars(t), vars(k), 'zmienne w „' + k + '” → „' + t + '”');
  }
  assert.strictEqual(I.APP_NAMES.pl, 'Backup by Paker');
  console.log('Backup: testy OK');
})().catch((e) => { console.error(e); process.exit(1); });

// Paker Design System: bound installer motion to one cycle and honor Windows preferences.
{
  const installer = require('node:fs').readFileSync(require('node:path').join(__dirname, '../desktop/installer/backup.nsi'), 'utf8');
  assert.match(installer, /SystemParametersInfoW\(i 0x1042/);
  assert.match(installer, /\$\{If\} \$1 != 0\s+\$\{AndIf\} \$0 != 0\s+\$\{NSD_CreateTimer\} WelcomeAnimTick 200/);
  assert.match(installer, /\$\{If\} \$AnimIdx >= 6\s+\$\{NSD_KillTimer\} WelcomeAnimTick/);
  assert.match(installer, /Function WelcomeAnimLeave\s+\$\{NSD_KillTimer\} WelcomeAnimTick/);
}
