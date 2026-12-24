const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const registry=JSON.parse(fs.readFileSync('corpus/authors.json'));
const catalogue=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const nodes=new Map(),el=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return nodes.get(s)};
const ctx=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,console,registry,catalogue});
vm.runInContext(app,ctx);
const e=x=>vm.runInContext(x,ctx);e('works=catalogue;authorProfiles=registry');
let total=0;
for(const p of registry){
 for(const [lang,script]of [['sr','Cyrl'],['sr','Latn'],['en','Latn']]){
  const b=p['biography_'+lang];assert(b.text&&b.source_url&&b.license&&b.license_url&&b.contributors_url);
  const paras=b.text.trim().split(/\n\s*\n/);assert(paras.length===2,p.author+' '+lang);
  assert(paras.every(q=>q.split(/\s+/).length>=15&&!q.endsWith(':')));
  e('en='+(lang==='en')+';srScript='+JSON.stringify(script)+';route="pisac";key='+JSON.stringify(p.author)+';indexPage()');
  const h=el('main').innerHTML,part=h.split('class="biography-text"')[1].split('</div>')[0];
  assert.equal((part.match(/<p>/g)||[]).length,2,p.author+' '+lang+' rendered biography');
  for(const q of paras)assert(part.includes(e('esc('+JSON.stringify(q)+')')),p.author+' '+lang+' source paragraph changed');
  assert(h.includes(e('safeUrl('+JSON.stringify(b.source_url)+')')));
  total++;
 }
}
assert.equal(total,registry.length*3);console.log(registry.length+' profiles × 3 interface modes; exactly two source-exact biography paragraphs and provenance verified.');
