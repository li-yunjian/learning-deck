'use strict';
(() => {
  const M = window.DeckModel, KEY = 'learning-deck:editor:library:v1';
  const $ = id => document.getElementById(id);
  const status = message => { $('status').textContent = message; };
  let library = M.empty(), selected = null, edit = null;
  let storageBlocked = false;
  const selection = new Set();
  const showMath = (el,value) => window.LearningMath ? window.LearningMath.render(el,value) : (el.textContent=value);
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null) library = M.parse(saved);
    else if (Array.isArray(window.LEARNING_DECK)) library = M.fromLegacy(window.LEARNING_DECK);
    status(saved !== null ? 'Local draft restored.' : 'Ready. Export JSON to create a backup.');
  } catch (err) { storageBlocked = true; status('Could not restore local draft: ' + err.message + ' Import a backup or export before leaving. Existing saved data will not be overwritten.'); }
  selected = library.decks[0]?.id ?? null;
  const active = () => library.decks.find(d => d.id === selected);
  const node = (tag, text, className) => { const el=document.createElement(tag); if(text !== undefined) el.textContent=text; if(className) el.className=className; return el; };
  const button = (label, action, cls) => { const b=node('button',label,cls); b.type='button'; b.addEventListener('click', action); return b; };
  function commit(next, nextSelected, message) {
    const clean = M.validate(next);
    library = clean; const previous = selected; selected = nextSelected ?? clean.decks[0]?.id ?? null;
    if(previous!==selected) selection.clear();
    if (storageBlocked) status(message + ' Not saved to browser; export JSON.');
    else try { localStorage.setItem(KEY, M.serialize(clean)); status(message + ' Saved locally.'); }
    catch { status(message + ' Browser storage unavailable; export JSON before closing.'); }
    render();
  }
  function mutate(fn, message, nextSelected=selected) { const next=M.validate(library); fn(next); commit(next,nextSelected,message); }
  function freshId(prefix) {
    if (!globalThis.crypto?.randomUUID) throw new Error('Open the editor on localhost or HTTPS to generate IDs.');
    const used = new Set(library.decks.flatMap(d => [d.id,...d.cards.map(c=>c.id)]));
    let id; do { id=prefix+'-'+crypto.randomUUID(); } while(used.has(id)); return id;
  }
  function refreshSelection(){
    const d=active(), total=d?.cards.length??0;
    const ids=new Set(d?.cards.map(c=>c.id)??[]);
    for(const id of selection)if(!ids.has(id))selection.delete(id);
    $('bulk').hidden=!total; $('selection-count').textContent=selection.size+' selected';
    $('select-all').checked=total>0&&selection.size===total;
    $('select-all').indeterminate=selection.size>0&&selection.size<total;
    $('clear-selection').disabled=$('delete-selected').disabled=selection.size===0;
    for(const row of $('cards').querySelectorAll('.card-row')){
      const checked=selection.has(row.dataset.cardId);row.classList.toggle('is-selected',checked);row.querySelector('input[type=checkbox]').checked=checked;
    }
  }
  function preview(){showMath($('preview-question'),$('question').value);showMath($('preview-answer'),$('answer').value);}
  function render() {
    $('decks').replaceChildren();
    for(const d of library.decks) {
      const b=button('',()=>{if(selected!==d.id) selection.clear();selected=d.id;render();},'deck-button');
      b.setAttribute('aria-current',String(d.id===selected));
      b.append(node('span',d.title),node('span',String(d.cards.length))); $('decks').append(b);
    }
    const d=active(); $('workspace').hidden=!d; $('empty').hidden=!!d;
    if(!d){selection.clear();return;}
    $('deck-name').textContent=d.title; $('card-count').textContent=d.cards.length + (d.cards.length===1?' card':' cards');
    $('cards').replaceChildren();
    if(!d.cards.length) $('cards').append(node('p','No cards yet. Add your first question.','muted'));
    for(const c of d.cards) {
      const row=node('article',undefined,'card-row'), summary=node('div'), actions=node('div',undefined,'toolbar');
      if(c.category) summary.append(node('p',c.category,'category'));
      const question=node('p',undefined,'question'),answer=node('p',undefined,'answer');
      showMath(question,c.question);showMath(answer,c.answer);summary.append(question,answer);
      const check=node('input');check.type='checkbox';check.setAttribute('aria-label','Select card: '+c.question);row.dataset.cardId=c.id;
      check.addEventListener('change',()=>{if(check.checked)selection.add(c.id);else selection.delete(c.id);refreshSelection();});
      actions.append(button('Edit',()=>open('card',c),'secondary'),button('Delete',()=>{
        if(confirm('Delete this card? This cannot be undone except from a backup.')) mutate(next=>{ const deck=next.decks.find(x=>x.id===d.id); deck.cards=deck.cards.filter(x=>x.id!==c.id); },'Card deleted.');
      },'danger'));
      row.append(check,summary,actions); $('cards').append(row);
    }
    refreshSelection();
  }
  function open(type,item) {
    edit={type,id:item?.id??null,deckId:selected}; const isDeck=type==='deck';
    $('dialog-title').textContent=(item?'Edit ':'Add ')+(isDeck?'deck':'card');
    $('deck-fields').hidden=!isDeck; $('card-fields').hidden=isDeck;
    $('title').required=isDeck; $('question').required=!isDeck; $('answer').required=!isDeck;
    $('title').value=isDeck?(item?.title??''):''; $('category').value=isDeck?'':(item?.category??'');
    $('question').value=isDeck?'':(item?.question??''); $('answer').value=isDeck?'':(item?.answer??'');
    $('form-error').textContent=''; preview(); $('dialog').showModal(); $(isDeck?'title':'question').focus();
  }
  $('edit-form').addEventListener('submit',e=>{
    e.preventDefault(); if(!edit) return;
    try {
      if(edit.type==='deck') {
        const id=edit.id??freshId('deck'), title=$('title').value.trim();
        mutate(next=>{ const d=next.decks.find(x=>x.id===id); if(d) d.title=title; else next.decks.push({id,title,cards:[]}); },'Deck saved.',id);
      } else {
        const card={id:edit.id??freshId('card'),category:$('category').value.trim(),question:$('question').value.trim(),answer:$('answer').value.trim()};
        mutate(next=>{const d=next.decks.find(x=>x.id===edit.deckId); if(!d) throw new Error('Deck no longer exists.'); const i=d.cards.findIndex(x=>x.id===card.id); if(i<0) d.cards.push(card); else d.cards[i]=card;},'Card saved.',edit.deckId);
      }
      $('dialog').close(); edit=null;
    } catch(err) { $('form-error').textContent=err.message; }
  });
  $('question').addEventListener('input',preview);$('answer').addEventListener('input',preview);
  $('select-all').addEventListener('change',()=>{selection.clear();if($('select-all').checked)for(const c of active()?.cards??[])selection.add(c.id);refreshSelection();});
  $('clear-selection').onclick=()=>{selection.clear();refreshSelection();};
  $('delete-selected').onclick=()=>{const d=active(), ids=new Set(selection);if(!d||!ids.size)return;
    if(!confirm(`Delete ${ids.size} selected card(s) from this deck? This cannot be undone except from a backup.`))return;
    mutate(next=>{const deck=next.decks.find(x=>x.id===d.id);deck.cards=deck.cards.filter(c=>!ids.has(c.id));},`${ids.size} card(s) deleted.`);
  };
  document.addEventListener('click',e=>{const help=$('legacy-help');if(help.open&&!help.contains(e.target))help.open=false;});
  document.addEventListener('keydown',e=>{const help=$('legacy-help');if(e.key==='Escape'&&help.open){help.open=false;help.querySelector('summary').focus();}});
  $('cancel').addEventListener('click',()=>{$('dialog').close();edit=null;});
  $('dialog').addEventListener('close',()=>{edit=null;});
  $('add-deck').onclick=$('first-deck').onclick=()=>open('deck');
  $('rename-deck').onclick=()=>{if(active()) open('deck',active());};
  $('add-card').onclick=()=>{if(active()) open('card');};
  $('delete-deck').onclick=()=>{const d=active();if(d&&confirm(`Delete this deck and all ${d.cards.length} cards?`)) mutate(next=>{next.decks=next.decks.filter(x=>x.id!==d.id);},'Deck deleted.',null);};
  $('import').addEventListener('change',async e=>{
    const file=e.target.files[0]; e.target.value=''; if(!file) return;
    try {
      if(file.size>5_000_000) throw new Error('File must be under 5 MB.');
      const next=M.parse(await file.text());
      if(!confirm(`Replace the current library with ${next.decks.length} deck(s)? Export a backup first if needed.`)) return;
      // Import is an explicit user choice and may replace corrupt/unreadable local storage.
      storageBlocked=false; selection.clear(); commit(next,next.decks[0]?.id??null,'Library imported.');
    } catch(err) { status('Import failed; library unchanged. '+err.message); }
  });
  function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  $('export').onclick=()=>{download('learning-deck.json',M.serialize(library),'application/json');status('JSON backup exported. No content was published.');};
  $('legacy').onclick=()=>{if(confirm('Legacy export flattens deck grouping. Replacing the live deck.js manually can reset v1.0 review progress; publishing to GitHub Pages makes content public. Export a local copy only?')){download('deck.js',M.legacyScript(library),'text/javascript');status('Legacy file exported locally. Nothing was published.');}};
  const localPublisher=window.isSecureContext&&['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let publishing=false;
  const clearCredentials=()=>{for(const id of ['publish-token','publish-pass','publish-repeat'])$(id).value='';};
  $('publish').onclick=()=>{if(!localPublisher){status('Run the editor on localhost to publish securely.');return;}clearCredentials();$('publish-error').textContent='';$('publish-dialog').showModal();};
  $('publish-cancel').onclick=()=>{if(!publishing)$('publish-dialog').close();};
  $('publish-dialog').addEventListener('cancel',e=>{if(publishing)e.preventDefault();});
  $('publish-dialog').addEventListener('close',clearCredentials);
  $('publish-form').addEventListener('submit',async e=>{
    e.preventDefault();if(publishing||!localPublisher)return;
    const token=$('publish-token').value,pass=$('publish-pass').value,repeat=$('publish-repeat').value;
    clearCredentials();if(pass!==repeat){$('publish-error').textContent='Passphrases do not match. Re-enter your credentials.';return;}
    publishing=true;$('publish-submit').disabled=$('publish-cancel').disabled=true;$('publish-error').textContent='Encrypting and publishing…';
    try{const result=await window.DeckPublisher.publish(library,pass,token,window.LibrarySync,M);$('publish-dialog').close();status('Encrypted revision '+result.revision+' committed. Check GitHub Pages deployment before syncing the iPhone.');}
    catch(err){$('publish-error').textContent=(err.message||'Publish failed.')+' Re-enter credentials to retry.';}
    finally{publishing=false;$('publish-submit').disabled=$('publish-cancel').disabled=false;}
  });
  render();
})();
