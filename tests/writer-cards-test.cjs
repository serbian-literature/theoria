const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const corpus=fs.existsSync('corpus/catalogue.json')?'corpus':'../../current37/corpus';
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const rows=JSON.parse(fs.readFileSync(path.join(corpus,'catalogue.json')));
const extPath=path.join(corpus,'external-works.json');const ext=fs.existsSync(extPath)?JSON.parse(fs.readFileSync(extPath)):[];const names=[...new Set([...rows.map(w=>w.author_latn||w.author_sr),...ext.map(w=>w.author_latn)])];
const authorDataPath=process.env.THEORIA_AUTHOR_REGISTRY||path.join(corpus,'authors.json');
const actual=fs.existsSync(authorDataPath);
const registry=actual?JSON.parse(fs.readFileSync(authorDataPath)):[
 {author:'Vuk Stefanović Karadžić',birth:'1787',death:'1864',portrait_path:'art/authors/vuk.jpg',portrait_source_url:'https://example.org/history',portrait_credit:'Historical portrait',portrait_license:'Public domain',lifespan_source_url:'https://example.org/writer'},
 {author:'Dositej Obradović',birth:'oko 1740',death:'1811',portrait_path:null,portrait_source_url:null,portrait_credit:null,portrait_license:null,lifespan_source_url:null}
];
const main={innerHTML:''},els=new Map(),el=s=>{if(!els.has(s))els.set(s,{innerHTML:'',textContent:'',value:''});return els.get(s)};
const document={querySelector:s=>s==='main'?main:el(s),addEventListener(){},documentElement:{}};
const c=vm.createContext({document,window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,fetch:async()=>({ok:true,text:async()=>''}),console,rows,registry,ext});
vm.runInContext(app,c);const run=expression=>vm.runInContext(expression,c);
run('works=rows;authorProfiles=registry;externalWorks=ext');
for(const lang of ['sr','en']){
 run('en='+(lang==='en')+';route="pisci";query="";indexPage()');
 assert.equal((el('.list').innerHTML.match(/class="writer-card"/g)||[]).length,names.length);
 assert(el('.list').innerHTML.includes('class="writer-grid"'));
 for(const name of names)assert(el('.list').innerHTML.includes('#pisac/'+encodeURIComponent(name)));
 run('query="Вук Стефановић Караџић";listing()');
 assert.equal(el('.count').textContent,'(1)');
 assert(el('.list').innerHTML.includes('Vuk Stefanović Karadžić'));
 const data=registry.find(p=>p.author==='Vuk Stefanović Karadžić');
 if(data?.portrait_path){
  assert(el('.list').innerHTML.includes('src="'+data.portrait_path+'"'));
  assert(el('.list').innerHTML.includes('alt="'+(lang==='en'?'Portrait of ':'Portret: ')+'Vuk Stefanović Karadžić"'));
 }
 if(data?.birth&&data?.death)assert(el('.list').innerHTML.includes(run('lifetime("Vuk Stefanović Karadžić")')));
 run('route="pisac";key="Vuk Stefanović Karadžić";query="";indexPage()');
 assert(main.innerHTML.includes('author-profile-header'));
 assert(main.innerHTML.includes('writer-work-grid'));
 assert(main.innerHTML.indexOf('writer-references')<main.innerHTML.indexOf('writer-work-grid'));
 assert(main.innerHTML.indexOf('writer-work-grid')<main.innerHTML.indexOf(lang==='en'?'<h2>Concepts':'<h2>Pojmovi'));
 assert(main.innerHTML.includes('class="card"'));
 assert(main.innerHTML.includes(lang==='en'?'Concepts':'Pojmovi'));
 assert(main.innerHTML.includes(lang==='en'?'Debates':'Polemike'));
 assert(main.innerHTML.includes(lang==='en'?'Categories':'Kategorije'));
 assert(main.innerHTML.includes('#delo/'));
 if(data?.portrait_path){
  assert(main.innerHTML.includes('portrait-credit'));
  assert(main.innerHTML.includes(new URL(data.portrait_source_url).hostname));
 }
 if(data?.lifespan_source_url)assert(main.innerHTML.includes(new URL(data.lifespan_source_url).hostname));
}
assert.equal(run('portraitPath({portrait_path:"art/authors/../bad.jpg",portrait_source_url:"https://example.org",portrait_license:"PD"})'),'');
assert.equal(run('portraitPath({portrait_path:"https://example.org/p.jpg",portrait_source_url:"https://example.org",portrait_license:"PD"})'),'');
assert.equal(run('portraitPath({portrait_path:"art/authors/good.jpg",portrait_source_url:"javascript:alert(1)",portrait_license:"PD"})'),'');
assert(run('portraitMarkup("Ime Prezime",null)').includes('portrait-placeholder'));
assert(!run('portraitMarkup("Ime Prezime",null)').includes('<img'));
if(actual){
 assert.equal(new Set(registry.map(p=>p.author)).size,registry.length);
 assert.deepEqual(new Set(registry.map(p=>p.author)),new Set(names));
 for(const name of ['Isidora Sekulić','Bogdan Gavrilović']){
  const p=registry.find(p=>p.author===name);assert(p?.portrait_path&&fs.existsSync(p.portrait_path));
  assert(run('writerCard('+JSON.stringify(name)+')').includes('src="'+p.portrait_path+'"'));
 }
 const images=registry.filter(p=>p.portrait_path);
 for(const p of images){
  assert.equal(run('portraitPath('+JSON.stringify(p)+')'),p.portrait_path);
  assert(fs.existsSync(path.join(path.dirname(corpus),p.portrait_path)),p.portrait_path+' missing');
  assert(p.portrait_credit&&p.portrait_source_url);
 }
 console.log(`Writer cards: ${names.length} authors; ${images.length} credited local portraits; verified real registry, bilingual detail links, Cyrillic search and secure fallback.`);
}else console.log(`Writer cards: ${names.length} authors, bilingual labels, Cyrillic search and secure fallback verified using fixture registry.`);
