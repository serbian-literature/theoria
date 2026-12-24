'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('crypto');
const P=require('../passages.js');
const app=fs.readFileSync('app.js','utf8'),catalog=JSON.parse(fs.readFileSync('corpus/catalogue.json','utf8')),versions=JSON.parse(fs.readFileSync('corpus/text-versions.json','utf8'));
const byId=id=>catalog.find(w=>w.id===id),get=(w,lang)=>fs.readFileSync(lang==='en'?w.en_path:w.sr_reading_path||w.sr_path,'utf8');
const dup=P.paragraphPassages('first\r\ncontinued\r\n\r\nsecond\n\nfirst\r\ncontinued');
assert.equal(dup.length,3);assert.notEqual(dup[0].id,dup[2].id);
assert.equal(P.paragraphPassages('unrelated\n\n'+dup[0].text)[1].id,dup[0].id);
assert.equal(P.paragraphPassages('first\ncontinued')[0].id,dup[0].id);
assert.deepEqual(P.findQuoteRanges('Start\n\nsecond word\nend.', 'second word end.'),[{start:7,end:23}]);
assert.equal(P.findQuoteRanges('old form','changed form').length,0);
assert.equal(P.findQuoteRanges('a.b (c) [e]','a.b (c) [e]').length,1);
const u=P.evidencePassageHref('T008','sr','„цитат / ? &”',dup[0].id)+'?rev=7a755ab23b0fea9bf0d50fcd61031ac508b37fc5&path=corpus%2Fsr_reading%2FT008.txt&lines=3-5';
assert.equal(P.parsePassageHash(u).quote,'„цитат / ? &”');assert.equal(P.parsePassageHash(u).archived.startLine,3);
assert.equal(P.parsePassageHash(u.replace('T008.txt','T009.txt')).archived,null);
assert.equal(P.parsePassageHash(u.replace('sr_reading','en')).archived,null);
assert.equal(P.parsePassageHash(u.replace('3-5','5-3')).archived,null);
let files=0,paras=0;
for(const v of versions){
 const raw=fs.readFileSync(v.path,'utf8'),bytes=fs.readFileSync(v.path);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),v.sha256,v.path);
 assert.equal(createHash('sha256').update(raw,'utf8').digest('hex'),v.sha256,v.path+' UTF-8 round trip');
 const p=P.paragraphPassages(raw);assert(p.length>0,v.path);
 assert.equal(new Set(p.map(x=>x.id)).size,p.length,v.path);
 for(const b of p)assert.equal(raw.slice(b.start,b.end),b.text);
 const shifted=P.paragraphPassages('Unrelated preface inserted.\n\n'+raw);
 assert.deepEqual(shifted.slice(1).map(x=>x.id),p.map(x=>x.id),v.path);
 files++;paras+=p.length;
}
// A minimal DOM exercises the actual reader rendering and annotation nodes,
// rather than testing only an invented paragraph formatter.
class Element {
 constructor(tag=''){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.style={};this.dataset={};this._text='';this._classes=new Set();this.classList={add:s=>this._classes.add(s),remove:s=>this._classes.delete(s),contains:s=>this._classes.has(s)};}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[...nodes];this._text=''}
 set textContent(v){this._text=String(v);this.children=[]}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('')}
 setAttribute(k,v){this.attributes[k]=v} addEventListener(k,v){this.events[k]=v}
 getBoundingClientRect(){return {top:50,left:50,bottom:70}} closest(){return null}
}
const main=new Element('main'),status=new Element('status'),doc={querySelector:s=>s==='main'?main:s==='#citation-status'?status:null,createElement:t=>new Element(t),createTextNode:s=>String(s),addEventListener:()=>{},body:new Element('body')};
const context=vm.createContext({document:doc,window:{addEventListener(){},scrollY:0,scrollTo(){}},localStorage:{getItem(){return null}},URL,URLSearchParams,TextEncoder,crypto:webcrypto,navigator:{clipboard:{writeText:async value=>{context.lastCopied=value}}},setTimeout,TheoriaPassages:P,console});
vm.runInContext(app.replace(/\bstart\(\);\s*$/,''),context);
context.catalog=catalog;context.versionFixture=versions;
vm.runInContext("works=catalog; textVersions=versionFixture; readerScript='original'; srScript='Cyrl'; en=false",context);
const call=(name,...args)=>context[name](...args);
const own=(o,k)=>Array.from(o,k);
let rendered=0,annotationSpans=0;
for(const id of ['T008','T009','T006','T089','T121']){
 const w=byId(id);
 for(const lang of ['sr','en']){
  if(lang==='en'&&!w.en_path)continue;
  const raw=get(w,lang),target=new Element('div'),v=versions.find(x=>x.work_id===id&&x.lang===lang);
  const result=call('renderReaderPassages',target,w,lang,raw,v);
  const expected=lang==='sr'?call('sourceDisplayText',w,raw):raw;
  assert.equal(target.textContent,expected,id+' '+lang+' display changed');
  const ids=own(result.rendered,x=>x.p.id);
  assert.deepEqual(ids,P.paragraphPassages(raw).map(x=>x.id),id+' '+lang+' canonical IDs');
  for(const x of result.rendered){
   assert.equal(x.span.id,lang+'-'+x.p.id);
   const controls=x.span.children.at(-1);if(x.span.hidden)continue;assert.equal(controls.className,'passage-tools');
   assert.equal(controls.children[0].tagName,'span');assert.equal(controls.children[0].className,'paragraph-sign');assert(!controls.children[0].href);assert.equal(controls.children[1].className,'passage-copy');
   const permalink=call('durableParagraphHref',w,lang,x.p,call('archivedPassage',v,x.p,raw));const req=P.parsePassageHash(permalink);
   assert.equal(req.paragraphId,x.p.id);assert(req.archived);
   const selectedLine=(raw.slice(0,x.p.start).match(/\r\n|\r|\n/g)||[]).length+1;
   assert.equal(req.archived.startLine,selectedLine);
   annotationSpans+=x.span.children.filter(y=>y.className==='word').length;
  }
  if(lang==='sr'){
   vm.runInContext("readerScript='Latn'",context);
   const target2=new Element('div'),second=call('renderReaderPassages',target2,w,lang,raw,v);
   assert.deepEqual(own(second.rendered,x=>x.p.id),ids,id+' Latin display changed IDs');
   assert.equal(target2.textContent,call('sourceDisplayText',w,raw));
   vm.runInContext("readerScript='original'",context);
  }
  rendered+=result.rendered.length;
 }
}
let movedColophons=0;
for(const w of catalog)for(const lang of ['sr','en']){
 const colophon=w['source_colophon_'+lang];if(!colophon)continue;
 const raw=get(w,lang),target=new Element('div'),v=versions.find(x=>x.work_id===w.id&&x.lang===lang);
 const result=call('renderReaderPassages',target,w,lang,raw,v),matches=result.rendered.filter(x=>x.p.text.trim()===colophon.trim());
 assert.equal(matches.length,1,w.id+' '+lang+' exact source colophon');
 assert(matches[0].span.hidden,w.id+' '+lang+' colophon visible in reading text');
 assert(!matches[0].span.children.some(x=>x?.className==='passage-tools'));
 movedColophons++;
}
assert(movedColophons>=45);
assert(annotationSpans>100);
const w=byId('T008'),p=P.paragraphPassages(get(w,'sr'))[3],v=versions.find(x=>x.work_id===w.id&&x.lang==='sr');
const archive=call('archivedPassage',v,p,get(w,'sr')),href=call('durableParagraphHref',w,'sr',p,archive),citation=call('paragraphCitation',w,'sr',p,href,archive);
assert(citation.includes(p.text.trim()));assert(citation.includes(v.commit));assert(citation.includes('#L'+archive.startLine+'-L'+archive.endLine));
assert.equal(call('facsimileKind','https://digital.bms.rs/ebiblioteka/publications/view/1142'),'scan');
assert.equal(call('facsimileKind','https://sr.wikisource.org/wiki/Article'),'');
assert.equal(call('facsimileKind','https://x.example/file.pdf'),'pdf');
assert(call('facsimileToolbar',byId('T005')).includes('digital.bms.rs'));
assert(call('facsimileToolbar',byId('T009')).includes('reader-facsimile'));
(async()=>{
 const control=call('passageControls',w,'sr',p,archive,'Only this paragraph.');await call('copyPassageCitation',control.children[1]);assert.equal(context.lastCopied,'Only this paragraph.');
 assert.equal((await call('verifiedTextVersion',w,'sr',get(w,'sr'))).commit,v.commit);
 assert.equal(await call('verifiedTextVersion',w,'sr',get(w,'sr')+'x'),null);
 console.log(JSON.stringify({verifiedFiles:files,stableParagraphIds:paras,actualRenderedParagraphs:rendered,annotationSpans,archiveLink:citation.slice(-160),sha256MismatchRejected:true}));
})().catch(e=>{console.error(e);process.exitCode=1});
