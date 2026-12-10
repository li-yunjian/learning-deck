/* Local desktop sync. Only encrypted content is published; credentials never persist. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DeckPublisher=api;})(globalThis,function publisherFactory(){
  'use strict';
  const endpoint='https://api.github.com/repos/li-yunjian/learning-deck/contents/library.sync.json';
  const validSha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
  const validBase=b=>b&&validSha(b.sha)&&Number.isSafeInteger(b.revision)&&b.revision>=1;
  const headers=token=>({Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(token?{Authorization:'Bearer '+token.trim(),'Content-Type':'application/json'}:{})});
  async function timed(request,url,options,ms=15000){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
    try{return await request(url,{...options,signal:controller.signal,redirect:'error'});}
    finally{clearTimeout(timer);}
  }
  async function remote(request,token){
    const res=await timed(request,endpoint+'?ref=main',{headers:headers(token),cache:'no-store',credentials:'omit'});
    if(res.status===404)return null;
    if(!res.ok)throw Error('GitHub read failed ('+res.status+'). Check network or token access.');
    const obj=await res.json();
    if(obj.type!=='file'||obj.encoding!=='base64'||!validSha(obj.sha)||typeof obj.content!=='string')throw Error('Cloud library is not readable.');
    return obj;
  }
  async function inspect(request=fetch){const obj=await remote(request);return obj?{sha:obj.sha}:null;}
  async function decode(obj,pass,S,M){
    const raw=S.decodeFile(obj.content),salt=S.parse(raw).salt,key=await S.derive(pass,salt);
    const p=S.payload(await S.open(raw,key),M);
    return {...p,sha:obj.sha,salt,key};
  }
  async function pull(pass,S,M,request=fetch){
    const obj=await remote(request);
    if(!obj)throw Error('No published cloud library found. Local draft unchanged.');
    const {library,revision,sha}=await decode(obj,pass,S,M);
    return {library,base:{sha,revision}};
  }
  async function publish(library,pass,token,S,M,request=fetch,base=null){
    if(typeof token!=='string'||!token.trim())throw Error('Enter a repository-scoped GitHub token.');
    const clean=M.validate(library),old=await remote(request,token);let revision=1,salt,key,sha;
    if(!old){
      if(base)throw Error('The previous cloud library is missing. Publish blocked; restore or investigate it first.');
      salt=S.newSalt();key=await S.derive(pass,salt);
    }else{
      if(base&&(!validBase(base)||base.sha!==old.sha))throw Error('Cloud library changed. Publish blocked. Export your draft, then retrieve the latest cloud library.');
      const current=await decode(old,pass,S,M);
      sha=current.sha;
      if(base&&base.revision!==current.revision)throw Error('Cloud revision mismatch. Retrieve the latest library.');
      if(M.serialize(clean)===M.serialize(current.library))return {revision:current.revision,sha,commit:null,unchanged:true};
      if(!base)throw Error('This draft has no verified cloud revision. Publish blocked. Export a backup, then retrieve the latest cloud library.');
      revision=current.revision+1;
      if(!Number.isSafeInteger(revision))throw Error('Revision limit reached.');
      salt=current.salt;key=current.key;
    }
    const encrypted=await S.seal(JSON.stringify({revision,library:clean}),key,salt);
    const body={message:'Publish encrypted Learning Deck library (revision '+revision+')',content:S.encodeFile(encrypted),branch:'main',...(sha?{sha}:{})};
    let res;try{res=await timed(request,endpoint,{method:'PUT',headers:headers(token),body:JSON.stringify(body),credentials:'omit'},30000);}
    catch{throw Error('Publish outcome unknown. Check the cloud before retrying. Your local draft is retained.');}
    if(!res.ok)throw Error((res.status===409||res.status===422)?'Publish conflict. Cloud was not overwritten by this request; retrieve the latest library.':'GitHub publish failed ('+res.status+'). Check token access.');
    let result;try{result=await res.json();}catch{throw Error('GitHub accepted the request but the response could not be read. Check the cloud before retrying.');}
    return {revision,sha:validSha(result.content?.sha)?result.content.sha:null,commit:result.commit?.sha??null,unchanged:false};
  }
  return {publish,pull,inspect,validBase};
});
