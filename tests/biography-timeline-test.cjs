const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const profiles=JSON.parse(fs.readFileSync('corpus/authors.json'));
const external=JSON.parse(fs.readFileSync('corpus/external-works.json'));
const events=JSON.parse(fs.readFileSync('corpus/historical-events.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:''});return elements.get(s)};
const document={querySelector:el,addEventListener(){},documentElement:{}};
const c=vm.createContext({document,window:{addEventListener(){}},location:{hash:'#dela'},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,fetch:async()=>({ok:true,text:async()=>''}),console,rows,profiles,events,external});vm.runInContext(app,c);const e=x=>vm.runInContext(x,c);
e('works=rows;authorProfiles=profiles;externalWorks=external;historicalEvents=events;workView="timeline"');
const years=new Set(rows.map(r=>r.chronology_year).filter(Number.isInteger));
assert.equal(events.length,2*years.size);assert.deepEqual(new Set(events.map(r=>r.year)),years);
for(const year of years)assert.deepEqual(events.filter(e=>e.year===year).map(e=>e.scope).sort(),['sr','world']);
for(const event of events){assert(event.event_sr&&event.event_en&&event.source_url);assert.equal(new URL(event.source_url).protocol,'https:')}
for(const lang of ['sr','en']){
 e('en='+(lang==='en')+';route="dela";home()');
 const grid=el('.grid').innerHTML;assert.equal((grid.match(/class="timeline-history"/g)||[]).length,2*years.size);
 for(const event of events){assert(grid.includes(e('esc('+JSON.stringify(event['event_'+lang])+')')));assert(grid.includes(e('safeUrl('+JSON.stringify(event.source_url)+')')))}
 assert(!/<div class="timeline-marker"><h3>\d+<\/h3><span>/.test(grid));
 for(const p of profiles){
  e('route="pisac";key='+JSON.stringify(p.author)+';indexPage()');
  const html=el('main').innerHTML;
  assert(html.includes('class="author-biography"'),p.author);
  const chosen=p['biography_'+lang]||p['biography_'+(lang==='sr'?'en':'sr')];
  if(chosen?.text){assert(html.includes('class="biography-text"'));assert(html.includes(e('safeUrl('+JSON.stringify(chosen.source_url)+')')));assert(html.includes(e('esc('+JSON.stringify(chosen.license)+')')))}
  else assert(p.biography_links?.length||p.lifespan_source_url);
 }
}
assert(!app.includes('const biographies='));
assert.equal(e('historicalEventMarkup(1234)'),'');
console.log('Source-linked bios for all '+profiles.length+' writers, and bilingual history anchors for all '+years.size+' timeline years verified.');
