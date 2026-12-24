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
 assert(h.includes('art/typography/theoria-wordmark.png'));assert(h.includes('art/typography/theoria-tagline-'+mode+'.png'));
 assert(h.includes('class="visually-hidden">THEORIA'));
 e('route="o";indexPage()');
 const about=el('main').innerHTML;
 assert(about.includes('class="project-design"'));assert(about.includes('Lovely Sofia BG'));assert(about.includes('Resavska BG'));
 assert(about.includes('https://tipometar.org/aktuelno/akcija!/LicencaLat.html'));
 assert(about.includes('xn--80aawcaaawel9a5e7n.xn--90a3ac'));
 assert(about.includes(lang?'Design':script==='Cyrl'?'Дизајн':'Dizajn'));
}
for(const p of ['theoria-wordmark.png','theoria-tagline-cyr.png','theoria-tagline-lat.png','theoria-tagline-en.png'])assert(fs.statSync('art/typography/'+p).size>1000);
assert(css.includes('local("Lovely Sofia BG")')&&css.includes('local("Resavska BG")'));
assert(!/url\([^)]*\.(woff2?|otf|ttf)/i.test(css),'Unauthorised downloadable font program referenced');
console.log('Authentic typeset wordmark and all 3 taglines; local fonts and bilingual design credits passed.');
