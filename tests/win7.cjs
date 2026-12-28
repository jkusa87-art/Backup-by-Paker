/* Wydanie dla starszych Windows: prawdziwy program na Electronie 22 (32 bity w Windows) robi kopię folderu, sprawdza ją i przywraca.
   Uruchamianie: cd desktop && <electron 22> ../tests/win7.cjs */
const { app, BrowserWindow, dialog } = require('electron'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'paker7-')); app.setPath('userData', path.join(T, 'dane'));
process.on('unhandledRejection', (e) => { console.error(e); process.exit(1); });
setTimeout(() => { console.error('Za długo'); process.exit(1); }, 90000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
app.on('web-contents-created', (_e, wc) => { wc.on('console-message', (e, l, m) => { if (l > 2 && !/net::|Failed to load resource/.test(m)) errs.push(m); }); wc.on('preload-error', (e, p, x) => errs.push('preload: ' + x)); });
require('../desktop/main.js');
(async () => {
  assert.equal(parseInt(process.versions.electron, 10), 22); if (process.platform === 'win32') assert.equal(process.arch, 'ia32');
  await app.whenReady(); let w; for (let i = 0; i < 60 && !((w = BrowserWindow.getAllWindows()[0]) && !w.webContents.isLoading()); i++) await wait(300); await wait(1500);
  const js = (c) => w.webContents.executeJavaScript(c);
  assert.equal(await js("document.getElementById('app').children.length > 0"), true, 'okno ma być narysowane');
  assert.equal(await js("Promise.resolve(window.pakerFolder('state')).then((s) => typeof s.dir)"), 'string');
  const src = path.join(T, 'źródło'), dst = path.join(T, 'kopia'), back = path.join(T, 'powrót'); for (const d of [path.join(src, 'pod'), dst, back]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(src, 'a.txt'), 'zażółć'); fs.writeFileSync(path.join(src, 'pod', 'b.bin'), Buffer.alloc(300000, 7));
  const pick = []; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [pick.shift()] });
  const call = (f, ...a) => js(`window.paker.${f}(...${JSON.stringify(a)})`);
  pick.push(src, dst); assert.equal((await call('pickFolder')).path, src); assert.equal((await call('pickFolder')).path, dst);
  const s = await call('jobSave', { name: 'Próba', sources: [src], dest: dst, mode: 'mirror', verify: true, excludes: '', autoEvery: 0 }); assert(s.job, JSON.stringify(s)); const id = s.job.id;
  let r = await call('jobRun', id, {}); assert.equal(r.copied, 2); assert.deepEqual(r.errors, []);
  r = await call('jobRun', id, {}); assert.equal(r.copied + r.updated, 0); assert.equal(r.skipped, 2);
  fs.unlinkSync(path.join(src, 'a.txt')); r = await call('jobRun', id, {}); assert.equal(r.removed, 1); fs.writeFileSync(path.join(src, 'a.txt'), 'zażółć'); await call('jobRun', id, {});
  r = await call('jobVerify', id); assert.equal(r.checked, 2); assert.deepEqual([r.missing, r.changed], [[], []]);
  pick.push(back); r = await call('jobRestore', id); assert.equal(r.copied, 2); assert.equal(fs.readFileSync(path.join(back, 'źródło', 'a.txt'), 'utf8'), 'zażółć'); assert.equal(fs.readFileSync(path.join(back, 'źródło', 'pod', 'b.bin')).length, 300000);
  if (process.env.OBRAZ) fs.writeFileSync(process.env.OBRAZ, (await w.webContents.capturePage()).toPNG());
  assert.deepEqual(errs, []); console.log('Wydanie dla starszych Windows: OK'); app.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
