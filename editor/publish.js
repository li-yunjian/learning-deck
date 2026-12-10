/* Local desktop publisher. Credentials never persist or enter the payload. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DeckPublisher=api;})(globalThis,function(){
  'use strict';
  const endpoint='https://api.github.com/repos/li-yunjian/learning-deck/contents/library.sync.json';
  async function publish(library,pass,token,S,M,request=fetch){
    if(typeof token!=='string'||!token.trim())throw Error('Enter a repository-scoped GitHub token.');
    const headers={Authorization:'Bearer '+token.trim(),Accept:'application/vnd.github+json','Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'};
    const clean=M.validate(library);let revision=1,salt,sha,key;
    const old=await request(endpoint+'?ref=main',{headers,cache:'no-store',redirect:'error'});
    if(old.status===404){salt=S.newSalt();key=await S.derive(pass,salt);}else if(old.ok){const obj=await old.json();if(obj.type!=='file'||obj.encoding!=='base64'||typeof obj.sha!=='string')throw Error('Existing sync file is not readable.');sha=obj.sha;const raw=S.decodeFile(obj.content);salt=S.parse(raw).salt;key=await S.derive(pass,salt);revision=S.payload(await S.open(raw,key),M).revision+1;if(!Number.isSafeInteger(revision))throw Error('Revision limit reached.');}else throw Error('GitHub read failed ('+old.status+'). Check token access.');
    const encrypted=await S.seal(JSON.stringify({revision,library:clean}),key,salt);
    const body={message:'Publish encrypted Learning Deck library (revision '+revision+')',content:S.encodeFile(encrypted),branch:'main',...(sha?{sha}:{})};
    const res=await request(endpoint,{method:'PUT',headers,body:JSON.stringify(body),redirect:'error'});if(!res.ok)throw Error((res.status===409||res.status===422)?'Publish conflict. Check the remote file before trying again.':'GitHub publish failed ('+res.status+'). Check token access.');
    const result=await res.json();return {revision,commit:result.commit?.sha??null};
  }
  return {publish};
});
