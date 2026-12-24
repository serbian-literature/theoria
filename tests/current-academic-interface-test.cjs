const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n'), rows=JSON.parse(fs.readFileSync('corpus/catalogue.json')),source=JSON.parse(fs.readFileSync('corpus/collection-sources.json')),events=JSON.parse(fs.readFileSync('corpus/historical-events.json'));
const nodes=new Map(),el=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',textContent:'',className:'',value:'',classList:{remove(){},toggle(){}}});return nodes.get(s)};
const ctx=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:()=>null},URL,console,rows,source,events});
vm.runInContext(app,ctx);const e=x=>vm.runInContext(x,ctx);e('works=rows;collectionSources=source;historicalEvents=events');
for(const mode of ['Cyrl','Latn','en']){
 e('en='+String(mode==='en')+';srScript='+JSON.stringify(mode==='en'?'Latn':mode));
 assert(e("translationTag(byId('T204'))").includes('translation-pending'));
 assert.equal(e("translationTag(byId('T001'))"),'');
 assert(e("workCard(byId('T204'))").includes('translation-pending'));
 assert(e("workCard(byId('T131'))").includes('badge ocr severe'));
 assert(e("workCard(byId('T033'))").includes('badge ocr severe'));
 assert(!e("workCard(byId('T005'))").includes('badge ocr severe'));
 assert(e("timelineCard(byId('T204'))").includes('translation-pending'));
 assert(e("workRow(byId('T204'))").includes('translation-pending'));
 assert(!e("workCard(byId('T280'))").includes('translation-pending'));
 assert(e("historicalEventMarkup(1857)").includes('art/icons/serbia.svg'));
 assert(!e("historicalEventMarkup(1857)").includes('🇷🇸'));
 assert(e("homepageArtwork()").includes('href="#o/design"'));assert(e("homepageArtwork()").includes('painting-byline'));
 assert(e("workCard(byId('T280'))").includes(e("workType(byId('T280'))")));assert(!e("workCard(byId('T280'))").includes(e("chronologyLabel(byId('T280'))")));
 assert(e("worksViewControls()").includes(mode==='en'?'List of works':mode==='Cyrl'?'Списак дела':'Spisak dela'));
 e('route="o";key="design";indexPage()');
 assert(el('main').innerHTML.includes('class="project-design design-card" id="design"'));
 assert(el('main').innerHTML.includes('class="collection-sources design-card"'));
 assert(el('main').innerHTML.includes('https://www.teorija.ikum.org.rs/lat/editions.php?id=15'));
 e('renderHeader()');assert(el('header').innerHTML.includes('href="#pretraga"'));
}
assert(fs.readFileSync('art/icons/serbia.svg','utf8').includes('viewBox="0 0 900 600"'));
console.log('Independent translation badges, actual SVG national flag, Design anchor, and source-linked corpus selection verified in all three interface modes.');
