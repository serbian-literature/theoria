const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const art=JSON.parse(fs.readFileSync('art/design/gallery.json','utf8'));
const elements=new Map(), storage=new Map();
const el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return elements.get(s)};
const context=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URL,console,art});
vm.runInContext(app,context); const run=x=>vm.runInContext(x,context);
assert(art.length>=30,art.length);
const ids=art.map(a=>a.id);assert.equal(new Set(ids).size,art.length);
assert(art.every(a=>['Public domain','CC BY-SA 4.0','CC BY 4.0'].includes(a.license)&&a.source_url.startsWith('https://commons.wikimedia.org/wiki/File:')));
assert(new Set(art.map(a=>a.artist)).size>=5);
assert(run('art.every(validArt)'));
run('designArt=art;chosenArt=selectArtwork(art)');
const seen=new Set([run('chosenArt.id')]);
for(let i=1;i<art.length;i++){let id=run('selectArtwork(art).id');assert(!seen.has(id));seen.add(id);}
const prev=JSON.parse(storage.get('theoria-art-last'));assert.notEqual(run('selectArtwork(art).id'),prev);
const stable=run('chosenArt.id');const image=run('homepageArtwork()');run("en=true;srScript='Latn';");
assert.equal(run('chosenArt.id'),stable);assert(run('homepageArtwork()').includes(art.find(x=>x.id===stable).path));
assert(image.includes('class="hero-painting"')&&image.includes('href="#o/design"'));
run('renderHeader()');assert(!el('footer').innerHTML.includes('commons.wikimedia.org/wiki/File:'));
const about=run('designArtworkCredits()');for(const a of art)assert(about.includes(a.source_url.replace(/&/g,'&amp;')),a.id);
assert(about.includes('Paintings'));run("en=false;srScript='Cyrl'");assert(run('designArtworkCredits()').includes('Сликарство'));
console.log(art.length+' source-linked historical paintings, '+new Set(art.map(a=>a.artist)).size+' artists, full-cycle nonrepeating rotation, language stability and Design-section caption, About credits verified.');
run('chosenArt=selectArtwork(art.filter(landscapeArt));pageArt.clear()');
assert(run('landscapeArt(chosenArt)'));
const footers=new Set();
for(const route of ['dela','pisci','kategorije','pojmovi','polemike','o','sacuvano']){
 run('route='+JSON.stringify(route)+';key="";renderHeader()');
 const html=el('footer').innerHTML, matches=[...html.matchAll(/<img src="([^"]+)"/g)];
 assert.equal(matches.length,1);assert(!footers.has(matches[0][1]));footers.add(matches[0][1]);assert.notEqual(matches[0][1],run('chosenArt.path'));
 assert(html.includes('Теоријска дела српске књижевности'));
}
console.log('Landscape hero, source caption, one distinct artwork on each main page verified.');
// Each artwork's title, artist and institution remain in one unbreakable entry.
run("en=true");
const credits=run('designArtworkCredits()');
const entries=[...credits.matchAll(/<article class="art-credit-entry">([\s\S]*?)<\/article>/g)].map(m=>m[1]);
assert.equal(entries.length,art.length);
for(const a of art){
 const result=entries.find(e=>e.includes(a.source_url.replace(/&/g,'&amp;')));
 assert(result&&result.includes(a.artist)&&result.includes('art-credit-artist'),a.id);
}
assert(fs.readFileSync('style.css','utf8').includes('.design-art-grid .art-credit-entry{display:block;break-inside:avoid-column'));
