const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const conceptData=JSON.parse(fs.readFileSync('corpus/concepts.json'));
const debateData=JSON.parse(fs.readFileSync('corpus/polemics.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const main={innerHTML:''},els=new Map();
const el=s=>{if(!els.has(s))els.set(s,{innerHTML:'',textContent:'',value:'',classList:{remove(){},toggle(){}}});return els.get(s)};
const document={querySelector:s=>s==='main'?main:el(s),addEventListener(){},documentElement:{}};
const c=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,console,rows,conceptData,debateData});
vm.runInContext(app,c);
const evalUI=e=>vm.runInContext(e,c);
evalUI('works=rows;concepts=conceptData;polemics=debateData');
let n=0,beforeCount=0,afterCount=0;
for(const [index,items] of [['concept',conceptData],['debate',debateData]]){
 for(const item of items){
  if(index==='concept'){
   assert(!Object.hasOwn(item,'description_sr')&&!Object.hasOwn(item,'description_en'));
  }
  const ev=index==='concept'?item.evidence:item.sides.flatMap(s=>s.evidence);
  for(const e of ev){
   assert(!Object.hasOwn(e,'context_sr')&&!Object.hasOwn(e,'context_en'));
   const work=rows.find(x=>x.id===e.work_id);assert(work);
   for(const lang of ['sr','en']){
    const file=lang==='sr'?(work.sr_reading_path||work.sr_path):work.en_path;
    const quote=e['quote_'+lang];assert(quote);
    const text=fs.readFileSync(file,'utf8');
    assert(text.includes(quote),item.id+' '+e.work_id+' '+lang+' missing source quote');
    const html=evalUI('en='+JSON.stringify(lang==='en')+';evidenceCard('+JSON.stringify(e)+')');
    const display=(e['omitted_before_'+lang]?'... ':'')+quote+(e['omitted_after_'+lang]?' ...':'');
    assert(html.includes('<blockquote lang="'+lang+'">'+evalUI('esc('+JSON.stringify(display)+')')+'</blockquote>'));
    assert(!html.includes('evidence-context'));
    assert(html.includes('#delo/'+e.work_id));
    if(e['omitted_before_'+lang])beforeCount++;
    if(e['omitted_after_'+lang])afterCount++;
    n++;
   }
  }
 }
}
assert(n>=136&&beforeCount>0&&afterCount>0);
for(const lang of ['sr','en']){
 evalUI('en='+JSON.stringify(lang==='en')+';route="pojmovi";query="";indexPage()');
 assert(!main.innerHTML.includes('class="desc"'));assert(el('.list').innerHTML.includes('#pojam/'));
 for(const item of conceptData){
  evalUI('route="pojam";key='+JSON.stringify(item.id)+';indexPage()');
  assert(!main.innerHTML.includes('class="desc"'));assert(!main.innerHTML.includes('evidence-context'));
  assert.equal((main.innerHTML.match(/<blockquote/g)||[]).length,item.evidence.length);
 }
 for(const id of ['realizam-stvaralastvo','nauka-i-poezija']){
  evalUI('route="polemika";key='+JSON.stringify(id)+';indexPage()');
  assert(!main.innerHTML.includes(lang==='sr'?'Uporedno sučeljavanje':'Comparative contrast'));
  assert(debateData.find(p=>p.id===id).description_sr);
 }
}
console.log(n+' source-exact Serbian/English excerpts; '+beforeCount+' leading and '+afterCount+' trailing omission flags; quotes-only concepts and debate distinctions passed.');
