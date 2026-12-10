const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const K=require('../../vendor/katex.min.js'),M=require('../../math.js');
test('overline and other accents produce HTML plus accessibility MathML',()=>{
  for(const tex of [String.raw`\overline{X}`,String.raw`\bar{X}`,String.raw`\hat{\theta}`,String.raw`\vec{x}`,String.raw`\overbrace{a+b}^{n}`,String.raw`\sqrt{x}`]){
    for(const displayMode of [false,true]){
      const html=K.renderToString(tex,{output:'htmlAndMathml',displayMode,throwOnError:true,trust:false,strict:'error'});
      assert.match(html,/class="katex-html"/);assert.match(html,/class="katex-mathml"/);
      if(tex.includes('overline'))assert.match(html,/overline-line/);
    }
  }
});
test('shared renderer requests HTML and MathML and preserves literal fallback',()=>{
  const children=[],doc={createTextNode:text=>({text}),createElement:()=>({classList:{add(){}}})};
  const el={ownerDocument:doc,replaceChildren(){children.length=0;},append(x){children.push(x);}};
  let options;
  M.render(el,String.raw`\(\overline{X}\)`,{render(tex,span,o){assert.equal(tex,String.raw`\overline{X}`);options=o;}});
  assert.equal(options.output,'htmlAndMathml');assert.equal(options.trust,false);
  M.render(el,String.raw`\(\badcommand\)`,{render(){throw Error('invalid');}});
  assert.equal(children[0].textContent,String.raw`\(\badcommand\)`);
});
test('verified stylesheet and complete WOFF2 inventory are available offline',()=>{
  const css=read('vendor/katex.min.css'),sw=read('sw.js');
  assert.equal(crypto.createHash('sha384').update(css).digest('base64'),'WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG');
  const fonts=[...new Set([...css.matchAll(/url\(fonts\/([^)]*\.woff2)\)/g)].map(m=>m[1]))];
  assert.equal(fonts.length,20);
  for(const name of fonts){assert(fs.existsSync(path.join(root,'vendor/fonts',name)));assert(sw.includes("'./vendor/fonts/"+name+"'"));}
  assert(sw.includes("'./vendor/katex.min.css'"));
  assert(read('index.html').includes('href="vendor/katex.min.css"'));
  assert(read('editor/index.html').includes('href="../vendor/katex.min.css"'));
});
