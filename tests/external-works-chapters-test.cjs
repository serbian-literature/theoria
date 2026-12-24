const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8').replace(/\nstart\(\);\s*$/,'\n');
const rows=JSON.parse(fs.readFileSync('corpus/catalogue.json')),pubs=JSON.parse(fs.readFileSync('corpus/publications.json')),ext=JSON.parse(fs.readFileSync('corpus/external-works.json'));
const elements=new Map(),el=s=>{if(!elements.has(s))elements.set(s,{innerHTML:'',textContent:'',className:'',value:''});return elements.get(s)};
const c=vm.createContext({document:{querySelector:el,addEventListener(){},documentElement:{}},window:{addEventListener(){}},location:{hash:'#o'},localStorage:{getItem:()=>null},URL,console,rows,pubs,ext});
vm.runInContext(app,c);const e=x=>vm.runInContext(x,c);
e('works=rows;publications=pubs;externalWorks=ext;srScript="Latn"');
assert.equal(e('externalWorkCount()'),ext.length);assert.equal(new Set(ext.map(x=>x.id)).size,ext.length);
assert(e('externalWorkListing("Isidora Sekulić")').includes('Beogradski stil'));
assert(e('externalAuthorIndex()').includes('#o/katalog'));assert(e('authors().includes("Slobodan Jovanović")'));assert(e('writerCard("Slobodan Jovanović")').includes('#pisac/Slobodan%20Jovanovi%C4%87'));
for(const lang of [false,true]){e('en='+lang+';route="o";key="";indexPage()');const html=el('main').innerHTML;
assert(html.includes((lang?'Works: ':'Dela: ')+(rows.length+ext.length)));assert(html.includes((lang?'Translations: ':'Prevodi: ')+rows.filter(w=>w.translation_status==='complete'&&w.en_path).length));
const chapter=e('chapterParent(byId("T250"),true)');assert(chapter.includes(lang?'Chapter 14 of':'14. poglavlje dela'));assert(chapter.includes('#publikacija/dositej-sobranije'));assert(e('workCard(byId("T250"))').includes(lang?'Collection of Various Moral':'Sobranije raznih'));
}
assert.equal(e('Object.keys(chapterNumbers).length'),12);console.log('External verified-link counts and chapter parent names pass in Serbian and English.');
e('en=false;srScript="Cyrl"');assert(e('pane("sr",byId("T250"))').includes('Собраније разних'));assert(e('pane("en",byId("T250"))').includes('Chapter 14 of'));
assert(e('facsimileToolbar(byId("T244"))').includes('digital.bms.rs/ebiblioteka/publications/view/756'));assert(e('facsimileToolbar(byId("T244"))').includes('Дигитални извор (препис)'));assert(!e('facsimileToolbar({source_url:"https://example.org/text"})').includes('није повезан'));
assert(rows.some(w=>w.id==="T295"&&w.translation_status==="abridged"));assert(!ext.some(w=>w.id==="nikola-tesla-my-inventions"));
for(const h of ['Глава четрнаеста','Chapter Fourteen','IV. РЕАЛИЗАМ','Предговор'])assert(e('isChapterHeading('+JSON.stringify(h)+')'),h);
assert(e('isChapterHeading("On Illustrious Women","Chapter Fourteen")'));
assert(!e('isChapterHeading("This is a sentence, not a heading.")'));
assert(fs.readFileSync('style.css','utf8').includes('.passage.chapter-heading{font-weight:700'));
c.profiles=JSON.parse(fs.readFileSync('corpus/authors.json'));e('authorProfiles=profiles;srScript="Cyrl";en=false');
for(const p of c.profiles.filter(p=>/^PD$|^CC0/i.test(p.portrait_license)))assert(!e('authorImageCredit('+JSON.stringify(p)+')').includes('Јавно власништво'),p.author);

e('route="pisac";key="Isidora Sekulić";indexPage()');assert(el('main').innerHTML.includes('Beogradski stil')||el('main').innerHTML.includes('Београдски стил'));
e('en=false;srScript="Latn";route="dela";workView="other";query="";home()');
assert(el('main').innerHTML.includes('data-work-view="other"'));assert(el('main').innerHTML.includes('Ostalo'));
assert(el('.grid').innerHTML.includes('other-catalogue-note'));assert(el('.grid').innerHTML.includes('Slobodan Jovanović'));assert(el('.grid').innerHTML.includes('Za pojedina dela nije utvrđeno'));
for(const [lang,script,phrase] of [[false,'Latn','dozvolu za njihovo objavljivanje'],[false,'Cyrl','дозволу за њихово објављивање'],[true,'Latn','permission to republish']]){
 e('en='+lang+';srScript='+JSON.stringify(script)+';route="dela";workView="other";home()');
 const note=el('.grid').innerHTML.match(/<p class="other-catalogue-note">([^<]+)<[/]p>/)[1];
 assert(note.includes(phrase),note); assert(!/prevod|превод|translation/i.test(note),note);
}
e('en=false;srScript="Latn"');
e('route="pisci";key="";indexPage()');assert(!el('main').innerHTML.includes('external-author-index'));
e('route="o";key="";indexPage()');assert(el('main').innerHTML.includes('Napomena iz teksta'));assert(el('main').innerHTML.includes('Napomena prevodioca'));assert(el('main').innerHTML.includes('Svi prevodi su mašinski'));
