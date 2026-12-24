const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const conceptData=JSON.parse(fs.readFileSync('corpus/concepts.json'));
const debateData=JSON.parse(fs.readFileSync('corpus/polemics.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return elements.get(s)};
const context=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,console,rows,conceptData,debateData});
vm.runInContext(app,context);const e=x=>vm.runInContext(x,context);
e('works=rows;concepts=conceptData;polemics=debateData');
for(const lang of ['sr','en']){
 e('en='+(lang==='en')+';route="o";category="";query="";indexPage()');
 const html=el('main').innerHTML;
 assert(html.includes('class="project-description"'));
 assert(html.includes(lang==='en'?'initiated by three students':'koji su započela tri studenta'));
 assert(html.includes(lang==='en'?'>Concepts</a>':'>Pojmovi</a>'));assert(html.includes(lang==='en'?'>Debates</a>':'>Polemike</a>'));
 assert(html.includes(lang==='en'?'chronological view':'hronološki prikaz dela'));assert(html.includes('data-project-split="true"'));assert(html.includes('class="word project-footnote"'));assert(!html.includes('href="#delo/T001/en"'));assert(!html.includes('href="#delo/T001/split"'));assert(html.indexOf('class="project-data"')<html.indexOf('class="project-design design-card"'));for(const target of ['#dela','#pojmovi','#polemike','#kategorije','#dela/chronology'])assert(html.includes('href="'+target+'"'));
 assert(!html.includes(lang==='en'?'Theoria is a digital reading room':'Theoria je digitalna čitaonica'));
 const demoMarkup=html.split('class="project-tip-paragraph">')[1].split('</span>')[0];
 assert.equal((demoMarkup.match(/class="project-tip-label"/g)||[]).length,2);
 assert(demoMarkup.includes(lang==='en'?'will appear at the top':'na vrhu će stajati'));
 assert(!demoMarkup.includes('stajaće'));

 for(const route of ['pojmovi','polemike']){
  e('route='+JSON.stringify(route)+';category="";indexPage()');assert(el('main').innerHTML.includes('id="category"'));
  const available=JSON.parse(e('JSON.stringify(categoryGroups(indexEvidenceWorks()).flatMap(g=>[g.id,...g.children]))'));
  const optionValues=[...el('main').innerHTML.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(optionValues)].sort(),[...new Set(available)].sort());
  const all=route==='pojmovi'?conceptData:debateData;
  const prefix=route==='pojmovi'?'#pojam/':'#polemika/';
  assert.equal((el('.list').innerHTML.match(new RegExp(prefix,'g'))||[]).length,all.length);
  for(const category of ['@filologija','@folklor','@drustvo','Philology and folklore']){
   e('category='+JSON.stringify(category)+';listing()');
   const ids=new Set(JSON.parse(e('JSON.stringify(categoryWorks(category).map(w=>w.id))')));
   const expected=all.filter(x=>(route==='pojmovi'?x.evidence:x.sides.flatMap(s=>s.evidence)).some(q=>ids.has(q.work_id)));
   const list=el('.list').innerHTML;
   assert.equal((list.match(new RegExp(prefix,'g'))||[]).length,expected.length,route+' '+category);
   for(const item of expected)assert(list.includes(prefix+encodeURIComponent(item.id)));
  }
 }
}
e('en=false;srScript="Cyrl";route="o";aboutSplit=true;indexPage()');const split=el('main').innerHTML;
assert(split.includes('class="project-description project-parallel"'));assert(split.includes('<section lang="sr-Cyrl">'));assert(split.includes('<section lang="en">'));assert(split.includes('data-project-split="false"'));assert(split.includes('Овако изгледа фуснота у тексту.'));assert(split.includes('This is what a footnote looks like'));
e('aboutSplit=false;indexPage()');assert(!el('main').innerHTML.includes('class="project-description project-parallel"'));
console.log('Owner-supplied project description in both languages and evidence-based category filters for concepts and debates passed.');
