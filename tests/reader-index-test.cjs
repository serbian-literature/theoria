const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const main={innerHTML:''},els=new Map();
const el=s=>{if(!els.has(s))els.set(s,{innerHTML:'',textContent:'',value:'',classList:{remove(){},toggle(){}}});return els.get(s)};
const document={querySelector:s=>s==='main'?main:s.startsWith('[data-pane=')?null:el(s),addEventListener(){},documentElement:{}};
const conceptsData=fs.existsSync('corpus/concepts.json')?JSON.parse(fs.readFileSync('corpus/concepts.json')):[{id:'education-test',label_sr:'Obrazovanje',label_en:'Education',description_sr:'Pojam',description_en:'A concept',evidence:[{work_id:rows[0].id,quote_sr:'Izvorni citat',quote_en:'English quotation',context_sr:'Kontekst',context_en:'Context'}]}];
const polemicsData=fs.existsSync('corpus/polemics.json')?JSON.parse(fs.readFileSync('corpus/polemics.json')):[{id:'test-proposition',title_sr:'Jezička norma',title_en:'Language norm',description_sr:'Spor',description_en:'Dispute',sides:[{claim_sr:'Stav A',claim_en:'Proposition A',evidence:[{work_id:rows[0].id,direct_author_claim:true,quote_sr:'Izvorni citat',quote_en:'English quotation'}]},{claim_sr:'Suprotni stav',claim_en:'Opposing proposition',evidence:[{work_id:rows.find(w=>(w.author_latn||w.author_sr)!==(rows[0].author_latn||rows[0].author_sr)).id,direct_author_claim:true,quote_sr:'Drugi citat',quote_en:'Second quotation'}]}]}];
const c=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,fetch:async()=>({ok:true,text:async()=>''}),console,rows,conceptsData,polemicsData});
vm.runInContext(app,c);vm.runInContext('works=rows;concepts=conceptsData;polemics=polemicsData',c);
assert(conceptsData.length);assert(polemicsData.length);
const evaluate=expression=>vm.runInContext(expression,c);
const groups=JSON.parse(evaluate('JSON.stringify(categoryGroups())'));
const actualCats=new Set(rows.map(w=>w.category).filter(Boolean));
assert.equal(groups.length,6);
assert.deepEqual(new Set(groups.flatMap(g=>g.children)),actualCats);
const crossParents=groups.filter(g=>g.children.includes('Philology and folklore')).map(g=>g.id);
assert.deepEqual(new Set(crossParents),new Set(['@filologija','@folklor']));
for(const g of groups){
 const ids=JSON.parse(evaluate('JSON.stringify(categoryWorks('+JSON.stringify(g.id)+').map(w=>w.id))'));
 assert.equal(ids.length,new Set(ids).size);
 assert.deepEqual(new Set(ids),new Set(rows.filter(w=>g.children.includes(w.category)).map(w=>w.id)));
}
const actualDebates=evaluate('polemics.every(validDebate)');
assert(actualDebates,'Every polemic must have source evidence attesting distinct authors’ own views.');
// Negative controls reject a self-contradicting same-author work and reported claims.
assert(evaluate('(()=>{ const evidence=polemics[0].sides[0].evidence[0];return !validDebate({sides:[{claim_sr:"A",claim_en:"A",evidence:[evidence]},{claim_sr:"B",claim_en:"B",evidence:[evidence]}]}) })()'));
assert(evaluate('(()=>{const p=JSON.parse(JSON.stringify(polemics[0]));p.sides[1].evidence[0].direct_author_claim=false;return !validDebate(p)})()'));
assert(evaluate('(()=>{const a=works.find(w=>works.some(v=>v.id!==w.id&&authorKey(v)===authorKey(w)));const b=works.find(w=>w.id!==a.id&&authorKey(w)===authorKey(a));return !validDebate({sides:[{claim_sr:"A",claim_en:"A",evidence:[{work_id:a.id,quote_sr:"a",direct_author_claim:true}]},{claim_sr:"B",claim_en:"B",evidence:[{work_id:b.id,quote_sr:"b",direct_author_claim:true}]}]})})()'));

for(const lang of ['sr','en']){
 const english=lang==='en';
 vm.runInContext('en='+english,c);
 vm.runInContext('route="kategorije";indexPage();renderHeader()',c);
 assert(main.innerHTML.includes(english?'Categories':'Kategorije'));
 assert(el('header').innerHTML.includes('#kategorije'));
 assert(el('.list').innerHTML.includes('#kategorija/'));assert(!el('.list').innerHTML.includes('#pojam/'));
 assert(el('.list').innerHTML.includes('category-tree'));
 const sharedLink='#kategorija/'+encodeURIComponent('Philology and folklore');
 assert.equal(el('.list').innerHTML.split(sharedLink).length-1,2);
 assert(el('.list').innerHTML.includes(english?'Philology':'Filologija'));
 assert(el('.list').innerHTML.includes(english?'Folklore':'Folklor'));
 vm.runInContext('query="Filologija i folklor";listing()',c);
 assert.equal(el('.list').innerHTML.split(sharedLink).length-1,2);
 assert.equal(el('.count').textContent,'(2)');
 vm.runInContext('query="";route="kategorija";key="@filologija";indexPage()',c);
 assert(main.innerHTML.includes(english?'Subcategories':'Potkategorije'));
 assert(main.innerHTML.includes(sharedLink));
 assert.equal((main.innerHTML.match(/href="#delo\//g)||[]).length,evaluate('categoryWorks("@filologija").length'));
 vm.runInContext('key="Philology and folklore";indexPage()',c);
 assert(main.innerHTML.includes('#kategorija/%40filologija'));
 assert(main.innerHTML.includes('#kategorija/%40folklor'));
 assert.equal((main.innerHTML.match(/href="#delo\//g)||[]).length,evaluate('categoryWorks("Philology and folklore").length'));
 vm.runInContext('route="dela";key="";category="@filologija";home()',c);
 assert(main.innerHTML.includes('<optgroup'));
 assert(main.innerHTML.includes('value="@filologija"'));
 assert.equal((el('.grid').innerHTML.match(/class="card"/g)||[]).length,evaluate('categoryWorks("@filologija").length'));
 vm.runInContext('category="Philology and folklore";listing()',c);
 assert.equal((el('.grid').innerHTML.match(/class="card"/g)||[]).length,evaluate('categoryWorks("Philology and folklore").length'));
 vm.runInContext('category="";query="";home()',c);
 assert.equal((el('.grid').innerHTML.match(/class="card"/g)||[]).length,rows.length);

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
console.log('Hierarchical multilingual categories, shared subcategories, distinct counts, filters and legacy links, strict direct-author debates and evidence links passed.');
