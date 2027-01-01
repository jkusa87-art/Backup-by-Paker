const { app, BrowserWindow, ipcMain, Menu, shell, dialog, session } = require('electron');
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const idle = require('./zajete.js'); // przed pierwszym ipcMain.handle
const path = require('path');
const saveDir = require('./paker-folder')('Backup', 'Backup'); // Pulpit/Paker/<nazwa>, do zmiany w ustawieniach
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const B = require('./app/core.js');
const os = require('os');
const APP_URL = pathToFileURL(path.join(__dirname, 'app', 'index.html')).href;
let win = null;
const trusted = e => win && !win.isDestroyed() && e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame && e.senderFrame.url === APP_URL;
const trustedWC = wc => win && !win.isDestroyed() && wc === win.webContents && wc.getURL() === APP_URL;

/* Pliki wybrane przez użytkownika w oknach dialogowych dostają krótkotrwały żeton; zapis „w to samo miejsce”
   jest możliwy wyłącznie dla żetonów, które wydał program (strona nigdy nie podaje ścieżki). */
const tokens = new Map();
function grant(p) { const t = crypto.randomBytes(12).toString('hex'); tokens.set(t, p); if (tokens.size > 200) tokens.delete(tokens.keys().next().value); return t; }
const BAD_EXT = /\.(exe|bat|cmd|com|msi|scr|ps1|vbs|lnk|dll|reg|jar|pif|hta|cpl)$/i;
const okName = n => typeof n === 'string' && n.length > 0 && n.length <= 100 && !/[\\/:*?"<>|\u0000-\u001f]/.test(n) && !/^[. ]|[. ]$/.test(n) && /\.[A-Za-z0-9]{1,8}$/.test(n) && !BAD_EXT.test(n);
function decodeB64(data, max) {
  if (typeof data !== 'string' || data.length > max * 1.4 + 8) return null;
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(data)) return null;
  const bytes = Buffer.from(data, 'base64');
  return bytes.length <= max ? bytes : null;
}
const MAX_SAVE = 64 * 1024 * 1024;

