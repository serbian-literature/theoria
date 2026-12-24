const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const css=fs.readFileSync('style.css','utf8');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json','utf8'));
const elements=new Map();
const el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return elements.get(s)};
const context=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:k=>k==='theoria-language'?JSON.stringify('sr-Latn'):null},URL,console,rows});vm.runInContext(app,context);
const e=x=>vm.runInContext(x,context);
for(const lang of ['sr','en']){
 e('works=rows;route="dela";en='+(lang==='en')+';renderHeader();home()');
 const h=el('main').innerHTML,foot=el('footer').innerHTML;
 assert(h.includes('art/design/zica.jpg'));assert(h.includes('class="hero-painting"'));
 assert(h.includes('width="1440" height="847"'));assert(h.includes(lang==='sr'?'Slikarstvo u dizajnu':'Art in the design'));
 assert.equal((foot.match(/https:\/\/commons.wikimedia.org\/wiki\/File:/g)||[]).length,0);
 assert(e('designArtworkCredits()').includes('https://commons.wikimedia.org/wiki/File:'));
 assert.equal((el('.grid').innerHTML.match(/href="#delo\//g)||[]).length,200);
}
const paths=[...new Set(Array.from(css.matchAll(/url\("?(art\/design\/[^")]+)"?\)/g),m=>m[1]).concat('art/design/zica.jpg'))];
for(const path of paths) assert(fs.statSync(path).size>1000,path);
assert.equal(paths.length,6);
assert(css.includes('text-decoration:underline dotted')&&css.includes('text-decoration:none!important'));
assert(css.includes('main:has(.reader .parallel)::before'));
assert(css.includes('@media(max-width:610px)'));
console.log('All '+paths.length+' historical design assets exist; bilingual primary artwork and About-only credits, preserved 200 works, link styling, annotation rule, clear parallel-reading rule, mobile CSS present.');
