const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'');
const main={innerHTML:''}, el={innerHTML:'',textContent:'',value:'',classList:{remove(){},toggle(){}}};
const document={querySelector:s=>s==='main'?main:s==='#q'||s.startsWith('[data-pane=')?null:el,addEventListener(){},documentElement:{}};
const context=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,fetch:async()=>({ok:true,headers:new Map([['content-type','text/plain']]),text:async()=>'fixture'}),console,rows});
vm.runInContext(app,context);vm.runInContext('works=rows;',context);
for(const [lang,script] of [['sr','Latn'],['sr','Cyrl'],['en','Latn']]){
 vm.runInContext('en='+String(lang==='en')+';srScript='+JSON.stringify(script),context);
 for(const w of rows){
  vm.runInContext('reader(byId('+JSON.stringify(w.id)+'),0)',context);
  let html=main.innerHTML, before=html.slice(0,html.indexOf('<div class="spread'));
  assert(html.includes('class="edition-reference"'),w.id);
  assert(html.includes(vm.runInContext('esc(editionReference(byId('+JSON.stringify(w.id)+')))',context)),w.id);
  assert(html.includes(vm.runInContext('safeUrl(sourceUrl(byId('+JSON.stringify(w.id)+')))',context)),w.id);
  assert(!html.includes('translation-status'),w.id);
  assert(!/awaiting scholarly review|Independent scholarly review pending|redaktura predstoji|Još nije obnovljen/.test(html),w.id);
  assert.equal((before.match(/class="source-note/g)||[]).length,+vm.runInContext('isCurrentDraft(byId('+JSON.stringify(w.id)+'))',context),w.id);
  assert(!before.includes('archive-scope'));
  if(w.sr_reading_path) {
   const d=html.slice(html.indexOf('<details class="raw-input"'),html.indexOf('</details>'));
   assert(d.includes(vm.runInContext('safeUrl(byId('+JSON.stringify(w.id)+').raw_source_url)',context)),w.id);
   assert(d.includes(vm.runInContext('esc(t(byId('+JSON.stringify(w.id)+').raw_edition_reference_sr,byId('+JSON.stringify(w.id)+').raw_edition_reference_en))',context)),w.id);
   assert(d.includes('corpus/sr/'+w.id+'.txt'));
   assert(html.includes(w.sr_reading_path));
   assert.equal(d.includes('archive-scope'),!!w.raw_source_incomplete,w.id);
  }else assert(!html.includes('<details class="raw-input"'));
  if(w.translation_status==='complete') assert(html.includes('corpus/en/'+w.id+'.txt'));
 }
 for(const id of ['T146'].filter(id=>rows.find(w=>w.id===id).editorial_status==='incomplete_source')){
   vm.runInContext('reader(byId("'+id+'"),0)',context);
   const before=main.innerHTML.slice(0,main.innerHTML.indexOf('<div class="spread'));
   assert.match(before,lang==='en'?/source is incomplete/:script==='Cyrl'?/Извор није потпун/:/Izvor nije potpun/);
   assert.equal((before.match(/ disabled title=/g)||[]).length,2);
 }
 vm.runInContext('reader(byId("T158"),0)',context);
 assert.match(main.innerHTML,/1924/);
 assert.match(main.innerHTML.slice(main.innerHTML.indexOf('raw-input')),/1994/);
 vm.runInContext('reader(byId("T104"),0)',context);
 assert.match(main.innerHTML,/1894/);assert(main.innerHTML.includes('archive-scope'));
}
assert(!rows.some(w=>w.id==='T145'));
console.log('All edition citations, source links, archival witness separation and OCR/incompleteness safeguards verified in Serbian Cyrillic, Latin and English.');
