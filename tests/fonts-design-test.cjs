const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const css=fs.readFileSync('style.css','utf8');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return elements.get(s)};
const context=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,console,rows});
vm.runInContext(app,context);const e=x=>vm.runInContext(x,context);e('works=rows');
for(const [mode,script,lang]of [['cyr','Cyrl',false],['lat','Latn',false],['en','Latn',true]]){
 e('en='+lang+';srScript='+JSON.stringify(script)+';route="dela";home()');
 const h=el('main').innerHTML;
 assert(h.includes('class="theoria-wordmark">'+(mode==='cyr'?'Теорија':'Theoria')+'</h1>'));
 assert(h.includes('class="hero-tagline"'));assert(!h.includes('art/typography/'));
 e('route="o";indexPage()');
 const about=el('main').innerHTML;
 assert(about.includes('class="project-design"'));assert(about.includes('Lobster'));assert(about.includes('Lora'));
 assert(about.includes('https://github.com/impallari/The-Lobster-Font'));
 assert(about.includes('https://github.com/cyrealtype/Lora-Cyrillic'));assert(about.includes('fonts/lobster-OFL.txt')&&about.includes('fonts/lora-OFL.txt'));
 assert(about.includes(lang?'Design':script==='Cyrl'?'Дизајн':'Dizajn'));
}
for(const p of ['Lobster-Regular.ttf','Lora-Variable.ttf','Lora-Italic-Variable.ttf','lobster-OFL.txt','lora-OFL.txt'])assert(fs.statSync('fonts/'+p).size>1000);
assert(css.includes('url("fonts/Lobster-Regular.ttf")')&&css.includes('url("fonts/Lora-Variable.ttf")')&&css.includes('url("fonts/Lora-Italic-Variable.ttf")'));
assert(!/Lovely Sofia BG|Resavska BG|Tipometar|art\/typography\//i.test(app+css),'Old restricted typography still referenced');
console.log('Open Lobster and Lora fonts, real TTF assets, SIL OFL, localized text and bilingual design credits passed.');
