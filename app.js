'use strict';
(() => {
  const raw = Array.isArray(window.LEARNING_DECK) ? window.LEARNING_DECK : [];
  const deck = raw.filter(c => c && typeof c.question === 'string' && c.question.trim() && typeof c.answer === 'string' && c.answer.trim());
  const $ = id => document.getElementById(id);
  const showMath=(el,value)=>window.LearningMath?window.LearningMath.render(el,value):(el.textContent=value);
  const ui = Object.fromEntries(['counter','progress','progress-fill','stack','card','side','question','content','category','action','hint','status'].map(id => [id,$(id)]));
  // Invalidate saved progress if the deck content changes.
  const hash = str => { let h = 2166136261; for(let n=0;n<str.length;n++) h=Math.imul(h^str.charCodeAt(n),16777619); return (h>>>0).toString(16); };
  const storageKey = 'learning-deck:v1';
  const deckVersion = hash(JSON.stringify(deck));
  let state = { index:0, revealed:false };
  let storageAvailable = true;
  function showStatus(message) { ui.status.textContent=message; ui.status.hidden=false; }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if(saved && saved.version === deckVersion && Number.isInteger(saved.index) && saved.index>=0 && saved.index<=deck.length) {
      state = { index:saved.index, revealed:saved.index<deck.length && saved.revealed===true };
    }
  } catch { storageAvailable=false; }
  function save() {
    try { localStorage.setItem(storageKey,JSON.stringify({version:deckVersion,...state})); }
    catch { storageAvailable=false; }
    if(!storageAvailable) showStatus('Progress storage is unavailable in this browser.');
  }
  function render(animate=false) {
    const total=deck.length, done=total>0 && state.index===total, current=deck[state.index];
    ui.counter.textContent=total ? `${Math.min(state.index+1,total)} / ${total}` : '0 / 0';
    const pct=total ? Math.round(state.index/total*100) : 0;
    ui.progress.setAttribute('aria-valuenow',String(pct));
    ui.progress.setAttribute('aria-valuetext',`${state.index} of ${total} cards completed`);
    ui['progress-fill'].style.width=`${pct}%`;
    ui.stack.dataset.depth=String(Math.max(0,Math.min(2,total-state.index-1)));
    ui.card.dataset.side=state.revealed && current ? 'answer' : 'question';
    ui.question.textContent=''; ui.category.textContent='';
    if(!total) {
      ui.side.textContent='Empty deck'; ui.content.textContent='Add a question to get started.'; ui.category.textContent='Edit deck.js to add cards.';
      ui.action.textContent='No cards'; ui.action.disabled=true; ui.hint.textContent='';
    } else if(done) {
      ui.side.textContent='Session complete'; ui.content.textContent='Deck complete.'; ui.category.textContent=`${total} of ${total} cards reviewed`;
      ui.action.textContent='Restart deck'; ui.hint.textContent='Review again whenever you are ready.';
    } else {
      ui.side.textContent=state.revealed?'Answer':'Question';
      showMath(ui.content,state.revealed?current.answer:current.question);
      if(state.revealed) showMath(ui.question,current.question);
      ui.category.textContent=typeof current.category==='string'?current.category:'';
      ui.action.textContent=state.revealed?(state.index===total-1?'Finish review':'Next card'):'Reveal answer';
      ui.hint.textContent=state.revealed?'Check your recall before continuing.':'Think of your answer before revealing.';
    }
    if(animate) { ui.card.classList.remove('animate'); void ui.card.offsetWidth; ui.card.classList.add('animate'); }
  }
  function advance() {
    if(!deck.length) return;
    if(state.index===deck.length) state={index:0,revealed:false};
    else if(!state.revealed) state.revealed=true;
    else { state.index++; state.revealed=false; }
    save(); render(true);
  }
  ui.action.addEventListener('click',advance);
  document.addEventListener('keydown',event=>{
    if(event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    if(event.target && (event.target.closest?.('button,a,input,textarea,select,[contenteditable]'))) return;
    if(event.key===' ' || event.key==='Enter') { event.preventDefault(); advance(); }
  });
  render();
  if(!storageAvailable) showStatus('Progress storage is unavailable in this browser.');
  if('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('./sw.js').catch(()=>showStatus('Offline setup failed. Online review is still available.'));
    });
  }
})();
