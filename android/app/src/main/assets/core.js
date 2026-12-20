/* Backup by Paker — logika wspólna: ZIP (zapis, odczyt, kontrola CRC), plan kopii przyrostowej, wzorce wykluczeń.
   Działa w przeglądarce, w Electronie, w WebView na Androidzie i w Node (testy). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PakerBackup = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  /* ---------- CRC-32 ---------- */
  const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes, crc) {
    let c = (crc === undefined ? 0 : crc) ^ 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ---------- ZIP: zapis ---------- */
  const enc = new TextEncoder(), dec = new TextDecoder('utf-8');
  function dosTime(ms) {
    const d = new Date(ms || Date.now());
    const y = Math.max(1980, d.getFullYear());
    return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  async function deflateRaw(bytes) {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(cs.readable).arrayBuffer());
  }
  async function inflateRaw(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter(); w.write(bytes); w.close();
    return new Uint8Array(await new Response(ds.readable).arrayBuffer());
  }
  const MAX_ZIP = 0xFFFFFFFF - 1024 * 1024; // bez ZIP64: do ok. 4 GB

  /* entries: [{ name: 'folder/plik.txt', data: Uint8Array, mtime }]; zwraca Uint8Array */
  async function makeZip(entries, opt) {
    opt = opt || {};
    const parts = [], central = [];
    let offset = 0, total = 0;
    const seen = new Set();
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const name = cleanName(e.name);
      if (!name || seen.has(name)) throw new Error('bad-name:' + e.name);
      seen.add(name);
      const nameB = enc.encode(name), data = e.data;
      const crc = crc32(data);
      let body = data, method = 0;
      if (opt.compress !== false && data.length > 64 && typeof CompressionStream !== 'undefined') {
        const c = await deflateRaw(data);
        if (c.length < data.length) { body = c; method = 8; }
      }
      total += body.length + nameB.length * 2 + 100;
      if (total > MAX_ZIP || data.length > MAX_ZIP) throw new Error('too-big');
      const { time, date } = dosTime(e.mtime);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, body.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, nameB.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nameB, body);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, method, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, body.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, nameB.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nameB);
      offset += 30 + nameB.length + body.length;
      if (opt.onProgress) opt.onProgress(i + 1, entries.length);
    }
    const csize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    if (entries.length > 0xFFFF || offset + csize > MAX_ZIP) throw new Error('too-big');
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(end.buffer)]);
    const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
    let o = 0; for (const p of all) { out.set(p, o); o += p.length; }
    return out;
  }

  /* Nazwa wpisu w ZIP: bez dysku, bez „..”, ukośniki do przodu. */
  function cleanName(n) {
    n = String(n || '').replace(/\\/g, '/').replace(/^[A-Za-z]:/, '').replace(/^\/+/, '');
    const segs = n.split('/').filter((s) => s && s !== '.');
    if (!segs.length || segs.some((s) => s === '..' || /[\u0000-\u001f]/.test(s))) return '';
    return segs.join('/');
  }

  /* ---------- ZIP: odczyt i kontrola ---------- */
  function readZipIndex(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let e = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('not-zip');
    const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const list = [];
    for (let i = 0; i < count; i++) {
      if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) throw new Error('bad-zip');
      const flags = dv.getUint16(p + 8, true), method = dv.getUint16(p + 10, true);
      const crc = dv.getUint32(p + 16, true), csize = dv.getUint32(p + 20, true), size = dv.getUint32(p + 24, true);
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder(flags & 0x800 ? 'utf-8' : 'utf-8').decode(bytes.subarray(p + 46, p + 46 + nl));
      list.push({ name, method, crc, csize, size, off, dir: name.endsWith('/'), encrypted: !!(flags & 1) });
      p += 46 + nl + el + cl;
    }
    return list;
  }
  async function readEntry(bytes, ent) {
    if (ent.encrypted) throw new Error('encrypted');
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (ent.off + 30 > bytes.length || dv.getUint32(ent.off, true) !== 0x04034b50) throw new Error('bad-zip');
    const start = ent.off + 30 + dv.getUint16(ent.off + 26, true) + dv.getUint16(ent.off + 28, true);
    if (start + ent.csize > bytes.length) throw new Error('bad-zip');
    const raw = bytes.subarray(start, start + ent.csize);
    if (ent.method === 0) return raw;
    if (ent.method === 8) return inflateRaw(raw);
    throw new Error('method');
  }
  /* Sprawdza CRC wszystkich plików; zwraca { ok, bad: [nazwy], count } */
  async function verifyZip(bytes, onProgress) {
    const list = readZipIndex(bytes).filter((e) => !e.dir), bad = [];
    for (let i = 0; i < list.length; i++) {
      try {
        const d = await readEntry(bytes, list[i]);
        if (d.length !== list[i].size || crc32(d) !== list[i].crc) bad.push(list[i].name);
      } catch (err) { bad.push(list[i].name); }
      if (onProgress) onProgress(i + 1, list.length);
    }
    return { ok: bad.length === 0, bad, count: list.length };
  }

  /* ---------- wzorce wykluczeń ---------- */
  function globToRe(g) {
    g = g.trim().replace(/\\/g, '/');
    if (!g || g.startsWith('#')) return null;
    const anchored = g.includes('/') && !g.startsWith('**/');
    let re = '';
    for (let i = 0; i < g.length; i++) {
      const c = g[i];
      if (c === '*') { if (g[i + 1] === '*') { re += '.*'; i++; if (g[i + 1] === '/') i++; } else re += '[^/]*'; }
      else if (c === '?') re += '[^/]';
      else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp((anchored ? '^' : '(^|/)') + re.replace(/\/$/, '') + '(/|$)', 'i');
  }
  function compileExcludes(text) {
    return String(text || '').split(/\r?\n/).map(globToRe).filter(Boolean);
  }
  const isExcluded = (rel, res) => res.some((r) => r.test(rel.replace(/\\/g, '/')));

  /* ---------- plan kopii przyrostowej ----------
     src, dst: [{ rel, size, mtimeMs }]; zwraca { copy: [rel], update: [rel], skip: n, extra: [rel] } */
  function plan(src, dst, o) {
    o = o || {};
    const tol = o.toleranceMs === undefined ? 2000 : o.toleranceMs; // FAT/exFAT zaokrąglają czas do 2 s
    const d = new Map(dst.map((f) => [f.rel.toLowerCase(), f]));
    const seen = new Set(), copy = [], update = [];
    let skip = 0, bytes = 0;
    for (const f of src) {
      const key = f.rel.toLowerCase(); seen.add(key);
      const t = d.get(key);
      if (!t) { copy.push(f.rel); bytes += f.size; }
      else if (t.size !== f.size || Math.abs(t.mtimeMs - f.mtimeMs) > tol) {
        if (o.onlyNewer && t.mtimeMs > f.mtimeMs + tol) { skip++; continue; } // przywracanie nie nadpisuje nowszych
        update.push(f.rel); bytes += f.size;
      } else skip++;
    }
    const extra = dst.filter((f) => !seen.has(f.rel.toLowerCase())).map((f) => f.rel);
    return { copy, update, skip, extra, bytes };
  }

  /* ---------- formaty ---------- */
  function fmtBytes(n) {
    if (!(n >= 0)) return '';
    const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i ? n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) : String(n)) + ' ' + u[i];
  }
  function fmtDate(ms, lang) {
    try { return new Date(ms).toLocaleString(lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return new Date(ms).toISOString(); }
  }
  function stamp(ms) { const d = new Date(ms || Date.now()), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
  function safeName(n, fb) {
    n = String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80);
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = '_' + n;
    return n || fb || 'kopia';
  }
  /* Czy ścieżka a leży wewnątrz b (lub jest tą samą)? Porównanie bez względu na wielkość liter i rodzaj ukośnika. */
  function isInside(a, b) {
    const n = (s) => String(s).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    a = n(a); b = n(b);
    return a === b || a.startsWith(b + '/');
  }

  return { crc32, makeZip, readZipIndex, readEntry, verifyZip, cleanName, compileExcludes, isExcluded, plan, fmtBytes, fmtDate, stamp, safeName, isInside, MAX_ZIP };
});
