const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../../sync.js'), R=require('../../review-state.js'), P=require('../publish.js'),M=require('../model.js');
const pass='test only long passphrase 123';
const cards=[{id:'a',category:'',question:'What is α?',answer:'Alpha'},{id:'b',category:'',question:'Q2',answer:'A2'}];
const lib=M.fromLegacy(cards);
test('encrypt/decrypt preserves multiple decks and exact LaTeX; key is nonextractable',async()=>{const salt=S.newSalt(),key=await S.derive(pass,salt);const library={schemaVersion:1,decks:[...lib.decks,{id:'d2',title:'Math',cards:[{id:'c',category:'',question:String.raw`\(x^2\)`,answer:'中文'}]}]};const raw=await S.seal(JSON.stringify({revision:1,library}),key,salt);assert.equal(key.extractable,false);assert(!raw.includes('Math'));assert.deepEqual(S.payload(await S.open(raw,key),M),{revision:1,library});assert.notEqual(raw,await S.seal(JSON.stringify({revision:1,library}),key,salt));});
test('wrong passphrase and tampered ciphertext are rejected',async()=>{const salt=S.newSalt(),key=await S.derive(pass,salt),raw=await S.seal('hello',key,salt);await assert.rejects(S.open(raw,await S.derive('wrong but long passphrase',salt)));const e=JSON.parse(raw);e.ciphertext=(e.ciphertext[0]==='A'?'B':'A')+e.ciphertext.slice(1);await assert.rejects(S.open(JSON.stringify(e),key));});
test('invalid envelopes and oversized payloads are rejected; UTF-8 transfer is lossless',async()=>{assert.throws(()=>S.parse('{}'));assert.throws(()=>S.parse(' '.repeat(S.MAX_FILE+1)));assert.equal(S.decodeFile(S.encodeFile('中文 α')),'中文 α');assert.equal(S.decodeFile(S.encodeFile('a'.repeat(800000))).length,800000);const salt=S.newSalt();await assert.rejects(S.seal('a'.repeat(600001),await S.derive(pass,salt),salt),/600 KB/);});
test('legacy state migrates, survives reorder and moved card, resets reveal only for modified content',()=>{let s=R.migrate(cards,{version:R.hash(JSON.stringify(cards)),index:1,revealed:true});s=R.reconcile(s,lib);assert.equal(R.view(s,lib).current.id,'b');assert(R.view(s,lib).revealed);const changed={schemaVersion:1,decks:[{id:'d2',title:'New',cards:[{id:'c',question:'Q3',answer:'C'},...cards]}]};s=R.reconcile(s,changed);assert.equal(R.view(s,changed).current.id,'b');assert(R.view(s,changed).revealed);assert.equal(R.view(s,changed).completed,1);changed.decks[0].cards[2]={...cards[1],answer:'Changed'};s=R.reconcile(s,changed);assert.equal(R.view(s,changed).revealed,false);s=R.advance(R.advance(s,changed),changed);assert.equal(R.view(s,changed).current.id,'c');});
test('deck selection, completion, restart and deletion preserve other deck progress',()=>{const multi={schemaVersion:1,decks:[...lib.decks,{id:'other',title:'Other',cards:[{id:'z',question:'Q',answer:'A'}]}]};let s=R.reconcile(R.blank(),multi);s=R.advance(R.advance(s,multi),multi);s=R.select(s,multi,'other');s=R.advance(R.advance(s,multi),multi);assert(R.view(s,multi).done);s=R.advance(s,multi);assert.equal(R.view(s,multi).current.id,'z');s=R.select(s,multi,'legacy-deck');assert.equal(R.view(s,multi).current.id,'b');assert.equal(R.view(s,multi).completed,1);const deleted={decks:[{...lib.decks[0],cards:[cards[0]]}]};s=R.reconcile(s,deleted);assert(R.view(s,deleted).done);});
function fakeRemote(){
  let file=null, puts=0, conflict=false;
  const sha=n=>n.toString(16).padStart(40,'0');
  const request=async(url,opt)=>{
    assert(url.startsWith('https://api.github.com/repos/li-yunjian/learning-deck/contents/library.sync.json'));
    if(opt.method==='PUT'){
      puts++;assert.equal(opt.headers.Authorization,'Bearer fake-test-token');const b=JSON.parse(opt.body);
      assert.equal(b.branch,'main');assert.equal(b.sha,file?.sha);assert(!b.content.includes(pass));
      if(conflict)return {ok:false,status:409};
      file={type:'file',encoding:'base64',sha:sha(puts),content:b.content};
      return {ok:true,json:async()=>({commit:{sha:'commit'+puts},content:{sha:file.sha}})};
    }
    return file?{ok:true,json:async()=>file}:{ok:false,status:404};
  };
  return {request,get file(){return file;},get puts(){return puts;},set conflict(v){conflict=v;},remove(){file=null;}};
}
const token='fake-test-token',changed=M.validate(lib);changed.decks[0].cards[0].answer='Edited answer';
test('first publish, token-free restore, unchanged adoption, then revision-guarded update',async()=>{
  const remote=fakeRemote(),req=remote.request;
  assert.equal(await P.inspect(req),null);
  const a=await P.publish(lib,pass,token,S,M,req);assert.equal(a.revision,1);
  const restored=await P.pull(pass,S,M,req);assert.deepEqual(restored.library,lib);assert.deepEqual(restored.base,{revision:1,sha:a.sha});
  const same=await P.publish(lib,pass,token,S,M,req);assert(same.unchanged);assert.equal(remote.puts,1);
  const before=remote.file.content;
  const b=await P.publish(changed,pass,token,S,M,req,restored.base);assert.equal(b.revision,2);assert.notEqual(remote.file.content,before);
  assert.equal(S.parse(S.decodeFile(remote.file.content)).salt,S.parse(S.decodeFile(before)).salt);
  assert.deepEqual(await P.inspect(req),{sha:b.sha});
});
test('unverified or stale drafts, wrong passphrase and revision mismatch cannot overwrite',async()=>{
  const remote=fakeRemote(),req=remote.request;
  const a=await P.publish(lib,pass,token,S,M,req),base={sha:a.sha,revision:a.revision};
  await assert.rejects(P.publish(changed,pass,token,S,M,req),/no verified cloud revision/);
  await assert.rejects(P.pull('wrong but long passphrase',S,M,req));
  await assert.rejects(P.publish(changed,'wrong but long passphrase',token,S,M,req,base));
  await assert.rejects(P.publish(changed,pass,token,S,M,req,{...base,revision:99}),/revision mismatch/);
  assert.equal(remote.puts,1);
  const b=await P.publish(changed,pass,token,S,M,req,base);
  await assert.rejects(P.publish(lib,pass,token,S,M,req,base),/Cloud library changed/);
  assert.equal(remote.puts,2);
  remote.conflict=true;const previous=remote.file.content;
  await assert.rejects(P.publish(lib,pass,token,S,M,req,{sha:b.sha,revision:b.revision}),/conflict/);
  assert.equal(remote.file.content,previous);
  remote.remove();await assert.rejects(P.publish(lib,pass,token,S,M,req,{sha:b.sha,revision:b.revision}),/missing/);
});
test('missing or corrupt remote cannot be restored; GET failures never cause PUT',async()=>{
  const remote=fakeRemote();await assert.rejects(P.pull(pass,S,M,remote.request),/No published/);
  let calls=0;const bad=async()=>{calls++;return {ok:false,status:403};};
  await assert.rejects(P.publish(lib,pass,token,S,M,bad),/read failed/);assert.equal(calls,1);
  const corrupt=async()=>({ok:true,json:async()=>({type:'file',encoding:'base64',sha:'a'.repeat(40),content:S.encodeFile('not json')})});
  await assert.rejects(P.pull(pass,S,M,corrupt));
});