/* tytuł okna w języku systemu (14 języków, inaczej angielski) – strona i tak ustawia go po wybraniu języka */
function appTitle() {
  try { const I = require(path.join(__dirname, 'app', 'i18n.js')); return I.APP_NAMES[I.pick('', [app.getLocale()])]; }
  catch { return 'Backup by Paker'; }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 700, minHeight: 520, backgroundColor: '#0b101b',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { try { const u = new URL(url); if (['http:', 'https:'].includes(u.protocol) && u.hostname && !u.username && !u.password) shell.openExternal(u.href).catch(() => {}); } catch (e) { /* zły adres */ } return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (url !== APP_URL) e.preventDefault(); });
}

Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

  /* open({ filters:[{name,extensions}], multi, maxMB }) -> [{ name, token, data }] */
  ipcMain.handle('open', async (e, o) => {
    if (!trusted(e)) return [];
    o = o && typeof o === 'object' ? o : {};
    const filters = (Array.isArray(o.filters) ? o.filters : []).slice(0, 8).map(f => ({ name: String(f && f.name || '').slice(0, 60), extensions: (Array.isArray(f && f.extensions) ? f.extensions : []).filter(x => typeof x === 'string' && /^[A-Za-z0-9*]{1,10}$/.test(x)).slice(0, 40) })).filter(f => f.extensions.length);
    const max = Math.min(Math.max(+o.maxMB || 20, 1), 400) * 1024 * 1024;
    const r = await dialog.showOpenDialog(win, { properties: ['openFile'].concat(o.multi ? ['multiSelections'] : []), filters });
    if (r.canceled) return [];
    const out = [];
    for (const p of r.filePaths.slice(0, 50)) {
      try {
        const st = await fs.promises.stat(p);
        if (!st.isFile() || st.size > max) { out.push({ name: path.basename(p), tooBig: true }); continue; }
        out.push({ name: path.basename(p), token: grant(p), data: (await fs.promises.readFile(p)).toString('base64') });
      } catch (err) { out.push({ name: path.basename(p), error: true }); }
    }
    return out;
  });

  ipcMain.handle('saveAs', async (e, name, data) => {
    if (!trusted(e) || !okName(name)) return null;
    const bytes = decodeB64(data, MAX_SAVE); if (!bytes) return null;
    const ext = path.extname(name).slice(1);
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(saveDir(), name), filters: [{ name: ext.toUpperCase(), extensions: [ext] }, { name: '*', extensions: ['*'] }] });
    if (r.canceled || !r.filePath || BAD_EXT.test(r.filePath)) return null;
    await fs.promises.writeFile(r.filePath, bytes);
    return { token: grant(r.filePath), name: path.basename(r.filePath) };
  });

  ipcMain.handle('write', async (e, token, data) => {
    if (!trusted(e) || typeof token !== 'string' || !tokens.has(token)) return null;
    const bytes = decodeB64(data, MAX_SAVE); if (!bytes) return null;
    const p = tokens.get(token);
    await fs.promises.writeFile(p, bytes);
    return { name: path.basename(p) };
  });

  /* ===================== kopie folderów ===================== */
  const jobsFile = () => path.join(app.getPath('userData'), 'jobs.json');
  let jobs = [];
  try { const j = JSON.parse(fs.readFileSync(jobsFile(), 'utf8')); if (Array.isArray(j)) jobs = j; } catch (e) { jobs = []; }
  const saveJobs = () => { const t = jobsFile() + '.tmp'; fs.writeFileSync(t, JSON.stringify(jobs, null, 1)); fs.renameSync(t, jobsFile()); };
  const granted = new Set();               // foldery wskazane w oknie wyboru podczas tej sesji
  const known = () => new Set([...granted, ...jobs.flatMap(j => j.sources.concat([j.dest]))]);
  const MODES = ['incremental', 'mirror'];
  const send = (p) => { if (win && !win.isDestroyed()) win.webContents.send('backup-progress', p); };
  let running = null;
  const TMP = '.paker-tmp', DELETED = '.paker-deleted', MANIFEST = 'paker-backup.json';

  async function isDir(p) { try { return (await fs.promises.stat(p)).isDirectory(); } catch (e) { return false; } }
  async function listFiles(root, res, skipSpecial) {
    const out = [], stack = [''];
    while (stack.length) {
      const rel = stack.pop(), dir = path.join(root, rel);
      let ents; try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch (e) { continue; }
      for (const d of ents) {
        const r = rel ? rel + '/' + d.name : d.name;
        if (skipSpecial && (d.name === DELETED || d.name === MANIFEST || d.name.endsWith(TMP))) continue;
        if (d.isSymbolicLink()) continue;
        if (res && B.isExcluded(r, res)) continue;
        if (d.isDirectory()) stack.push(r);
        else if (d.isFile()) {
          try { const st = await fs.promises.stat(path.join(root, r)); out.push({ rel: r, size: st.size, mtimeMs: Math.floor(st.mtimeMs) }); } catch (e) { /* plik zniknął */ }
          if (out.length > 2000000) throw new Error('too-many-files');
        }
      }
    }
    return out;
  }
  function sha256(p) {
    return new Promise((resolve, reject) => {
      const h = crypto.createHash('sha256'), s = fs.createReadStream(p);
      s.on('data', c => h.update(c)); s.on('error', reject); s.on('end', () => resolve(h.digest('hex')));
    });
  }
  async function copyOne(from, to, mtimeMs, verify) {
    await fs.promises.mkdir(path.dirname(to), { recursive: true });
    const tmp = to + TMP;
    try {
      await fs.promises.copyFile(from, tmp);
      let hash = null;
      if (verify) { hash = await sha256(from); if (hash !== await sha256(tmp)) throw new Error('verify'); }
      await fs.promises.utimes(tmp, new Date(), new Date(mtimeMs));
      await fs.promises.rename(tmp, to);
      return hash;
    } catch (e) { try { await fs.promises.unlink(tmp); } catch (x) { /* brak pliku tymczasowego */ } throw e; }
  }
  const jobDir = (j) => path.join(j.dest, B.safeName(j.name, 'kopia'));
  function targets(j) {
    const used = new Set();
    return j.sources.map((s) => { let n = B.safeName(path.basename(s) || 'dysk', 'folder'), k = n, i = 2; while (used.has(k.toLowerCase())) k = n + '-' + i++; used.add(k.toLowerCase()); return { src: s, name: k, dir: path.join(jobDir(j), k) }; });
  }
  function checkJob(j) {
    if (!j || typeof j !== 'object') return 'bad-job';
    if (typeof j.name !== 'string' || !j.name.trim() || j.name.length > 80) return 'name';
    if (!Array.isArray(j.sources) || !j.sources.length || j.sources.length > 20 || j.sources.some(s => typeof s !== 'string')) return 'sources';
    if (typeof j.dest !== 'string') return 'dest';
    const k = known();
    for (const p of j.sources.concat([j.dest])) if (!k.has(p) || !path.isAbsolute(p)) return 'path';
    if (!MODES.includes(j.mode)) return 'mode';
    if (typeof j.excludes !== 'string' || j.excludes.length > 4000) return 'excludes';
    if (!Number.isInteger(j.autoEvery) || j.autoEvery < 0 || j.autoEvery > 8760) return 'auto';
    for (const s of j.sources) if (B.isInside(j.dest, s) || B.isInside(s, j.dest)) return 'overlap';
    return '';
  }

  ipcMain.handle('pickFolder', async (e) => {
    if (!trusted(e)) return null;
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    granted.add(r.filePaths[0]);
    return { path: r.filePaths[0], name: path.basename(r.filePaths[0]) || r.filePaths[0] };
  });
  /* zadanie w trakcie edycji wraca po aktualizacji programu razem z folderami, które użytkownik wskazał przed nią */
  ipcMain.handle('jobDraft', async (e, l) => { if (!trusted(e) || !Array.isArray(l)) return false; let k = null; try { k = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'wznow.json'), 'utf8')).work.edit; } catch (x) { return false; } for (const p of k ? k.sources.concat([k.dest]) : []) if (p && l.includes(p) && await isDir(p)) granted.add(p); return true; });
  ipcMain.handle('jobsList', (e) => trusted(e) ? jobs : []);
  ipcMain.handle('jobSave', async (e, j) => {
    if (!trusted(e)) return { error: 'untrusted' };
    const err = checkJob(j); if (err) return { error: err };
    for (const p of j.sources.concat([j.dest])) if (!(await isDir(p))) return { error: 'missing' };
    const clean = { id: j.id && jobs.find(x => x.id === j.id) ? j.id : crypto.randomBytes(6).toString('hex'), name: j.name.trim(), sources: j.sources.slice(), dest: j.dest, mode: j.mode, verify: !!j.verify, excludes: j.excludes, autoEvery: j.autoEvery };
    const i = jobs.findIndex(x => x.id === clean.id);
    if (i >= 0) { clean.last = jobs[i].last; jobs[i] = clean; } else jobs.push(clean);
    saveJobs();
    return { job: clean };
  });
  ipcMain.handle('jobDelete', (e, id) => { if (!trusted(e)) return false; jobs = jobs.filter(j => j.id !== id); saveJobs(); return true; });
  ipcMain.handle('jobCancel', (e) => { if (trusted(e) && running) running.cancel = true; return !!running; });

  async function runJob(j, o) {
    const dry = !!(o && o.dry), res = B.compileExcludes(j.excludes), t0 = Date.now();
    const sum = { copied: 0, updated: 0, skipped: 0, removed: 0, errors: [], bytes: 0, dry };
    const st = (running = { cancel: false });
    const manifest = { format: 1, jobId: j.id, date: new Date().toISOString(), sources: [] };
    try {
      for (const tg of targets(j)) {
        if (!(await isDir(tg.src))) { sum.errors.push(tg.src + ': ' + 'missing'); continue; }
        send({ phase: 'scan', name: tg.name });
        const src = await listFiles(tg.src, res, false), dst = (await isDir(tg.dir)) ? await listFiles(tg.dir, null, true) : [];
        const pl = B.plan(src, dst);
        const todo = pl.copy.concat(pl.update), bySrc = new Map(src.map(f => [f.rel, f]));
        sum.skipped += pl.skip;
        const total = todo.length, bytesTotal = pl.bytes; let done = 0, bytesDone = 0;
        const hashes = {};
        if (dry) { sum.copied += pl.copy.length; sum.updated += pl.update.length; sum.bytes += pl.bytes; sum.removed += j.mode === 'mirror' ? pl.extra.length : 0; continue; }
        for (const rel of todo) {
          if (st.cancel) throw new Error('cancelled');
          const f = bySrc.get(rel);
          try {
            const h = await copyOne(path.join(tg.src, rel), path.join(tg.dir, rel), f.mtimeMs, j.verify);
            if (h) hashes[rel] = h;
            if (pl.copy.includes(rel)) sum.copied++; else sum.updated++;
            sum.bytes += f.size;
          } catch (err) { sum.errors.push(rel + ': ' + (err && err.message === 'verify' ? 'verify' : (err && err.code) || 'error')); }
          done++; bytesDone += f.size;
          send({ phase: 'copy', name: tg.name, done, total, bytesDone, bytesTotal, current: rel });
        }
        if (j.mode === 'mirror' && pl.extra.length) {
          const stamp = B.stamp();
          for (const rel of pl.extra) {
            if (st.cancel) throw new Error('cancelled');
            try {
              const to = path.join(tg.dir, DELETED, stamp, rel);
              await fs.promises.mkdir(path.dirname(to), { recursive: true });
              await fs.promises.rename(path.join(tg.dir, rel), to); sum.removed++;
            } catch (err) { sum.errors.push(rel + ': ' + ((err && err.code) || 'error')); }
          }
        }
        const after = await listFiles(tg.dir, null, true), files = {};
        for (const f of after) files[f.rel] = { size: f.size, mtimeMs: f.mtimeMs, sha256: hashes[f.rel] || (old(j, tg.name, f.rel, f)) };
        manifest.sources.push({ name: tg.name, files });
      }
      if (!dry && manifest.sources.length) { await fs.promises.mkdir(jobDir(j), { recursive: true }); await fs.promises.writeFile(path.join(jobDir(j), MANIFEST), JSON.stringify(manifest)); }
      sum.cancelled = false;
    } catch (err) {
      if (err && err.message === 'cancelled') sum.cancelled = true; else sum.errors.push((err && err.message) || 'error');
    } finally { running = null; }
    sum.ms = Date.now() - t0; sum.when = Date.now();
    if (!dry) { j.last = { when: sum.when, copied: sum.copied, updated: sum.updated, removed: sum.removed, skipped: sum.skipped, errors: sum.errors.length, bytes: sum.bytes, cancelled: sum.cancelled, ms: sum.ms }; saveJobs(); }
    sum.errors = sum.errors.slice(0, 50);
    return sum;
  }
  /* sumę kontrolną nieskopiowanych w tym przebiegu plików bierzemy z poprzedniego manifestu (o ile rozmiar i czas się zgadzają) */
  let oldManifest = null;
  function old(j, name, rel, f) {
    try {
      if (!oldManifest || oldManifest.id !== j.id) oldManifest = { id: j.id, m: JSON.parse(fs.readFileSync(path.join(jobDir(j), MANIFEST), 'utf8')) };
      const s = oldManifest.m.sources.find(x => x.name === name), o = s && s.files[rel];
      return o && o.size === f.size && o.mtimeMs === f.mtimeMs ? o.sha256 : undefined;
    } catch (err) { return undefined; }
  }
  ipcMain.handle('jobRun', async (e, id, o) => {
    if (!trusted(e) || running) return { error: running ? 'busy' : 'untrusted' };
    const j = jobs.find(x => x.id === id); if (!j) return { error: 'nojob' };
    oldManifest = null;
    for (const p of j.sources.concat([j.dest])) if (!(await isDir(p))) return { error: 'missing' };
    return runJob(j, o);
  });

  ipcMain.handle('jobVerify', async (e, id) => {
    if (!trusted(e) || running) return { error: 'busy' };
    const j = jobs.find(x => x.id === id); if (!j) return { error: 'nojob' };
    let m; try { m = JSON.parse(await fs.promises.readFile(path.join(jobDir(j), MANIFEST), 'utf8')); } catch (err) { return { error: 'nomanifest' }; }
    running = { cancel: false };
    const r = { checked: 0, hashed: 0, missing: [], changed: [] };
    try {
      for (const s of m.sources) {
        const dir = path.join(jobDir(j), B.safeName(s.name, 'folder'));
        for (const [rel, info] of Object.entries(s.files)) {
          if (running.cancel) break;
          const p = path.join(dir, rel);
          try {
            const st = await fs.promises.stat(p);
            if (st.size !== info.size) r.changed.push(rel);
            else if (info.sha256) { r.hashed++; if (await sha256(p) !== info.sha256) r.changed.push(rel); }
            r.checked++;
          } catch (err) { r.missing.push(rel); }
          if (r.checked % 20 === 0) send({ phase: 'verify', done: r.checked });
        }
      }
    } finally { running = null; }
    r.missing = r.missing.slice(0, 50); r.changed = r.changed.slice(0, 50);
    return r;
  });

  ipcMain.handle('jobRestore', async (e, id) => {
    if (!trusted(e) || running) return { error: 'busy' };
    const j = jobs.find(x => x.id === id); if (!j) return { error: 'nojob' };
    const pick = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
    if (pick.canceled || !pick.filePaths[0]) return { cancelled: true };
    const target = pick.filePaths[0], sum = { copied: 0, skipped: 0, errors: [], target };
    running = { cancel: false };
    try {
      for (const tg of targets(j)) {
        if (!(await isDir(tg.dir))) continue;
        const src = await listFiles(tg.dir, null, true), outDir = path.join(target, tg.name);
        const dst = (await isDir(outDir)) ? await listFiles(outDir, null, false) : [];
        const pl = B.plan(src, dst, { onlyNewer: true }), todo = pl.copy.concat(pl.update), by = new Map(src.map(f => [f.rel, f]));
        sum.skipped += pl.skip; let done = 0;
        for (const rel of todo) {
          if (running.cancel) throw new Error('cancelled');
          try { await copyOne(path.join(tg.dir, rel), path.join(outDir, rel), by.get(rel).mtimeMs, false); sum.copied++; } catch (err) { sum.errors.push(rel + ': ' + ((err && err.code) || 'error')); }
          send({ phase: 'restore', done: ++done, total: todo.length, current: rel });
        }
      }
    } catch (err) { if (err && err.message === 'cancelled') sum.cancelled = true; else sum.errors.push((err && err.message) || 'error'); }
    finally { running = null; }
    sum.errors = sum.errors.slice(0, 50);
    return sum;
  });

  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => { cb(false) });
    session.defaultSession.setPermissionCheckHandler((wc, permission, origin, details) => { return false; });
    createWindow();
    const work = require('./praca.js')({ app, window: () => win, idle, may: () => !running }); work.restore(); // aktualizacja otwartego programu
    require('./wznowienie.js')(app, work.save);
  });
  app.on('window-all-closed', () => app.quit());
}
