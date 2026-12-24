const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const {measure,build}=require('../scripts/build_corpus_stats.cjs');
const stats=JSON.parse(fs.readFileSync('corpus/statistics.json'));
const works=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const external=JSON.parse(fs.readFileSync('corpus/external-works.json'));
assert.deepEqual(measure('Naslov\n\nOvo je prva rečenica. Druga!\n\nTreća?'),{words:7,paragraphs:3,sentences:3});
assert.deepEqual(build(),stats,'all statistics must match active reading file hashes and bytes');
const totals=stats.reduce((sum,s)=>({words:sum.words+s.words,paragraphs:sum.paragraphs+s.paragraphs,sentences:sum.sentences+s.sentences}),{words:0,paragraphs:0,sentences:0});
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:''});return elements.get(s)};
const ctx=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},location:{hash:'#dela'},localStorage:{getItem:()=>null},URL,console,worksFixture:works,external,stats});
vm.runInContext(app,ctx);const e=x=>vm.runInContext(x,ctx);e('works=worksFixture;externalWorks=external;corpusStatistics=stats');
assert.deepEqual(JSON.parse(e('JSON.stringify(corpusTotals())')),totals);
for(const [lang,script,label] of [[false,'Cyrl','Збирка у бројкама'],[false,'Latn','Zbirka u brojkama'],[true,'Latn','Collection at a glance']]){
 e('en='+lang+';srScript='+JSON.stringify(script)+';route="dela";home()');const html=el('main').innerHTML;
 assert(html.includes(label));assert.equal((html.match(/class="corpus-stat-card"/g)||[]).length,5);
 assert(html.indexOf('class="hero"')<html.indexOf('class="wrap corpus-summary"'));
 assert(html.indexOf('class="wrap corpus-summary"')<html.indexOf('class="wrap section"'));
 const locale=lang?'en-US':'sr-'+script;
 for(const n of [works.length+external.length,new Set([...works.map(w=>w.author_latn),...external.map(w=>w.author_latn)]).size,totals.words,totals.paragraphs,totals.sentences])assert(html.includes(new Intl.NumberFormat(locale).format(n)));
 assert(!html.includes('class="hero-stat"'));
}
e('corpusStatistics=stats.slice(1)');assert.equal(e('corpusTotals()'),null);
e('route="sacuvano";home()');assert(!el('main').innerHTML.includes('corpus-summary'));
const style=fs.readFileSync('style.css','utf8');assert(style.includes('.brand{font-family:var(--display)'));assert(style.includes('.hero h1.theoria-wordmark{font-family:var(--display)'));
console.log('Corpus statistics, text hashes, bilingual layout, stale-data guard and shared title font verified',totals);
