'use strict';
// Review-only native regression, no production data, no security overrides.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path'), os=require('node:os');
const { _electron }=require('playwright-core');
(async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'paker-backup-native-'));
 const src=path.join(root,'source'), dest=path.join(root,'destination'), restore=path.join(root,'restored');
 let app;
 try {
  await fs.mkdir(path.join(src,'sub'),{recursive:true}); await fs.mkdir(dest); await fs.mkdir(restore);
  await fs.writeFile(path.join(src,'old.txt'),'old synthetic');
  await fs.writeFile(path.join(src,'sub','keep.txt'),'keep synthetic');
  app=await _electron.launch({executablePath:require('electron'),args:['--user-data-dir='+path.join(root,'profile'),path.resolve(__dirname,'../desktop')]});
  const p=await app.firstWindow(); await p.waitForFunction(()=>window.paker&&window.paker.jobSave);
  await app.evaluate(({dialog},paths)=>{ const queue=[...paths]; dialog.showOpenDialog=async()=>{if(!queue.length)throw Error('Unexpected test dialog');return {canceled:false,filePaths:[queue.shift()]};}; },[src,dest,restore]);
  const s=await p.evaluate(()=>window.paker.pickFolder()), d=await p.evaluate(()=>window.paker.pickFolder());
  assert.equal(s.path,src); assert.equal(d.path,dest);
  const saved=await p.evaluate(({src,dest})=>window.paker.jobSave({name:'Review',sources:[src],dest,mode:'mirror',verify:true,excludes:'',autoEvery:0}),{src,dest});
  assert.ok(saved.job,JSON.stringify(saved));const id=saved.job.id, target=path.join(dest,'Review','source');
  const run= dry=>p.evaluate(({id,dry})=>window.paker.jobRun(id,{dry}),{id,dry});
  let r=await run(false);assert.deepEqual(r.errors,[]);assert.equal(r.copied,2);
  assert.equal(await fs.readFile(path.join(target,'old.txt'),'utf8'),'old synthetic');
  const v=await p.evaluate(id=>window.paker.jobVerify(id),id);assert.equal(v.hashed,2);assert.deepEqual(v.changed,[]);assert.deepEqual(v.missing,[]);
  await fs.unlink(path.join(src,'old.txt'));r=await run(true);assert.deepEqual(r.errors,[]);assert.equal(r.removed,1);
  assert.equal(await fs.readFile(path.join(target,'old.txt'),'utf8'),'old synthetic');
  // Simulate an OS enumeration failure in one synthetic source subtree only.
  // Real file copying/verification/restore remain native; no real user folders.
  await app.evaluate((_,blocked)=>{ const f=process.getBuiltinModule('fs'), pt=process.getBuiltinModule('path');const orig=f.promises.readdir;globalThis.__restoreRead=()=>{f.promises.readdir=orig;};f.promises.readdir=async function(p,...a){if(pt.resolve(p)===pt.resolve(blocked)){const e=new Error('fixture-enumeration-denied');e.code='EACCES';throw e;}return orig.call(this,p,...a);};},path.join(src,'sub'));
  try {r=await run(false);assert.ok(r.errors.length>0,JSON.stringify(r));assert.equal(r.removed,0);assert.equal(await fs.readFile(path.join(target,'old.txt'),'utf8'),'old synthetic');assert.equal(await fs.readFile(path.join(target,'sub','keep.txt'),'utf8'),'keep synthetic');}
  finally{await app.evaluate(()=>globalThis.__restoreRead());}
  // A normal subsequent run still moves the genuinely removed file to the recovery folder.
  r=await run(false);assert.deepEqual(r.errors,[]);assert.equal(r.removed,1);
  await assert.rejects(fs.stat(path.join(target,'old.txt')),e=>e.code==='ENOENT');
  const stamps=await fs.readdir(path.join(target,'.paker-deleted'));assert.equal(stamps.length,1);
  assert.equal(await fs.readFile(path.join(target,'.paker-deleted',stamps[0],'old.txt'),'utf8'),'old synthetic');
  const restored=await p.evaluate(id=>window.paker.jobRestore(id),id);assert.deepEqual(restored.errors,[]);assert.equal(restored.copied,1);
  assert.equal(await fs.readFile(path.join(restore,'source','sub','keep.txt'),'utf8'),'keep synthetic');
  await assert.rejects(fs.stat(path.join(restore,'source','old.txt')),e=>e.code==='ENOENT');
  console.log('PASS native sandboxed backup/copy/hash/dry-run/fail-closed enumeration/mirror/recovery/restore fixture');
 }finally{if(app)await app.close();await fs.rm(root,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
