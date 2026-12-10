// Materialize pinned upstream renderer and its license. No runtime CDN; WOFF2 fonts are bundled.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const version='0.19.1';
const expected='a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'learning-deck-katex-'));
try {
  execFileSync('npm',['pack',`katex@${version}`,'--ignore-scripts','--pack-destination',tmp],{stdio:'inherit'});
  execFileSync('tar',['-xzf',path.join(tmp,`katex-${version}.tgz`),'-C',tmp],{stdio:'inherit'});
  const pkg=path.join(tmp,'package'),js=fs.readFileSync(path.join(pkg,'dist','katex.min.js'));
  if(createHash('sha384').update(js).digest('base64')!==expected)throw new Error('KaTeX JS integrity mismatch; no files installed.');
  const css=fs.readFileSync(path.join(pkg,'dist','katex.min.css'));
  if(createHash('sha384').update(css).digest('base64')!=='WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG')throw new Error('KaTeX CSS integrity mismatch; no files installed.');
  const fonts=fs.readdirSync(path.join(pkg,'dist','fonts')).filter(name=>name.endsWith('.woff2')).sort();
  const expectedFonts=[...new Set([...css.toString('utf8').matchAll(/url\(fonts\/([^)]*\.woff2)\)/g)].map(m=>m[1]))].sort();
  if(JSON.stringify(fonts)!==JSON.stringify(expectedFonts))throw new Error('KaTeX font inventory mismatch.');
  const license=fs.readFileSync(path.join(pkg,'LICENSE'));
  const dest=path.resolve(__dirname,'..','vendor');fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'katex.min.js'),js);fs.writeFileSync(path.join(dest,'LICENSE-KaTeX'),license);
  fs.writeFileSync(path.join(dest,'katex.min.css'),css);
  fs.mkdirSync(path.join(dest,'fonts'),{recursive:true});
  for(const name of fonts)fs.copyFileSync(path.join(pkg,'dist','fonts',name),path.join(dest,'fonts',name));
  console.log(`KaTeX ${version} verified and vendored. Commit the JS, CSS, WOFF2 fonts and license.`);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
