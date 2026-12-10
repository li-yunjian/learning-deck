/* Shared, plain-text-safe math rendering. Delimited TeX is never executed as HTML. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports) module.exports=api;else root.LearningMath=api;})(globalThis,function(){
  'use strict';
  const delimiters=[['\\(','\\)',false],['\\[','\\]',true],['$$','$$',true],['$','$',false]];
  function escaped(s,i){let n=0;while(i>0&&s[--i]==='\\')n++;return n%2===1;}
  function splitMath(value){
    const s=String(value??''), parts=[];let i=0,start=0;
    while(i<s.length){
      const d=delimiters.find(([open])=>s.startsWith(open,i)&&!escaped(s,i));
      if(!d){i++;continue;}
      const [open,close,display]=d,from=i+open.length;
      if(open==='$'&&(!s[from]||/\s/.test(s[from])||s[i-1]==='$')){i++;continue;}
      let end=s.indexOf(close,from);
      while(end>=0&&escaped(s,end))end=s.indexOf(close,end+close.length);
      if(close==='$'&&end>=0&&(s[end-1]==='$'||s[end+1]==='$'||/\s/.test(s[end-1]??'')||/\d/.test(s[end+1]??''))){i+=open.length;continue;}
      if(end<0||!s.slice(from,end).trim()||(open==='$'&&s.slice(from,end).includes('\n'))){i+=open.length;continue;}
      if(start<i)parts.push({text:s.slice(start,i)});
      parts.push({tex:s.slice(from,end),display,raw:s.slice(i,end+close.length)});
      i=end+close.length;start=i;
    }
    if(start<s.length)parts.push({text:s.slice(start)});
    return parts;
  }
  function render(element,value,engine=globalThis.katex){
    element.replaceChildren();const doc=element.ownerDocument;
    for(const part of splitMath(value)){
      if('text' in part){element.append(doc.createTextNode(part.text));continue;}
      const span=doc.createElement('span');span.className=part.display?'math-display':'math-inline';
      try{if(!engine||typeof engine.render!=='function')throw new Error('Renderer unavailable');
        engine.render(part.tex,span,{output:'htmlAndMathml',displayMode:part.display,throwOnError:true,trust:false,strict:'error',maxExpand:1000,maxSize:20,macros:{}});
      }catch{span.textContent=part.raw;span.classList.add('math-fallback');span.title='Formula could not be rendered';}
      element.append(span);
    }
  }
  return {splitMath,render};
});
