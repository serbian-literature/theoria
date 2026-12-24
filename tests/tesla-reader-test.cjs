'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('crypto');
const P=require('../passages.js'),F=require('../footnotes.js'),Search=require('../search-core.js');
const app=fs.readFileSync('app.js','utf8').replace(/\bstart\(\);\s*$/,'');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json')),external=JSON.parse(fs.readFileSync('corpus/external-works.json')),profiles=JSON.parse(fs.readFileSync('corpus/authors.json'));
const w=rows.find(x=>x.id==='T295'),profile=profiles.find(x=>x.author==='Nikola Tesla');
assert(w&&profile);
assert.equal(rows.filter(x=>x.author_latn==='Nikola Tesla'&&x.title_en==='My Inventions').length,1);
assert(!external.some(x=>x.id==='nikola-tesla-my-inventions'));
assert.equal(w.original_language,'en');assert.equal(w.translation_language,'sr');assert.equal(w.translation_status,'abridged');assert.equal(w.unabridged,false);assert.equal(w.abridgement_count,4);
const trustedHash={sr:'a3226400db546ff4aa765d6e7f8a4f6ada98dbe102392502051492089f6bde6a',en:'dbae4482c5453424be697dee25adbf6f4d76ac1d8f56b5ce559839e5b292fffa'};
const files={sr:fs.readFileSync(w.sr_path,'utf8'),en:fs.readFileSync(w.en_path,'utf8')};
for(const l of ['sr','en'])assert.equal(createHash('sha256').update(files[l],'utf8').digest('hex'),trustedHash[l],l+' source bytes changed');
assert.equal([...files.en.matchAll(/\b(?:omission|omitted)\b/gi)].length,4);
assert.equal([...files.sr.matchAll(/(?<!\p{L})(?:изостављени|изостављен|изостављено|изостављање)(?!\p{L})/giu)].length,4);
assert.equal(w.source_sha256,trustedHash.en);assert.equal(w.translation_sha256,trustedHash.sr);assert.equal(w.translation_source_sha256,trustedHash.en);
assert.equal(fs.existsSync(profile.portrait_path),true);assert(profile.portrait_source_url.includes('loc.gov/item/2014684845'));
for(const l of ['sr','en'])assert.equal(profile['biography_'+l].text.split(/\n\s*\n/).length,2);
assert(!/public domain|javno vlasništvo|јавн[оог]+ (?:власништв|домен)|\bPD\b/i.test(JSON.stringify([w,profile])));
class Element{
 constructor(tag=''){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.style={};this.dataset={};this._text='';this._classes=new Set();this.hidden=false;this.offsetWidth=240;this.offsetHeight=180;this.classList={add:s=>this._classes.add(s),remove:s=>this._classes.delete(s),contains:s=>this._classes.has(s)};}
 append(...nodes){for(const x of nodes)if(x&&typeof x==='object')x.parentNode=this;this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes)}
 set textContent(s){this._text=String(s);this.children=[]}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('')}
 get visibleText(){return this.hidden?'':this._text+this.children.map(x=>typeof x==='string'?x:x.visibleText).join('')}
 setAttribute(k,v){this.attributes[k]=v}getAttribute(k){return this.attributes[k]}
 addEventListener(k,fn){this.events[k]=fn}
 getBoundingClientRect(){return {top:50,left:50,bottom:70}} closest(sel){return sel==='.text-pane'?this.pane||null:null}
 querySelector(sel){return sel==='.pane-title-notes'?this.label:null}
 matches(){return false}contains(x){return this===x||this.children.some(c=>typeof c!=='string'&&c.contains(x))}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}
 focus(){}
}
const main=new Element('main'),status=new Element('status'),body=new Element('body'),nodesBySelector=new Map();
const doc={querySelector:s=>s==='main'?main:s==='#citation-status'?status:s==='#tip'?body.children.find(x=>x.id==='tip')||null:(nodesBySelector.has(s)?nodesBySelector.get(s):null),createElement:t=>new Element(t),createTextNode:s=>String(s),addEventListener(){},body,documentElement:{},activeElement:null};
const ctx=vm.createContext({document:doc,window:{addEventListener(){},scrollY:0,scrollTo(){},innerWidth:1200,innerHeight:800},localStorage:{getItem(){return null}},URL,URLSearchParams,TextEncoder,crypto:webcrypto,navigator:{},TheoriaPassages:P,TheoriaFootnotes:F,console,setTimeout,clearTimeout,location:{hash:'#delo/T295'},fetch:()=>Promise.reject(new Error('reader fetch is tested separately'))});
vm.runInContext(app,ctx);ctx.rows=rows;ctx.external=external;ctx.profiles=profiles;
const ev=x=>vm.runInContext(x,ctx),call=(n,...a)=>ctx[n](...a);
ev("works=rows;externalWorks=external;authorProfiles=profiles;readerScript='original';srScript='Cyrl';en=false");
assert.equal(ev("hasReaderLanguages(byId('T295'))"),true);assert.equal(ev("hasTranslation(byId('T295'))"),false);
assert(ev("workCard(byId('T295'))").includes('abridged-edition'));assert(!ev("workCard(byId('T295'))").includes('translation-pending'));
assert.equal(ev("displaySr('ChatGPT · My Inventions · The Electrical Experimenter · World Radio History · Library of Congress')"),'ChatGPT · My Inventions · The Electrical Experimenter · World Radio History · Library of Congress');
for(const [ui,script] of [[false,'Cyrl'],[false,'Latn'],[true,'Latn']]){
 ev('en='+ui+';srScript='+JSON.stringify(script));
 for(const mode of ['sr','en','split']){
  ev("readerMode='"+mode+"';reader(byId('T295'),0)");
  const html=main.innerHTML;
  assert(!html.includes(' disabled title='),ui+'/'+script+'/'+mode);
  assert(html.includes('reader-abridged-notice'));
  assert(html.includes('data-mode="sr"')&&html.includes('data-mode="en"')&&html.includes('data-mode="split"'));
  if(mode==='split')assert(html.includes('parallel')&&html.includes('data-pane="sr"')&&html.includes('data-pane="en"'));
  if(mode==='en')assert(!html.includes('reader-translation-notice'));else assert(html.includes('reader-translation-notice'));
  assert(html.includes('corpus/en/T295.txt')&&html.includes('corpus/sr/T295.txt'));
  assert(html.includes('ChatGPT (2026)')&&html.includes('My Inventions')&&html.includes('The Electrical Experimenter'));
  assert(!/public domain|јавно власништво|javno vlasništvo/i.test(html));
  for(const month of ['02','03','04','05','06','10'])assert(html.includes('EE-1919-'+month+'.pdf'));
 }
}
function pane(){const target=new Element('div'),wrap=new Element('article');wrap.label=new Element('div');target.pane=wrap;return target;}
function nodes(x){return [x,...x.children.filter(c=>typeof c!=='string').flatMap(nodes)];}
let contextual=0;
for(const [l,script] of [['sr','original'],['sr','Latn'],['en','original']]){
 ev("en=false;readerScript="+JSON.stringify(script));
 const target=pane(),raw=files[l],r=call('renderReaderPassages',target,w,l,raw,null),display=l==='sr'?call('sourceDisplayText',w,raw):raw;
 assert.equal(target.textContent,display,'exact '+l+' '+script+' display');
 assert.deepEqual(Array.from(r.rendered,x=>x.p.id),P.paragraphPassages(raw).map(x=>x.id));
 assert.equal(r.sourceNotes.plan.notes.length,2);assert.equal(r.sourceNotes.plan.refs.length,2);
 for(const n of r.sourceNotes.plan.notes){
  const trig=r.sourceNotes.triggers.get(n.key)[0];trig.events.mouseenter();assert(doc.querySelector('#tip').textContent.includes(n.body));
  trig.events.keydown({key:'Escape',preventDefault(){}});assert(!doc.querySelector('#tip')); 
  assert(r.rendered.some(x=>x.start<=n.bodyStart&&x.end>=n.definitionEnd&&x.span.hidden),'source definition should be hidden only after anchor validation');
 }
 const contexts=nodes(target).filter(n=>n.className==='word');assert(contexts.length>0);
 contexts[0].events.mouseenter();assert(doc.querySelector('#tip'));contexts[0].events.keydown({key:'Escape'});assert(!doc.querySelector('#tip'));
 contextual+=contexts.length;
}
assert.equal(Search.translated(w),false);assert.equal(Search.englishAvailable(w),true);
const bib=Search.record(w,{lang:'en',date:'2026-12-24'});assert.equal(bib.originalTitle,'My Inventions');assert.equal(bib.originalLanguage,'en');assert.equal(bib.abridged,true);assert(bib.url.endsWith('/T295/en'));
assert(Search.ris(w,{lang:'en'}).includes('LA  - English'));assert(Search.bibtex(w,{lang:'en'}).includes('language = {{English}}'));
console.log('Tesla T295: one work; exact four-omission TXT SHA matches; all three reader modes in three interfaces; English-original/Serbian-translation roles, dates/links, proper brands, two original source-note pairs plus contextual notes ('+contextual+' triggers across scripts); correct bibliographic source language; complete count excluded.');
