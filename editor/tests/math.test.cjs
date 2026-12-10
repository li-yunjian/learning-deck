const {test}=require('node:test'),assert=require('node:assert/strict');
const {splitMath}=require('../../math.js');
const raw=String.raw;
test('ordinary text and unclosed math remain literal',()=>{for(const s of ['normal text', 'Price $5 and $10',raw`Unclosed \(x`,'<img src=x>']) assert.deepEqual(splitMath(s),[{text:s}]);});
test('inline and display delimiters preserve exact source',()=>{const s=raw`A \(x^2\), $y$, $$\frac{1}{2}$$ and \[z\]`;const parts=splitMath(s);assert.equal(parts.map(p=>p.text??p.raw).join(''),s);assert.deepEqual(parts.filter(p=>p.tex).map(p=>[p.tex,p.display]),[['x^2',false],['y',false],[raw`\frac{1}{2}`,true],['z',true]]);});
test('escaped dollars and multiline display math',()=>{const s=raw`Cost \$5; $$`+'\nx+y\n$$';const p=splitMath(s);assert.equal(p[0].text,raw`Cost \$5; `);assert.equal(p[1].display,true);assert.equal(p[1].tex,'\nx+y\n');});
test('no delimiter stripping during a content roundtrip',()=>{const M=require('../model.js'),s=raw`\(\hat\beta=\arg\min L\)`;const lib=M.fromLegacy([{id:'c',question:s,answer:s}]);assert.equal(M.parse(M.serialize(lib)).decks[0].cards[0].question,s);});
test('currency before a formula does not consume it',()=>assert.deepEqual(splitMath('Cost $5; formula $x$'),[{text:'Cost $5; formula '},{tex:'x',display:false,raw:'$x$'}]));
