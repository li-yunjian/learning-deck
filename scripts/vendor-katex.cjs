// Materialize pinned upstream renderer and its license. No runtime CDN or fonts.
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
  const license=fs.readFileSync(path.join(pkg,'LICENSE'));
  const dest=path.resolve(__dirname,'..','vendor');fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'katex.min.js'),js);fs.writeFileSync(path.join(dest,'LICENSE-KaTeX'),license);
  console.log(`KaTeX ${version} verified and vendored. Commit both vendor files.`);
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
