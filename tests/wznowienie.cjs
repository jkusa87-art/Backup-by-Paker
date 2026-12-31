// Aktualizacja otwartego programu: zadanie w trakcie edycji wraca, a w czasie kopii program odmawia.
// Uruchomienie: xvfb-run -a node tests/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
const desk = path.join(__dirname, '..', 'desktop');
if (!process.versions.electron) {
  const electron = require(require.resolve('electron', { paths: [desk] })), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-'));
  const step = (n) => new Promise((ok) => { spawn(electron, ['--no-sandbox', __filename, n], { stdio: 'inherit', env: { ...process.env, PROBA: tmp, PAKER_WZNOWIENIE: path.join(tmp, 'prosby') } }).on('exit', ok); });
  (async () => { for (const n of ['edycja', 'powrot']) { assert.equal(await step(n), 0, 'krok: ' + n); console.log('✓', n); } fs.rmSync(tmp, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, BrowserWindow } = require('electron'), tmp = process.env.PROBA, step = process.argv.at(-1), sleep = (n) => new Promise((r) => setTimeout(r, n));
  const asks = process.env.PAKER_WZNOWIENIE, data = path.join(tmp, 'dane'), id = path.basename(process.execPath).replace(/\.exe$/i, '');
  app.setPath('userData', data); app.setPath('desktop', path.join(tmp, 'pulpit')); process.argv.splice(1, process.argv.length, desk);
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 180000);
  const wait = async (f, what) => { for (let i = 0; i < 400; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  const js = (s) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(s);
  const ask = () => { const f = path.join(asks, id + '-' + Date.now() + '.zamknij'); fs.writeFileSync(f, ''); return f; }; // po zgodzie program sam kończy się kodem 0
  const quit = async () => { for (;;) { ask(); await sleep(20000); } }; // świeżo otwarty program może jeszcze czytać dane i raz odmówić
  const refuses = async (what) => { const f = ask(); await wait(() => !fs.existsSync(f), what); await sleep(400); }; // skasowana prośba = odmowa, program działa dalej
  let puszczaj = null; const { dialog } = require('electron'); for (const k of ['showOpenDialog', 'showMessageBox']) dialog[k] = () => new Promise((r) => { puszczaj = (f) => { puszczaj = null; r({ canceled: !f, filePaths: f ? [f] : [], response: 0 }); }; }); // okna systemowe czekają na test
  require(path.join(desk, 'main.js'));
  app.whenReady().then(async () => {
    await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    await wait(() => js('!!window.pakerZapiszPrace'), 'program'); const src = path.join(tmp, 'zrodlo'), dst = path.join(tmp, 'cel'), val = () => js("[document.querySelector('#jFormCard').hidden, document.querySelector('#jName').value, document.querySelector('#jSrc').innerText.includes('zrodlo'), document.querySelector('#jEx').value]");
    if (step === 'edycja') {
      fs.mkdirSync(src); fs.mkdirSync(dst); await js("document.querySelector('#jNew').click(); document.querySelector('#jName').value = 'Zdjęcia'; document.querySelector('#jEx').value = '*.bak'");
      js("document.querySelector('#jAddSrc').click()"); await wait(() => puszczaj, 'wybór folderu'); await refuses('odmowa w czasie wyboru'); puszczaj(src); await sleep(200); js("document.querySelector('#jPickDest').click()"); await wait(() => puszczaj, 'cel'); puszczaj(dst); await sleep(200); await quit();
    } else {
      await wait(async () => (await val())[1] === 'Zdjęcia', 'zadanie w trakcie edycji wróciło'); assert.deepEqual(await val(), [false, 'Zdjęcia', true, '*.bak']); await wait(() => !fs.existsSync(path.join(data, 'wznow.json')), 'posprzątane');
      await js("document.querySelector('#jSave').click()"); await wait(() => js('paker.jobs().then((l) => l.length === 1)'), 'da się je zapisać'); app.exit(0);
    }
  }).catch((e) => { console.error(e); app.exit(1); });
}
