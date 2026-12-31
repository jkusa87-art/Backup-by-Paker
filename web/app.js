/* Backup by Paker — interfejs (komputer: Electron, Android: WebView, strona: przeglądarka) */
(function () {
  const B = window.PakerBackup;
  const desktop = !!(window.paker && window.paker.jobs), android = !!window.PakerAndroid;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-backup-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-backup-' + k, JSON.stringify(v)); } catch (e) { /* brak miejsca */ } },
  };

  /* ====================== język ====================== */
  const I = window.PakerI18n;
  const LANG = I.pick(store.get('lang', ''), navigator.languages && navigator.languages.length ? navigator.languages : navigator.language);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG;
  document.title = NAME;
  if (android && window.PakerAndroid.setLang) window.PakerAndroid.setLang(LANG);

  /* ====================== układ ====================== */
  $('#app').innerHTML = `
  <header>
    <img class="logo" src="icon.png" alt="">
    <div><h1>${esc(NAME)}</h1><small>${T(I.TAGLINE_KEY)}</small></div>
    <div class="sp"></div>
    <select id="lang" style="width:auto" aria-label="${T('Język')}">${Object.keys(I.NAMES).map((c) => `<option value="${c}"${c === LANG ? ' selected' : ''}>${I.NAMES[c]}</option>`).join('')}</select>
  </header>
  <nav class="tabsbar" role="tablist">
    <button class="mtab on" id="tabJobs" role="tab" aria-selected="true">${T('Zadania')}</button>
    <button class="mtab" id="tabZip" role="tab" aria-selected="false">${T('Archiwum ZIP')}</button>
    <button class="mtab" id="tabLog" role="tab" aria-selected="false">${T('Dziennik')}</button>
    <button class="mtab" id="howTo" type="button">${T('Jak to działa')}</button>
  </nav>

  <div class="page" id="pgJobs">
    <section class="card"><h2>${T('Zadania')} <span class="sp"></span><button class="btn sm pri" id="jNew">${T('Nowe zadanie')}</button></h2>
      <div class="pad" id="jList"></div></section>
    <section class="card" id="jFormCard" hidden><h2 id="jFormTitle"></h2><div class="pad">
      <div class="fld"><label for="jName">${T('Nazwa zadania')}</label><input type="text" id="jName" maxlength="80"></div>
      <div class="fld"><span class="lbl">${T('Foldery źródłowe')}</span><ul class="plist" id="jSrc"></ul><div class="row"><button class="btn sm" id="jAddSrc">${T('Dodaj folder…')}</button></div></div>
      <div class="fld"><span class="lbl">${T('Miejsce docelowe')}</span><div class="row"><span id="jDest" class="path"></span><button class="btn sm" id="jPickDest">${T('Wybierz…')}</button></div></div>
      <div class="fld"><label for="jMode">${T('Tryb kopii')}</label><select id="jMode"><option value="incremental">${T('Przyrostowa: kopiuje tylko zmiany, niczego nie usuwa')}</option><option value="mirror">${T('Lustrzana: usunięte pliki trafiają do archiwum w kopii')}</option></select></div>
      <label class="chk" style="margin-top:10px"><input type="checkbox" id="jVerify"> ${T('Sprawdzaj sumy kontrolne SHA-256')}</label>
      <div class="fld"><label for="jEx">${T('Wyklucz (po jednym wzorcu w wierszu)')}</label><textarea id="jEx" rows="3" placeholder="node_modules&#10;*.tmp&#10;Thumbs.db"></textarea></div>
      <div class="fld"><label for="jAuto">${T('Automatycznie co (godz., 0 = wyłączone; tylko gdy program jest otwarty)')}</label><input type="number" id="jAuto" min="0" max="8760" step="1" value="0" style="width:120px"></div>
      <div id="jErr" class="bad" hidden></div>
      <div class="row"><button class="btn pri" id="jSave">${T('Zapisz')}</button><button class="btn" id="jCancelEdit">${T('Anuluj')}</button></div>
    </div></section>
    <section class="card" id="jRunCard" hidden><h2>${T('Postęp')} <span class="sp"></span><button class="btn sm danger" id="jStop">${T('Stop')}</button></h2><div class="pad">
      <progress id="jBar" max="100" value="0" style="width:100%"></progress><div class="note" id="jTxt" style="padding:6px 0 0"></div></div></section>
    <div class="note" id="jHint" hidden></div>
  </div>

  <div class="page" id="pgZip" hidden>
    <section class="card"><h2>${T('Pliki do archiwum')} <span class="sp"></span><span id="zTotal" class="note" style="padding:0"></span></h2><div class="pad">
      <div class="drop" id="zDrop">${T('Przeciągnij tu pliki albo wybierz je przyciskiem.')}</div>
      <div class="row"><button class="btn" id="zAdd">${T('Dodaj pliki…')}</button>${android ? '' : `<button class="btn" id="zAddDir">${T('Dodaj folder…')}</button>`}<button class="btn danger" id="zClear">${T('Wyczyść listę')}</button>
        <input type="file" id="zFile" multiple hidden><input type="file" id="zDir" webkitdirectory multiple hidden></div>
      <ul class="flist" id="zList"></ul>
      <div class="two"><div class="fld"><label for="zName">${T('Nazwa pliku')}</label><input type="text" id="zName" maxlength="80"></div>
        <label class="chk fld" style="justify-content:flex-end"><span><input type="checkbox" id="zComp" checked> ${T('Kompresuj')}</span></label></div>
      <div id="zErr" class="bad" hidden></div>
      <div class="row"><button class="btn pri" id="zMake">${T('Utwórz ZIP')}</button><progress id="zBar" max="100" value="0" hidden></progress></div>
    </div></section>
    <section class="card"><h2>${T('Sprawdź lub rozpakuj ZIP')}</h2><div class="pad">
      <div class="row"><button class="btn" id="vPick">${T('Wybierz ZIP…')}</button><input type="file" id="vFile" accept=".zip,application/zip" hidden><button class="btn" id="vCheck" disabled>${T('Sprawdź integralność')}</button><span id="vInfo" class="note" style="padding:0"></span></div>
      <ul class="flist" id="vList"></ul>
    </div></section>
  </div>

  <div class="page" id="pgLog" hidden>
    <section class="card" style="grid-column:1/-1"><h2>${T('Dziennik')} <span class="sp"></span><button class="btn sm danger" id="lClear">${T('Wyczyść')}</button></h2><div class="pad"><ul class="log" id="lList"></ul></div></section>
  </div>
  <div class="foot">${T('Wszystko dzieje się lokalnie – nic nie jest wysyłane.')} <a href="https://jkusa87-art.github.io/" target="_blank" rel="noopener">${T('Program z rodziny Paker')}</a></div>`;

  let toastTimer = 0;
  function toast(msg) {
    let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
  }
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };

  /* ====================== zakładki ====================== */
  const TABS = { Jobs: 'pgJobs', Zip: 'pgZip', Log: 'pgLog' };
  function showTab(k) {
    for (const [n, pg] of Object.entries(TABS)) { $('#tab' + n).classList.toggle('on', n === k); $('#tab' + n).setAttribute('aria-selected', n === k); $('#' + pg).hidden = n !== k; }
    if (k === 'Log') renderLog();
  }
  for (const k of Object.keys(TABS)) $('#tab' + k).onclick = () => showTab(k);

  /* ====================== instrukcja „Jak to działa” (wspólna: pakersoft.com/pomoc) ====================== */
  $('#howTo').onclick = () => {
    const title = T('Jak to działa');
    if (!navigator.onLine) { toast(T('Do obejrzenia instrukcji potrzebny jest internet.')); return; }
    const g = !desktop || !$('#pgZip').hidden ? 3 : 0;
    const d = document.createElement('div'); d.className = 'guide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="gbox"><div class="ghead"><h2>${title}</h2><button class="btn sm" aria-label="${T('Zamknij')}">✕</button></div><iframe title="${title}" src="https://pakersoft.com/pomoc/?app=backup&amp;embed=1&amp;g=${g}&amp;lang=${LANG}&amp;theme=${document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'}"></iframe></div>`;
    const key = (e) => { if (e.key === 'Escape') close(); }, close = () => { d.remove(); document.removeEventListener('keydown', key); $('#howTo').focus(); };
    document.addEventListener('keydown', key); d.onclick = (e) => { if (e.target === d || e.target.closest('.ghead .btn')) close(); };
    document.body.appendChild(d); $('.ghead .btn', d).focus();
  };

  /* ====================== dziennik ====================== */
  let LOG = store.get('log', []);
  function log(level, text) {
    LOG.unshift({ t: Date.now(), l: level, x: String(text).slice(0, 600) }); LOG = LOG.slice(0, 200); store.set('log', LOG);
    if (!$('#pgLog').hidden) renderLog();
  }
  function renderLog() {
    $('#lList').innerHTML = LOG.length ? LOG.map((e) => `<li class="${e.l}"><span class="when">${esc(B.fmtDate(e.t, LANG))}</span> ${esc(e.x)}</li>`).join('') : `<li class="empty">${T('Dziennik jest pusty.')}</li>`;
  }
  $('#lClear').onclick = () => { LOG = []; store.set('log', LOG); renderLog(); };

  /* ====================== zadania (komputer) ====================== */
  let jobs = [], edit = null, busy = false;
  const errText = (c) => ({ name: T('Podaj nazwę zadania.'), sources: T('Dodaj co najmniej jeden folder źródłowy.'), dest: T('Wybierz miejsce docelowe.'), overlap: T('Miejsce docelowe nie może leżeć w kopiowanym folderze (ani odwrotnie).'), missing: T('Folder nie istnieje lub jest niedostępny.'), busy: T('Inne zadanie jest w toku.') }[c] || T('Błąd') + ': ' + c);
  const sumText = (s) => T('Nowe: {c}, zmienione: {u}, pominięte: {s}, przeniesione do archiwum: {r}, rozmiar: {b}, błędy: {e}', { c: s.copied, u: s.updated || 0, s: s.skipped, r: s.removed || 0, b: B.fmtBytes(s.bytes), e: (s.errors && s.errors.length !== undefined ? s.errors.length : s.errors) || 0 });

  function renderJobs() {
    if (!jobs.length) { $('#jList').innerHTML = `<div class="empty">${T('Brak zadań. Dodaj pierwsze, żeby zabezpieczyć swoje pliki.')}</div>`; return; }
    $('#jList').innerHTML = jobs.map((j) => `<div class="job" data-id="${esc(j.id)}">
      <div class="jh"><b>${esc(j.name)}</b> <span class="tag s3">${j.mode === 'mirror' ? T('Lustrzana') : T('Przyrostowa')}</span>${j.autoEvery ? ` <span class="tag s1">${T('co {n} godz.', { n: j.autoEvery })}</span>` : ''}</div>
      <div class="jp">${j.sources.map((s) => esc(s)).join('<br>')} <span class="arrow">→</span> ${esc(j.dest)}</div>
      <div class="note" style="padding:4px 0">${j.last ? T('Ostatnia kopia: {d}', { d: B.fmtDate(j.last.when, LANG) }) + (j.last.errors ? ' · ' + T('błędy: {e}', { e: j.last.errors }) : '') : T('Jeszcze nie wykonano')}</div>
      <div class="row"><button class="btn sm pri" data-a="run">${T('Uruchom')}</button><button class="btn sm" data-a="dry">${T('Podgląd')}</button><button class="btn sm" data-a="restore">${T('Przywróć…')}</button><button class="btn sm" data-a="verify">${T('Sprawdź kopię')}</button><button class="btn sm" data-a="edit">${T('Edytuj')}</button><button class="btn sm danger" data-a="del">${T('Usuń')}</button></div></div>`).join('');
  }
  async function loadJobs() { jobs = await window.paker.jobs(); renderJobs(); }

  function openForm(j) {
    edit = j ? JSON.parse(JSON.stringify(j)) : { name: '', sources: [], dest: '', mode: 'incremental', verify: false, excludes: 'node_modules\n*.tmp\nThumbs.db', autoEvery: 0 };
    $('#jFormTitle').textContent = j ? T('Edytuj') + ': ' + j.name : T('Nowe zadanie');
    $('#jName').value = edit.name; $('#jMode').value = edit.mode; $('#jVerify').checked = !!edit.verify; $('#jEx').value = edit.excludes; $('#jAuto').value = edit.autoEvery;
    $('#jErr').hidden = true; renderForm(); $('#jFormCard').hidden = false; $('#jName').focus();
  }
  function renderForm() {
    $('#jSrc').innerHTML = edit.sources.map((s, i) => `<li><span class="path">${esc(s)}</span><button class="btn sm danger" data-rm="${i}" aria-label="${T('Usuń')}">✕</button></li>`).join('') || `<li class="note">—</li>`;
    $('#jDest').textContent = edit.dest || '—';
  }
  $('#jNew').onclick = () => openForm(null);
  $('#jCancelEdit').onclick = () => { $('#jFormCard').hidden = true; edit = null; };
  $('#jAddSrc').onclick = async () => { const r = await window.paker.pickFolder(); if (r && !edit.sources.includes(r.path)) { edit.sources.push(r.path); renderForm(); } };
  $('#jPickDest').onclick = async () => { const r = await window.paker.pickFolder(); if (r) { edit.dest = r.path; renderForm(); } };
  $('#jSrc').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { edit.sources.splice(+b.dataset.rm, 1); renderForm(); } };
  $('#jSave').onclick = async () => {
    edit.name = $('#jName').value.trim(); edit.mode = $('#jMode').value; edit.verify = $('#jVerify').checked; edit.excludes = $('#jEx').value; edit.autoEvery = Math.max(0, Math.min(8760, parseInt($('#jAuto').value, 10) || 0));
    let err = !edit.name ? 'name' : !edit.sources.length ? 'sources' : !edit.dest ? 'dest' : '';
    if (!err) { const r = await window.paker.jobSave(edit); err = r.error || ''; }
    if (err) { $('#jErr').textContent = errText(err); $('#jErr').hidden = false; return; }
    $('#jFormCard').hidden = true; edit = null; await loadJobs(); toast(T('Zapisano'));
  };

  /* aktualizacja otwartego programu (desktop/praca.js): wraca zakładka i zadanie w trakcie edycji */
  const formNow = () => Object.assign({}, edit, { name: $('#jName').value, mode: $('#jMode').value, verify: $('#jVerify').checked, excludes: $('#jEx').value, autoEvery: $('#jAuto').value });
  if (desktop) {
    window.pakerZapiszPrace = () => (busy || picks.length ? false : { tab: Object.keys(TABS).find((k) => !$('#' + TABS[k]).hidden), edit: edit ? formNow() : null });
    window.pakerWroc = async (k) => {
      if (TABS[k.tab]) showTab(k.tab); if (!k.edit) return;
      if (window.paker.jobDraft) await window.paker.jobDraft(k.edit.sources.concat([k.edit.dest])); await loadJobs(); const j = jobs.find((x) => x.id === k.edit.id); openForm(j || null); edit = k.edit;
      $('#jName').value = edit.name; $('#jMode').value = edit.mode; $('#jVerify').checked = !!edit.verify; $('#jEx').value = edit.excludes; $('#jAuto').value = edit.autoEvery; renderForm();
    };
  }
  function setBusy(on) { busy = on; $('#jRunCard').hidden = !on; for (const b of document.querySelectorAll('#jList [data-a]')) b.disabled = on; if (on) { $('#jBar').value = 0; $('#jTxt').textContent = ''; } }
  if (desktop) window.paker.onProgress((p) => {
    if (!p) return;
    if (p.phase === 'copy' || p.phase === 'restore') { $('#jBar').value = p.total ? Math.round(p.done * 100 / p.total) : 0; $('#jTxt').textContent = `${p.done}/${p.total} · ${p.current || ''}`; }
    else if (p.phase === 'scan') { $('#jBar').removeAttribute('value'); $('#jTxt').textContent = T('Przeglądanie plików…') + ' ' + (p.name || ''); }
    else if (p.phase === 'verify') $('#jTxt').textContent = T('Sprawdzanie… {n}', { n: p.done });
  });
  async function act(id, a) {
    const j = jobs.find((x) => x.id === id); if (!j || busy) return;
    if (a === 'edit') { openForm(j); return; }
    if (a === 'del') { if (confirm(T('Usunąć zadanie „{n}”? Pliki kopii zostaną na dysku.', { n: j.name }))) { await window.paker.jobDelete(id); await loadJobs(); } return; }
    setBusy(true);
    try {
      let r;
      if (a === 'run' || a === 'dry') {
        r = await window.paker.jobRun(id, { dry: a === 'dry' });
        if (r.error) { log('err', j.name + ': ' + errText(r.error)); toast(errText(r.error)); }
        else {
          const head = (a === 'dry' ? T('Podgląd') : r.cancelled ? T('Przerwano') : T('Gotowe')) + ' – ' + j.name + ': ';
          log(r.errors.length ? 'warn' : 'ok', head + sumText(r)); if (r.errors.length) log('warn', r.errors.slice(0, 8).join('; '));
          toast(head + T('nowe: {c}, zmienione: {u}', { c: r.copied, u: r.updated }));
          if (a === 'run') await loadJobs();
        }
      } else if (a === 'verify') {
        r = await window.paker.jobVerify(id);
        if (r.error) { const m = r.error === 'nomanifest' ? T('Brak listy plików kopii – najpierw wykonaj kopię.') : errText(r.error); log('err', j.name + ': ' + m); toast(m); }
        else { const bad = r.missing.length + r.changed.length; const m = T('Sprawdzono: {n} plików (SHA-256: {h}), brakuje: {m}, zmienione: {c}', { n: r.checked, h: r.hashed, m: r.missing.length, c: r.changed.length }); log(bad ? 'warn' : 'ok', j.name + ': ' + m); if (bad) log('warn', r.missing.concat(r.changed).slice(0, 8).join('; ')); toast(m); }
      } else if (a === 'restore') {
        r = await window.paker.jobRestore(id);
        if (r.cancelled && !r.copied) { /* anulowano wybór */ }
        else if (r.error) { log('err', j.name + ': ' + errText(r.error)); }
        else { const m = T('Przywrócono: {c}, pominięte: {s}, błędy: {e}', { c: r.copied, s: r.skipped, e: r.errors.length }); log(r.errors.length ? 'warn' : 'ok', j.name + ': ' + m + ' → ' + r.target); toast(m); }
      }
    } catch (e) { log('err', j.name + ': ' + ((e && e.message) || e)); toast(T('Błąd')); }
    setBusy(false);
  }
  $('#jList').onclick = (e) => { const b = e.target.closest('[data-a]'), card = e.target.closest('.job'); if (b && card) act(card.dataset.id, b.dataset.a); };
  $('#jStop').onclick = () => window.paker.jobCancel();

  if (desktop) {
    loadJobs();
    // zadania z automatycznym uruchamianiem (tylko gdy program jest otwarty)
    setInterval(() => {
      if (busy || edit) return;
      const due = jobs.find((j) => j.autoEvery > 0 && (!j.last || Date.now() - j.last.when >= j.autoEvery * 3600e3));
      if (due) act(due.id, 'run');
    }, 60e3);
  } else {
    $('#jNew').hidden = true;
    $('#jList').innerHTML = `<div class="empty">${T('Kopie folderów są dostępne w wersji na komputer (Windows, Linux).')}</div>`;
    $('#tabJobs').hidden = true;
    showTab('Zip');
  }

  /* ====================== archiwum ZIP ====================== */
  const LIMIT = android ? 34 * 1024 * 1024 : desktop ? 60 * 1024 * 1024 : 1024 * 1024 * 1024;
  let picks = []; // { name, file }
  const total = () => picks.reduce((n, p) => n + p.file.size, 0);
  function renderPicks() {
    $('#zList').innerHTML = picks.slice(0, 500).map((p, i) => `<li><span class="path">${esc(p.name)}</span><span class="k">${B.fmtBytes(p.file.size)}</span><button class="btn sm danger" data-rm="${i}" aria-label="${T('Usuń')}">✕</button></li>`).join('') + (picks.length > 500 ? `<li class="note">… ${picks.length - 500}</li>` : '');
    $('#zTotal').textContent = picks.length ? T('{n} plików, {s}', { n: picks.length, s: B.fmtBytes(total()) }) : '';
  }
  function addFiles(list) {
    const names = new Set(picks.map((p) => p.name.toLowerCase()));
    for (const f of list) {
      let name = B.cleanName(f.webkitRelativePath || f.name); if (!name) continue;
      let n = name, k = 2; while (names.has(n.toLowerCase())) { const d = name.lastIndexOf('.'); n = d > 0 && !name.slice(0, d).endsWith('/') ? name.slice(0, d) + ' (' + k + ')' + name.slice(d) : name + ' (' + k + ')'; k++; }
      names.add(n.toLowerCase()); picks.push({ name: n, file: f });
    }
    renderPicks();
  }
  $('#zAdd').onclick = () => $('#zFile').click();
  if ($('#zAddDir')) $('#zAddDir').onclick = () => $('#zDir').click();
  $('#zFile').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#zDir').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#zClear').onclick = () => { picks = []; renderPicks(); };
  $('#zList').onclick = (e) => { const b = e.target.closest('[data-rm]'); if (b) { picks.splice(+b.dataset.rm, 1); renderPicks(); } };
  const drop = $('#zDrop');
  window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  window.addEventListener('dragleave', () => drop.classList.remove('over'));
  window.addEventListener('drop', (e) => { drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); if ($('#pgZip').hidden) showTab('Zip'); addFiles([...e.dataTransfer.files]); } });
  $('#zName').value = T('kopia') + '-' + B.stamp() + '.zip';

  async function saveBytes(bytes, name, mime) {
    if (desktop) { const r = await window.paker.saveAs(name, b64(bytes)); return !!r; }
    if (android) return window.PakerAndroid.saveFile(b64(bytes), name.replace(/[^\p{L}\p{N}_ ().-]/gu, '_'), mime);
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  }
  const zErr = (m) => { $('#zErr').textContent = m || ''; $('#zErr').hidden = !m; };
  $('#zMake').onclick = async () => {
    zErr('');
    if (!picks.length) { zErr(T('Dodaj pliki do archiwum.')); return; }
    if (total() > LIMIT) { zErr(T('Za dużo danych na raz (limit: {s}).', { s: B.fmtBytes(LIMIT) })); return; }
    let name = B.safeName($('#zName').value, T('kopia')); if (!/\.zip$/i.test(name)) name += '.zip';
    $('#zMake').disabled = true; $('#zBar').hidden = false; $('#zBar').value = 0;
    try {
      const entries = [];
      for (let i = 0; i < picks.length; i++) { const f = picks[i].file; entries.push({ name: picks[i].name, data: new Uint8Array(await f.arrayBuffer()), mtime: f.lastModified }); $('#zBar').value = Math.round((i + 1) * 40 / picks.length); }
      const zip = await B.makeZip(entries, { compress: $('#zComp').checked, onProgress: (d, n) => { $('#zBar').value = 40 + Math.round(d * 60 / n); } });
      if (await saveBytes(zip, name, 'application/zip')) { log('ok', T('Utworzono archiwum {n}: {c} plików, {s}', { n: name, c: entries.length, s: B.fmtBytes(zip.length) })); toast(T('Zapisano')); $('#zName').value = T('kopia') + '-' + B.stamp() + '.zip'; }
    } catch (e) { zErr(e && e.message === 'too-big' ? T('Archiwum jest za duże (limit ZIP: ok. 4 GB).') : T('Nie udało się utworzyć archiwum.')); log('err', T('Nie udało się utworzyć archiwum.') + ' ' + ((e && e.message) || '')); }
    $('#zMake').disabled = false; $('#zBar').hidden = true;
  };

  /* sprawdzanie / rozpakowywanie */
  let vBytes = null, vEntries = [];
  $('#vPick').onclick = () => $('#vFile').click();
  $('#vFile').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    $('#vInfo').textContent = ''; $('#vList').innerHTML = ''; $('#vCheck').disabled = true;
    try {
      vBytes = new Uint8Array(await f.arrayBuffer()); vEntries = B.readZipIndex(vBytes);
      $('#vInfo').textContent = f.name + ' · ' + T('{n} plików, {s}', { n: vEntries.filter((x) => !x.dir).length, s: B.fmtBytes(f.size) });
      $('#vList').innerHTML = vEntries.filter((x) => !x.dir).slice(0, 1000).map((x, i) => `<li><span class="path">${esc(x.name)}</span><span class="k">${B.fmtBytes(x.size)}</span><button class="btn sm" data-ex="${vEntries.indexOf(x)}">${T('Zapisz')}</button></li>`).join('');
      $('#vCheck').disabled = false;
    } catch (err) { $('#vInfo').textContent = T('To nie jest poprawny plik ZIP.'); vBytes = null; }
  };
  $('#vCheck').onclick = async () => {
    if (!vBytes) return; $('#vCheck').disabled = true; $('#vInfo').textContent = T('Sprawdzanie…');
    try {
      const r = await B.verifyZip(vBytes, (d, n) => { $('#vInfo').textContent = T('Sprawdzanie… {n}', { n: d + '/' + n }); });
      $('#vInfo').textContent = r.ok ? T('Archiwum jest poprawne ({n} plików).', { n: r.count }) : T('Uszkodzone pliki: {n}', { n: r.bad.length }) + ' – ' + r.bad.slice(0, 5).join(', ');
      log(r.ok ? 'ok' : 'err', $('#vInfo').textContent);
    } catch (e) { $('#vInfo').textContent = T('Błąd'); }
    $('#vCheck').disabled = false;
  };
  $('#vList').onclick = async (e) => {
    const b = e.target.closest('[data-ex]'); if (!b) return;
    const ent = vEntries[+b.dataset.ex];
    try {
      const d = await B.readEntry(vBytes, ent);
      if (B.crc32(d) !== ent.crc) { toast(T('Plik jest uszkodzony.')); return; }
      const fn = B.safeName(ent.name.split('/').pop(), 'plik');
      if (await saveBytes(d, fn, 'application/octet-stream')) toast(T('Zapisano'));
    } catch (err) { toast(err && err.message === 'encrypted' ? T('Archiwa z hasłem nie są obsługiwane.') : T('Nie udało się odczytać pliku')); }
  };

  $('#lang').onchange = (e) => { store.set('lang', e.target.value); location.reload(); };
  renderPicks(); renderLog();
})();
