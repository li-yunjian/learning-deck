'use strict';
(() => {
  const M = window.DeckModel, KEY = 'learning-deck:editor:library:v1';
  const $ = id => document.getElementById(id);
  const status = message => { $('status').textContent = message; };
  let library = M.empty(), selected = null, edit = null;
  let storageBlocked = false;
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
    library = clean; selected = nextSelected ?? clean.decks[0]?.id ?? null;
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
  function render() {
    $('decks').replaceChildren();
    for(const d of library.decks) {
      const b=button('',()=>{selected=d.id;render();},'deck-button');
      b.setAttribute('aria-current',String(d.id===selected));
      b.append(node('span',d.title),node('span',String(d.cards.length))); $('decks').append(b);
    }
    const d=active(); $('workspace').hidden=!d; $('empty').hidden=!!d;
    if(!d) return;
    $('deck-name').textContent=d.title; $('card-count').textContent=d.cards.length + (d.cards.length===1?' card':' cards');
    $('cards').replaceChildren();
    if(!d.cards.length) $('cards').append(node('p','No cards yet. Add your first question.','muted'));
    for(const c of d.cards) {
      const row=node('article',undefined,'card-row'), summary=node('div'), actions=node('div',undefined,'toolbar');
      if(c.category) summary.append(node('p',c.category,'category'));
      summary.append(node('p',c.question,'question'),node('p',c.answer,'answer'));
      actions.append(button('Edit',()=>open('card',c),'secondary'),button('Delete',()=>{
        if(confirm('Delete this card? This cannot be undone except from a backup.')) mutate(next=>{ const deck=next.decks.find(x=>x.id===d.id); deck.cards=deck.cards.filter(x=>x.id!==c.id); },'Card deleted.');
      },'danger'));
      row.append(summary,actions); $('cards').append(row);
    }
  }
  function open(type,item) {
    edit={type,id:item?.id??null,deckId:selected}; const isDeck=type==='deck';
    $('dialog-title').textContent=(item?'Edit ':'Add ')+(isDeck?'deck':'card');
    $('deck-fields').hidden=!isDeck; $('card-fields').hidden=isDeck;
    $('title').required=isDeck; $('question').required=!isDeck; $('answer').required=!isDeck;
    $('title').value=isDeck?(item?.title??''):''; $('category').value=isDeck?'':(item?.category??'');
    $('question').value=isDeck?'':(item?.question??''); $('answer').value=isDeck?'':(item?.answer??'');
    $('form-error').textContent=''; $('dialog').showModal(); $(isDeck?'title':'question').focus();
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
      storageBlocked=false; commit(next,next.decks[0]?.id??null,'Library imported.');
    } catch(err) { status('Import failed; library unchanged. '+err.message); }
  });
  function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  $('export').onclick=()=>{download('learning-deck.json',M.serialize(library),'application/json');status('JSON backup exported. No content was published.');};
  $('legacy').onclick=()=>{if(confirm('Legacy export flattens deck grouping. Replacing the live deck.js manually can reset v1.0 review progress; publishing to GitHub Pages makes content public. Export a local copy only?')){download('deck.js',M.legacyScript(library),'text/javascript');status('Legacy file exported locally. Nothing was published.');}};
  render();
})();
