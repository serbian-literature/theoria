const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const main={innerHTML:''},els=new Map();
const el=s=>{if(!els.has(s))els.set(s,{innerHTML:'',textContent:'',value:'',classList:{remove(){},toggle(){}}});return els.get(s)};
const document={querySelector:s=>s==='main'?main:s.startsWith('[data-pane=')?null:el(s),addEventListener(){},documentElement:{}};
const conceptsData=fs.existsSync('corpus/concepts.json')?JSON.parse(fs.readFileSync('corpus/concepts.json')):[{id:'education-test',label_sr:'Obrazovanje',label_en:'Education',description_sr:'Pojam',description_en:'A concept',evidence:[{work_id:rows[0].id,quote_sr:'Izvorni citat',quote_en:'English quotation',context_sr:'Kontekst',context_en:'Context'}]}];
const polemicsData=fs.existsSync('corpus/polemics.json')?JSON.parse(fs.readFileSync('corpus/polemics.json')):[{id:'test-proposition',title_sr:'Jezička norma',title_en:'Language norm',description_sr:'Spor',description_en:'Dispute',sides:[{claim_sr:'Stav A',claim_en:'Proposition A',evidence:[{work_id:rows[0].id,quote_sr:'Izvorni citat',quote_en:'English quotation'}]},{claim_sr:'Suprotni stav',claim_en:'Opposing proposition',evidence:[{work_id:rows[1].id,quote_sr:'Drugi citat',quote_en:'Second quotation'}]}]}];
const c=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,fetch:async()=>({ok:true,text:async()=>''}),console,rows,conceptsData,polemicsData});
vm.runInContext(app,c);vm.runInContext('works=rows;concepts=conceptsData;polemics=polemicsData',c);
assert(conceptsData.length);assert(polemicsData.length);
for(const lang of ['sr','en']){
 const english=lang==='en';
 vm.runInContext('en='+english,c);
 vm.runInContext('route="kategorije";indexPage();renderHeader()',c);
 assert(main.innerHTML.includes(english?'Categories':'Kategorije'));
 assert(el('header').innerHTML.includes('#kategorije'));
 assert(el('.list').innerHTML.includes('#kategorija/'));assert(!el('.list').innerHTML.includes('#pojam/'));
 vm.runInContext('route="pojmovi";indexPage()',c);
 assert(main.innerHTML.includes(english?'Concepts':'Pojmovi'));
 assert(el('.list').innerHTML.includes('#pojam/'));assert(!el('.list').innerHTML.includes('#kategorija/'));
 for(const concept of conceptsData){
  vm.runInContext('route="pojam";key='+JSON.stringify(concept.id)+';indexPage()',c);
  assert(main.innerHTML.includes('evidence-list'));
  assert(main.innerHTML.includes('#delo/'));
  assert(main.innerHTML.includes('<blockquote'));
 }
 vm.runInContext('route="polemike";indexPage()',c);
 assert(el('.list').innerHTML.includes('#polemika/'));
 assert(el('.list').innerHTML.includes('claim-pair'));
 for(const polemic of polemicsData){
  vm.runInContext('route="polemika";key='+JSON.stringify(polemic.id)+';indexPage()',c);
  assert(main.innerHTML.includes('debate-sides'));
  assert((main.innerHTML.match(/class="debate-side"/g)||[]).length>=2);
  assert(main.innerHTML.includes('#delo/'));
 }
 vm.runInContext('route="pisac";key=authorKey(works[0]);indexPage()',c);
 assert(main.innerHTML.includes(english?'Concepts':'Pojmovi'));
 assert(main.innerHTML.includes(english?'Debates':'Polemike'));
 assert(main.innerHTML.includes(english?'Categories':'Kategorije'));
}
console.log('Distinct category/concept/debate routes, bilingual evidence, source links and writer links passed.');
