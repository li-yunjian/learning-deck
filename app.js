'use strict';
(() => {
  const M=window.DeckModel,R=window.ReviewState,S=window.LibrarySync;
  const raw=(Array.isArray(window.LEARNING_DECK)?window.LEARNING_DECK:[]).filter(c=>c&&typeof c.question==='string'&&c.question.trim()&&typeof c.answer==='string'&&c.answer.trim());
  let legacy;try{legacy=M.fromLegacy(raw);}catch{legacy=M.empty();}
  const $=id=>document.getElementById(id),ui=Object.fromEntries(['counter','progress','progress-fill','stack','card','side','question','content','category','action','hint','status'].map(id=>[id,$(id)]));
  const showMath=(el,value)=>window.LearningMath?window.LearningMath.render(el,value):(el.textContent=value);
  const KEY='learning-deck:review:v2';let library=legacy,state=R.blank(),remembered=null,revision=0,busy=false,ready=false,lastCheck=0;
  function status(message){ui.status.textContent=message;ui.status.hidden=!message;}
  function syncStatus(message){$('sync-status').textContent=message;}
  try{const saved=localStorage.getItem(KEY);state=saved===null?R.migrate(raw,JSON.parse(localStorage.getItem('learning-deck:v1')||'null')):R.clean(JSON.parse(saved));}catch{status('Review storage could not be read.');}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{status('Progress storage is unavailable.');}}
  function update(){state=R.reconcile(state,library);save();render();}
  function render(animate=false){
    const v=R.view(state,library),total=v.cards.length,count=v.completed,current=v.current;
    ui.counter.textContent=total?`${Math.min(count+1,total)} / ${total}`:'0 / 0';const pct=total?Math.round(count/total*100):0;
    ui.progress.setAttribute('aria-valuenow',String(pct));ui.progress.setAttribute('aria-valuetext',`${count} of ${total} cards completed`);ui['progress-fill'].style.width=`${pct}%`;
    ui.stack.dataset.depth=String(Math.max(0,Math.min(2,total-count-1)));ui.card.dataset.side=v.revealed?'answer':'question';ui.question.textContent='';ui.category.textContent='';ui.action.disabled=!ready||!total;
    if(!total){ui.side.textContent='Empty deck';ui.content.textContent='Add a question in the desktop editor.';ui.action.textContent='No cards';ui.hint.textContent='';}
    else if(v.done){ui.side.textContent='Session complete';ui.content.textContent='Deck complete.';ui.category.textContent=`${total} of ${total} cards reviewed`;ui.action.textContent='Restart deck';ui.hint.textContent='Review again whenever you are ready.';}
    else{ui.side.textContent=v.revealed?'Answer':'Question';showMath(ui.content,v.revealed?current.answer:current.question);if(v.revealed)showMath(ui.question,current.question);ui.category.textContent=current.category||'';ui.action.textContent=v.revealed?(count===total-1?'Finish review':'Next card'):'Reveal answer';ui.hint.textContent=v.revealed?'Check your recall before continuing.':'Think of your answer before revealing.';}
    $('deck-picker').replaceChildren(...library.decks.map(d=>{const opt=document.createElement('option');opt.value=d.id;opt.textContent=d.title;return opt;}));$('deck-picker').value=state.selected??'';$('deck-picker').disabled=!library.decks.length;$('library-title').textContent=remembered?(v.deck?.title||'Synced library'):'Decks & sync';$('forget-sync').hidden=!remembered;$('unlock-form').hidden=!!remembered;
    if(animate){ui.card.classList.remove('animate');void ui.card.offsetWidth;ui.card.classList.add('animate');}
  }
  function advance(){if(!ready)return;state=R.advance(state,library);save();render(true);}
  ui.action.addEventListener('click',advance);$('deck-picker').onchange=e=>{state=R.select(state,library,e.target.value);save();render();};
  document.addEventListener('keydown',e=>{if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.target?.closest?.('button,a,input,textarea,select,summary,[contenteditable]'))return;if(e.key===' '||e.key==='Enter'){e.preventDefault();advance();}});
  function setBusy(value){busy=value;for(const id of ['sync-refresh','sync-unlock','forget-sync'])$(id).disabled=value;}
  const url=()=>new URL(S.PATH+'?t='+Date.now(),location.href);
  async function install(rawFile,key,{allowNew=false}={}){
    const e=S.parse(rawFile),p=S.payload(await S.open(rawFile,key),M);
    if(!allowNew&&p.revision<=revision){syncStatus('Library is up to date (revision '+revision+').');return;}
    const next={key,salt:e.salt,raw:rawFile};await S.record('put',next);remembered=next;revision=p.revision;library=p.library;update();syncStatus('Library synced (revision '+revision+'). Available offline.');
  }
  async function refresh(manual=false){if(!ready||busy||!window.isSecureContext||!crypto?.subtle)return;if(!manual&&Date.now()-lastCheck<30000)return;lastCheck=Date.now();setBusy(true);
    try{const file=await S.fetchFile(url());if(!file){syncStatus(remembered?'Published file unavailable. Keeping the offline library.':'No encrypted library has been published yet.');return;}if(!remembered){syncStatus('Encrypted library available. Enter your desktop passphrase to connect.');return;}if(S.parse(file).salt!==remembered.salt)throw Error('Library key changed. Keep the offline copy, or forget it and reconnect.');if(file===remembered.raw){syncStatus('Library is up to date (revision '+revision+').');return;}await install(file,remembered.key);}
    catch{syncStatus(remembered?'Sync unavailable. Keeping the last valid offline library.':'Could not check for a synced library.');}finally{setBusy(false);}}
  $('sync-refresh').onclick=()=>refresh(true);
  $('unlock-form').onsubmit=async e=>{e.preventDefault();if(busy||!ready)return;const pass=$('sync-passphrase').value;$('sync-passphrase').value='';setBusy(true);try{const file=await S.fetchFile(url());if(!file)throw Error('Publish from the desktop editor first.');const key=await S.derive(pass,S.parse(file).salt);await install(file,key,{allowNew:true});$('library-menu').open=false;}catch(err){syncStatus(err.message||'Could not connect.');}finally{setBusy(false);}};
  $('forget-sync').onclick=async()=>{if(busy||!confirm('Forget the synced library and its remembered key on this device? Your desktop copy is unchanged.'))return;setBusy(true);try{await S.record('clear');remembered=null;revision=0;library=legacy;update();syncStatus('Synced library forgotten. Showing the original deck.');}catch{syncStatus('Could not clear local sync storage.');}finally{setBusy(false);}};
  async function init(){
    if(window.isSecureContext&&window.crypto?.subtle){try{const saved=await S.record('get');if(saved){const p=S.payload(await S.open(saved.raw,saved.key),M);remembered=saved;revision=p.revision;library=p.library;syncStatus('Offline library ready (revision '+revision+').');}}catch{syncStatus('Could not restore the offline library. Reconnect when online.');}}
    ready=true;update();void refresh();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});window.addEventListener('online',()=>void refresh(true));
  void init();
  if('serviceWorker' in navigator&&window.isSecureContext)window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>status('Offline app setup failed. Online review is still available.'));});
})();
