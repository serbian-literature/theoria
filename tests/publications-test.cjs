const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const registry=JSON.parse(fs.readFileSync('corpus/authors.json'));
const pubData=JSON.parse(fs.readFileSync('corpus/publications.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:''});return elements.get(s)};
const document={querySelector:el,addEventListener(){},documentElement:{}};
const c=vm.createContext({document,window:{addEventListener(){}},location:{hash:'#dela'},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,fetch:async()=>({ok:true,text:async()=>''}),console,rows,registry,pubData});
vm.runInContext(app,c);
const e=x=>vm.runInContext(x,c);
e('works=rows;authorProfiles=registry;publications=pubData');
assert.equal(new Set(rows.map(w=>w.id)).size,rows.length);
assert.equal(new Set(pubData.map(p=>p.id)).size,pubData.length);
const allAuthors=new Set(rows.map(w=>w.author_latn||w.author_sr));
const distinct=new Set();
for(const p of pubData){
 assert(allAuthors.has(p.author));
 assert(p.title_sr&&p.title_en&&p.edition&&p.source_url);
 assert.equal(new URL(p.source_url).protocol,'https:');
 assert(e('validPublication('+JSON.stringify(p)+')'));
 const ids=p.sections.flatMap(v=>v.work_ids);assert(ids.length>0);
 assert.equal(ids.length,new Set(ids).size,p.id);
 for(const s of p.sections){
  assert.equal(new URL(s.source_url).protocol,'https:');
  for(const id of s.work_ids){
   const w=rows.find(w=>w.id===id); assert(w,id);assert.equal(w.author_latn||w.author_sr,p.author);distinct.add(id);
  }
 }
}
for(const lang of ['sr','en']){
 e('en='+(lang==='en'));
 for(const name of allAuthors){
  e('route="pisac";key='+JSON.stringify(name)+';indexPage()');
  const html=el('main').innerHTML,groups=pubData.filter(p=>p.author===name),expected=rows.filter(w=>(w.author_latn||w.author_sr)===name);
  assert(html.includes('class="author-biography"'),name);
  assert.equal((html.match(/class="publication-card"/g)||[]).length,groups.length,name);
  for(const p of groups){
   assert(html.includes('#publikacija/'+p.id),p.id);
   assert(html.indexOf('#publikacija/'+p.id)<html.indexOf('<h2>'+ (lang==='en'?'Works':'Dela')+' ('),p.id);
  }
  for(const w of expected)assert(html.includes('#delo/'+w.id),w.id);
 }
 for(const p of pubData){
  e('route="publikacija";key='+JSON.stringify(p.id)+';indexPage()');
  const html=el('main').innerHTML;
  const ids=p.sections.flatMap(v=>v.work_ids);
  assert(html.includes(e('esc('+JSON.stringify(p['title_'+lang])+')')));
  assert(html.includes(lang==='en'?'in Theoria':'u zbirci Theoria'));
  assert(html.includes('#pisac/'+encodeURIComponent(p.author)));
  if(p.posthumous)assert(html.includes(lang==='en'?'Posthumous edition':'Posthumno izdanje'));
  const found=[...html.matchAll(/href="#delo\/(T\d+)"/g)].map(m=>m[1]);
  assert.deepEqual(found,ids,p.id);
  for(const s of p.sections)if(s['label_'+lang])assert(html.includes(e('esc(yearPunctuation('+JSON.stringify(s['label_'+lang])+'))')));
 }
}
assert(e('publicationWorks({author:"Jovan Skerlić",sections:[{work_ids:["T158","T034","T034","T999"]}]}).map(w=>w.id).join(",")')==='T034');
assert(!e('validPublication({id:"malicious",author:"Jovan Skerlić",title_sr:"X",title_en:"X",source_url:"javascript:alert(1)",sections:[{work_ids:["T034"]}]})'));
e('route="publikacija";key="non-existent";indexPage()');assert(el('main').innerHTML.includes('Publication not found'));
console.log('Publication hierarchy: '+pubData.length+' groups, '+distinct.size+' distinct catalogue works; all author pages, group links, source-verified memberships, translations, empty and invalid route tested.');
