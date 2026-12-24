const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const main={innerHTML:''}, el={innerHTML:'',textContent:'',value:'',classList:{remove(){},toggle(){}}};
const document={querySelector:s=>s==='main'?main:s==='#q'||s.startsWith('[data-pane=')?null:el,addEventListener(){},documentElement:{}};
const context=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,fetch:async()=>({ok:true,headers:new Map([['content-type','text/plain']]),text:async()=>'fixture text'}),console,rows});
vm.runInContext(app,context);
vm.runInContext('works=rows;',context);
for(const lang of ['sr','en']){
 vm.runInContext('en='+String(lang==='en'),context);
 for(const id of ['T104','T146'].filter(id=>rows.find(w=>w.id===id)?.editorial_status==='incomplete_source')){
  vm.runInContext('reader(works.find(w=>w.id==="'+id+'"),0)',context);
  const h=main.innerHTML, before=h.slice(0,h.indexOf('<div class="spread'));
  assert.match(before,lang==='en'?/source is incomplete/:/izvor nije potpun/);
  assert.match(before,lang==='en'?/Do not cite this as the complete work/:/Ne citirajte ovu verziju kao celovito delo/);
  assert.match(before,/source-note warn/);
  assert.equal((before.match(/ disabled title=/g)||[]).length,2);
 }
 if(rows.find(w=>w.id==='T104')?.sr_reading_path){
  vm.runInContext('reader(works.find(w=>w.id==="T104"),0)',context);
  const h=main.innerHTML,before=h.slice(0,h.indexOf('<div class="spread'));
  assert.match(before,lang==='en'?/OCR · needs verification/:/OCR · potrebna provera/);
  assert(!before.includes('INCOMPLETE SOURCE'));assert.match(before,/source-note warn/);
  assert.match(h,/corpus\/sr_reading\/T104.txt/);
  assert(h.includes(lang==='en'?rows.find(w=>w.id==='T104').reading_scope:rows.find(w=>w.id==='T104').reading_scope_sr));
  assert.match(h.slice(h.indexOf('<details class="raw-input"')),lang==='en'?/INCOMPLETE SOURCE/:/Napomena o prvobitnom prepisu/);
  if(!rows.find(w=>w.id==='T104').en_path)assert.equal((before.match(/ disabled title=/g)||[]).length,2);
 }
 for(const id of ['T122','T143']){
  vm.runInContext('reader(works.find(w=>w.id==="'+id+'"),0)',context);
  const h=main.innerHTML,before=h.slice(0,h.indexOf('<div class="spread'));
  assert(!before.includes('class="badge'));assert(h.includes('edition-comment'));
  assert(!before.includes('INCOMPLETE SOURCE'));assert(!before.includes('source-note warn'));
  const details=h.slice(h.indexOf('<details class="raw-input"'));
  assert.match(details,lang==='en'?/INCOMPLETE SOURCE/:/Napomena o prvobitnom prepisu/);
  assert.match(details,lang==='en'?/not the reading edition/:/ne o čitalačkom izdanju/);
  assert.match(details,new RegExp('corpus/sr/'+id+'.txt'));
  assert.match(h,new RegExp('corpus/sr_reading/'+id+'.txt'));
  assert.equal((before.match(/ disabled title=/g)||[]).length,0);
  vm.runInContext('readerMode="split";reader(works.find(w=>w.id==="'+id+'"),0)',context);
  assert.match(main.innerHTML,/data-pane="sr"/);assert.match(main.innerHTML,/data-pane="en"/);
 }
 for(const w of rows){
  const card=vm.runInContext('workCard(works.find(w=>w.id==='+JSON.stringify(w.id)+'))',context);
  const row=vm.runInContext('workRow(works.find(w=>w.id==='+JSON.stringify(w.id)+'))',context);
  assert(!card.includes('class="badge"'));assert(!row.includes('class="badge"'));
  const marked=vm.runInContext('ocrUncertain(works.find(w=>w.id==='+JSON.stringify(w.id)+'))',context);
  assert.equal((card.match(/class="badge ocr"/g)||[]).length,marked?1:0);
  assert.equal((row.match(/class="badge ocr"/g)||[]).length,marked?1:0);
 }
 vm.runInContext('route="o";indexPage()',context);
 const n=rows.filter(w=>w.editorial_status==='incomplete_source').length;assert(main.innerHTML.includes(lang==='en'?n+' sources remain incomplete':n+' izvora i dalje su nepotpuna'));
 assert(!main.innerHTML.includes('contains complete acquired texts'));
}
assert(!rows.some(w=>w.id==='T145'));assert(!fs.existsSync('corpus/sr/T145.txt'));
assert(rows.some(w=>w.translation_status==='complete'));
console.log('Only yellow unresolved OCR tags; bilingual incomplete status, primary reading-edition provenance, archived raw warning, split mode, About count, and rights withdrawal passed.');
