const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n'),css=fs.readFileSync('style.css','utf8');
const data=JSON.parse(fs.readFileSync('corpus/catalogue.json')),conceptData=JSON.parse(fs.readFileSync('corpus/concepts.json')),debateData=JSON.parse(fs.readFileSync('corpus/polemics.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',value:'',className:'',classList:{remove(){},toggle(){}}});return elements.get(s)};
const c=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,console,data,conceptData,debateData});
vm.runInContext(app,c);const e=x=>vm.runInContext(x,c);e('works=data;concepts=conceptData;polemics=debateData');
for(const mode of ['Cyrl','Latn','en']) {
 e('en='+String(mode==='en')+';srScript='+JSON.stringify(mode==='en'?'Latn':mode)+';route="pojmovi";query="";category="";indexPage()');
 assert(el('main').innerHTML.includes('intellectual-index concept-index'));
 assert.equal((el('.list').innerHTML.match(/class="item concept-card"/g)||[]).length,conceptData.length);
 assert(el('.list').innerHTML.includes('concept-grid'));
 e('route="polemike";indexPage()');
 assert(el('main').innerHTML.includes('intellectual-index debate-index'));
 assert.equal((el('.list').innerHTML.match(/class="item debate-item"/g)||[]).length,debateData.length);
 assert(el('.list').innerHTML.includes('debate-grid')&&el('.list').innerHTML.includes('claim-label'));
 assert(!/class="claim-label">(?:Stav|Position|Став) [12]/.test(el('.list').innerHTML));
 for(const item of debateData)for(const side of item.sides)assert(el('.list').innerHTML.includes(e('esc(sideAuthorNames('+JSON.stringify(side)+'))')));
 for(const item of conceptData){e('route="pojam";key='+JSON.stringify(item.id)+';indexPage()');assert(el('main').innerHTML.includes('intellectual-index concept-index'));assert.equal((el('main').innerHTML.match(/<blockquote /g)||[]).length,item.evidence.length);}
}
assert(css.includes('.concept-grid{grid-template-columns:repeat(3')&&css.includes('.debate-grid{grid-template-columns:repeat(2')&&css.includes('minmax(min(100%,460px),1fr)'));
console.log('Concept and debate cards, responsive layout classes, exact quote evidence, all three interface modes passed.');
