'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),{createHash,webcrypto}=require('crypto'),path=require('path');
const root=process.env.THEORIA_TEST_ROOT||process.cwd(),aPath=process.env.THEORIA_TEST_APP||path.join(root,'app.js'),refPath=process.env.THEORIA_TEST_REFS||path.join(root,'corpus/references.json');
const rows=JSON.parse(fs.readFileSync(path.join(root,'corpus/catalogue.json'))),refs=JSON.parse(fs.readFileSync(refPath));
const byId=id=>rows.find(w=>w.id===id),authors=new Set(rows.map(w=>w.author_latn||w.author_sr)),P=require(path.join(root,'passages.js'));
assert(authors.size>=21);
assert.equal(new Set(refs.map(r=>r.id)).size,refs.length);
let english=0,citations=0,pairs=new Set(),workIds=new Set();
for(const r of refs){
 const w=byId(r.work_id);assert(w,r.id);assert.equal(r.source_author,w.author_latn||w.author_sr);
 assert(authors.has(r.target_author));assert.notEqual(r.target_author,r.source_author);assert(['citation','mention'].includes(r.kind));
 assert.notEqual(w.editorial_status,'incomplete_source');
 const sr=fs.readFileSync(path.join(root,r.source_path),'utf8');
 assert.equal(r.source_path,w.sr_reading_path||w.sr_path);
 assert.equal(r.source_sha256,createHash('sha256').update(sr,'utf8').digest('hex'));
 assert.equal(r.source_sha256,w.reading_sha256||w.sha256);
 assert.equal(sr.split(r.quote_sr).length,2,r.id+' Serbian quotation missing or ambiguous');
 for(const lang of ['sr','en']){
  const quote=r['quote_'+lang];if(!quote)continue;
  const link=P.evidencePassageHref(w,lang,quote),parsed=P.parsePassageHash(link);
  assert.equal(parsed.quote,quote,r.id+' '+lang+' anchor did not round-trip');
  assert.equal(P.findQuoteRanges(lang==='sr'?sr:fs.readFileSync(path.join(root,r.en_path),'utf8'),quote).length,1);
  if(lang==='en'){
   english++;assert.equal(r.en_path,w.en_path);assert.equal(w.translation_status,'complete');
   const en=fs.readFileSync(path.join(root,r.en_path),'utf8');assert.equal(en.split(quote).length,2);
   assert.equal(r.en_sha256,createHash('sha256').update(en,'utf8').digest('hex'));
  }
 }
 citations+=r.kind==='citation';pairs.add(r.source_author+'→'+r.target_author);workIds.add(r.work_id);
}
assert(refs.length>=100);assert(english>=80);
const app=fs.readFileSync(aPath,'utf8').replace(/\bstart\(\);\s*$/,'');
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',value:'',className:'',remove(){},classList:{remove(){},contains(){return false},toggle(){}}});return elements.get(s)};
const doc={querySelector:el,addEventListener(){},documentElement:{},body:el('body')};
const context=vm.createContext({document:doc,window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,URLSearchParams,TextEncoder,crypto:webcrypto,navigator:{},TheoriaPassages:P,console,rows,refs});
vm.runInContext(app,context);const e=x=>vm.runInContext(x,context);e('works=rows;authorReferences=refs;');
assert.equal(e('authorReferences.filter(validReference).length'),refs.length);
assert.equal(e('validReference({...refs[0],target_author:refs[0].source_author})'),false);
assert.equal(e('validReference({...refs[0],source_sha256:"stale"})'),false);
for(const [lang,code] of [['Cyrl','Помињања код других аутора'],['Latn','Pominjanja kod drugih autora'],['en','Mentioned by other authors']]){
 e("en="+(lang==='en')+";srScript="+JSON.stringify(lang==='en'?'Cyrl':lang));
 const sample=e("authorReferenceGroups('Vuk Stefanović Karadžić')");
 assert(sample.includes(code));
 assert(sample.includes('#pominjanja/Vuk%20Stefanovi%C4%87%20Karad%C5%BEi%C4%87/'));
 assert.equal(e("referenceAuthorGroups('Vuk Stefanović Karadžić').length"),new Set(refs.filter(a=>a.target_author==='Vuk Stefanović Karadžić').map(a=>a.source_author)).size);
 const pair=e("referencePage('Vuk Stefanović Karadžić','Veselin Čajkanović')");
 const n=refs.filter(a=>a.target_author==='Vuk Stefanović Karadžić'&&a.source_author==='Veselin Čajkanović').length;
 assert.equal((pair.match(/class="reference-passage"/g)||[]).length,n);
 assert(pair.includes('#delo/'));
 if(lang==='en')assert(pair.includes('Open passage'));
 else assert(pair.includes(lang==='Cyrl'?'Отвори одломак':'Otvori odlomak'));
}
assert(e("referencePage('Not an author','Veselin Čajkanović')").includes('References not found'));
e("en=false;srScript='Cyrl';route='pisac';key='Vuk Stefanović Karadžić';indexPage()");assert(el('main').innerHTML.includes('writer-references'));
e("route='pominjanja';key='Vuk Stefanović Karadžić/Veselin Čajkanović';indexPage()");assert(el('main').innerHTML.includes('author-reference'));
console.log(JSON.stringify({references:refs.length,citations,mentions:refs.length-citations,english,pairs:pairs.size,works:workIds.size,uniqueExactPassages:true,ui:'Three modes, grouped author links, exact passage anchors, stale and self-reference rejection passed.'}));
const card=e('referenceCard(refs[0])');
assert(card.includes('data-passage-card'));
assert(card.includes('class="reference-passage"'));
assert(app.includes("passageCard.querySelector('.reference-passage,.passage-click-target')"));
