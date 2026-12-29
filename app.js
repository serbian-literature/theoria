'use strict';

const $ = s => document.querySelector(s);
const main = $('main');

// Record links open independently of the catalogue/search view. Native links preserve
// keyboard activation and browser modifier/context-menu behaviour.
function recordRoute(hash){
 return String(hash||'').match(/^#(delo|pisac|publikacija|pojam|polemika|kategorija|pominjanja|spoljna-dela)\/([^/?#]+)/);
}
function shouldOpenRecordLink(a, currentHash=location.hash){
 if(!a||a.hasAttribute('download')||a.hasAttribute('target')||a.matches('.publication-back,[data-stay-in-tab]'))return false;
 const target=recordRoute(a.getAttribute('href'));
 if(!target)return false;
 const current=recordRoute(currentHash);
 // Keep same-work reader destinations (e.g. inline passage links) in the current reader.
 if(target[1]==='delo'&&current?.[1]==='delo'&&target[2]===current[2])return false;
 return true;
}
function prepareRecordLink(a){
 if(!a||!main.contains(a)||!shouldOpenRecordLink(a))return;
 a.target='_blank';
 a.relList.add('noopener');
}
function prepareRecordLinks(node){
 if(node?.nodeType!==1)return;
 if(node.matches('a[href]'))prepareRecordLink(node);
 node.querySelectorAll('a[href]').forEach(prepareRecordLink);
}
new MutationObserver(records=>{
 for(const mutation of records){
  if(mutation.type==='attributes')prepareRecordLink(mutation.target);
  else mutation.addedNodes.forEach(prepareRecordLinks);
 }
}).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
// Also prepare a link before default activation, including author/quote card proxies.
main.addEventListener('click',e=>prepareRecordLink(e.target.closest('a[href]')),true);
main.addEventListener('auxclick',e=>prepareRecordLink(e.target.closest('a[href]')),true);

const readStored = (k,fallback) => {try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}};
const store = (k,v) => {try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const requestedLanguage=new URLSearchParams(location.search).get('lang');
const storedLanguage=['sr-Cyrl','sr-Latn','en'].includes(requestedLanguage)?requestedLanguage:readStored('theoria-language','sr-Cyrl');
// The former "sr" preference had no script setting: migrate it to the new default.
let en=storedLanguage==='en';
let srScript=storedLanguage==='sr-Latn'?'Latn':'Cyrl';
let readerScript='auto';
const uiLang=()=>en?'en':'sr-'+srScript;
const srLang=()=> 'sr-'+srScript;
let marks = new Set(readStored('theoria-bookmarks',[]));
let works=[], externalWorks=[], concepts=[], polemics=[], authorProfiles=[], historicalEvents=[], publications=[], route='dela', key='', query='', category='', renderVersion=0, readerMode='sr';
let reversedWorks=false, categoryOrder=0;
const debateOpen=new Map([['stvarni',true],['pronadjene',true],['nedoslednosti',true]]);
const debateSections=[['stvarni','Stvarni sukobi','Documented exchanges'],['pronadjene','Pronađene polemike','Text-based comparisons'],['nedoslednosti','Nedoslednosti u stavu autora','Inconsistencies in an author’s position']];
function debateJump(id){const el=document.getElementById('polemike-'+id);if(!el)return;el.open=true;debateOpen.set(id,true);el.scrollIntoView({block:'start',behavior:'smooth'});el.querySelector('summary')?.focus({preventScroll:true})}
function debateToggle(id,markup){const row=debateSections.find(x=>x[0]===id);return '<details class="debate-section" id="polemike-'+id+'" data-debate-section="'+id+'"'+(debateOpen.get(id)?' open':'')+'><summary><h2>'+esc(t(row[1],row[2]))+'</h2></summary><div class="debate-section-content">'+markup+'</div></details>'}
function debateIntro(){return '<p class="debate-index-description">'+t('Deli se na: ','It is divided into: ')+debateSections.map(([id,sr,e],i)=>'<a href="#polemike/'+id+'" data-debate-jump="'+id+'">'+esc(t(i===0?'stvarne sukobe':sr[0].toLowerCase()+sr.slice(1),e[0].toLowerCase()+e.slice(1)))+'</a>').join(', ')+'.</p>'}
let translationFilter='',ocrFilter='';
let workView='grid',workSort='importance';
let lastDrawHash=null;
let aboutSplit=false,corpusStatistics=[],intraConflicts=[],pendingReaderAnchor=null;
const textCache=new Map();
// The section’s credited green Resnik painting is fixed across navigation and reloads.
let designArt=[],chosenArt=null;
const pageArt=new Map();
const fixedFooterArt={pojmovi:'predic-vesela-braca',polemike:'jovanovic-takovo'};
const reservedArtworkIds=new Set(Object.values(fixedFooterArt));
const landscapeArt=a=>Number(a.width)>Number(a.height)&&Number(a.height)>0;
const validArt=a=>a&&typeof a.id==='string'&&/^[a-z0-9-]+$/.test(a.id)&&typeof a.path==='string'&&/^art\/(?:design\/(?:gallery\/)?|authors\/)[a-z0-9-]+\.jpg$/.test(a.path)&&a.artist&&a.title_sr&&a.title_en&&a.year&&a.source_url;
const fallbackArt={id:'zica',path:'art/design/zica.jpg',artist:'Đorđe Krstić',title_sr:'Manastir Žiča',title_en:'Žiča Monastery',year:'1881',source_url:'https://commons.wikimedia.org/wiki/File:%C4%90or%C4%91e_Krsti%C4%87_-_Manastir_%C5%BDi%C4%8Da,_1881.jpg',license_url:'https://creativecommons.org/publicdomain/mark/1.0/',width:1440,height:847};
function selectArtwork(list,random=Math.random){
 const ids=[...new Set(list.map(a=>a.id))],previous=readStored('theoria-art-last',null),saved=readStored('theoria-art-bag',[]);
 let bag=Array.isArray(saved)?[...new Set(saved)].filter(id=>ids.includes(id)&&id!==previous):[];
 if(!bag.length){
  bag=ids.slice();
  for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
  if(bag.length>1&&bag[0]===previous)[bag[0],bag[1]]=[bag[1],bag[0]];
 }
 const id=bag.shift();store('theoria-art-bag',bag);store('theoria-art-last',id);
 return list.find(a=>a.id===id)||fallbackArt;
}
function artYear(a){if(a.year_sr)return t(a.year_sr,a.year_en);return en?String(a.year).replace(/^oko /i,'c. '):displaySr(yearPunctuation(String(a.year)))}
function footerArtwork(){
 const special=designArt.find(a=>a.id===fixedFooterArt[route]);
 const eligible=(designArt.length?designArt:[fallbackArt]).filter(a=>a.id!==chosenArt?.id&&!reservedArtworkIds.has(a.id));
 const sharp=eligible.filter(a=>landscapeArt(a)&&Number(a.width)>=1200&&Number(a.height)>=550);
 const pool=sharp.length>=8?sharp:eligible;
 const primary=['dela','pisci','kategorije','pretraga','o','sacuvano'];
 const top=primary.includes(route), page=top?route:route+'/'+key;
 const reserved=pool.slice(0,primary.length);
 if(top&&reserved[primary.indexOf(route)])pageArt.set(page,reserved[primary.indexOf(route)].id);
 if(!pageArt.has(page)){
  const taken=new Set(pageArt.values());
  const available=pool.filter(a=>!taken.has(a.id)&&!reserved.includes(a));
  const previous=[...pageArt.values()].at(-1);
  const choices=available.length?available:pool.filter(a=>a.id!==previous&&!reserved.includes(a));
  const chosen=choices[Math.floor(Math.random()*choices.length)]||pool[0]||fallbackArt;
  pageArt.set(page,chosen.id);
 }
 const a=(special&&special.id!==chosenArt?.id?special:null)||pool.find(a=>a.id===pageArt.get(page))||fallbackArt;
 return '<div class="footer-art" aria-hidden="true" style="--art-native-width:'+(Number(a.width)||1440)+'px"><img src="'+esc(a.path)+'" alt="" loading="lazy" width="'+(Number(a.width)||1440)+'" height="'+(Number(a.height)||847)+'"></div>';
}
function homepageArtwork(){
 const a=chosenArt||fallbackArt;
 return '<figure class="hero-painting"><img src="'+esc(a.path)+'" alt="'+esc(t(a.artist,a.artist)+' — '+t(a.title_sr,a.title_en)+' ('+artYear(a)+')')+'" width="'+(Number(a.width)||1440)+'" height="'+(Number(a.height)||847)+'" fetchpriority="high"><figcaption><span class="painting-name">'+esc(t(a.title_sr,a.title_en))+'</span><span class="painting-byline">'+esc(t(a.artist,a.artist)+' · '+artYear(a))+'</span>'+'<a href="#o/design">'+t('Saznajte više','Learn more')+'</a>'+'</figcaption></figure>';
}
function aboutArtwork(){
 const a=designArt.find(a=>a.id==='predic-mali-filozof');
 if(!a)return '';
 return '<figure class="about-art"><img src="'+esc(a.path)+'" alt="'+esc(t(a.artist,a.artist)+' — '+t(a.title_sr,a.title_en))+'" width="'+a.width+'" height="'+a.height+'" decoding="async"><figcaption><span class="painting-name">'+esc(t(a.title_sr,a.title_en))+'</span><span class="painting-byline">'+esc(t(a.artist,a.artist)+' · '+artYear(a))+'</span><a href="#o/design">'+t('Saznajte više','Learn more')+'</a></figcaption></figure>';
}
function balancedArtistColumns(groups,count=3){
 const ordered=[...groups].sort(([a],[b])=>a.split(' ').at(-1).localeCompare(b.split(' ').at(-1),'sr-Latn'));
 if(ordered.length<=count)return ordered.map(g=>[g]);
 // Each whole artist stays together; choose the best contiguous partition of
 // the alphabetically ordered groups, approximating the height of each list.
 const weight=g=>1.7+g[1].reduce((sum,a)=>sum+1.9+Math.max(0,(String(a.title_sr).length-35)/48)+Math.max(0,(String(a.credit_sr||a.credit||'').length-33)/40)+(a.license?1.3:0),0);
 const prefix=[0];for(const g of ordered)prefix.push(prefix.at(-1)+weight(g));
 const target=prefix.at(-1)/count;let best=null;
 for(let i=1;i<ordered.length-1;i++)for(let j=i+1;j<ordered.length;j++){
  const loads=[prefix[i],prefix[j]-prefix[i],prefix.at(-1)-prefix[j]],score=loads.reduce((sum,v)=>sum+(v-target)**2,0);
  if(!best||score<best.score)best={i,j,score};
 }
 return [ordered.slice(0,best.i),ordered.slice(best.i,best.j),ordered.slice(best.j)];
}

const sectionArtUses={"milicevic-beograd":["stilus"],"milovanovic-hilandar":["stilus"],"petrovic-ostrvo":["gens","poesia"],"petrovic-pletilja":["gens"],"predic-kosovka":["gens"],"murat-dusan":["gens"],"predic-dud":["gens"],"petrovic-suncobran":["gens"],"petrovic-zetva":["vita"],"jaksic-devojka-u-plavom":["fabula"],"jaksic-knez":["drama"],"ivanovic-autoportret":["poesia"]};
const otherSectionArt=[{"id":"gens-guslar","artist":"Uroš Predić","title_sr":"Deca oko guslara","title_en":"Children around the Guslar","year":"1882","source_url":"https://commons.wikimedia.org/wiki/File%3AUro%C5%A1_Predi%C4%87%2C_The_Children_around_the_Guslar%2C_1882%2C_National_Museum_of_Serbia.jpg","credit":"National Museum of Serbia","credit_sr":"Narodni muzej Srbije","credit_en":"National Museum of Serbia","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-marko","artist":"Đura Jakšić","title_sr":"Kraljević Marko","title_en":"Prince Marko","year":"1856","source_url":"https://commons.wikimedia.org/wiki/File%3A%C4%90ura_Jak%C5%A1i%C4%87_-_Kraljevi%C4%87_Marko%2C_1856%2C_Narodni_muzej.jpg","credit":"National Museum of Serbia","credit_sr":"Narodni muzej Srbije","credit_en":"National Museum of Serbia","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-jug-bogdan","artist":"Pavle Čortanović","title_sr":"Jug Bogdan i njegovi sinovi","title_en":"Jug Bogdan and His Sons","year":"1860","source_url":"https://commons.wikimedia.org/wiki/File%3AP._%C4%8Cortanovi%C4%87%2C_Jug_Bogdan_i_njegovi_sinovi_%281860%29.jpg","credit":"Gallery of Matica Srpska","credit_sr":"Galerija Matice srpske","credit_en":"Gallery of Matica Srpska","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-boj-kosovo","artist":"Adam Stefanović","title_sr":"Boj na Kosovu","title_en":"The Battle of Kosovo","year":"1875","source_url":"https://commons.wikimedia.org/wiki/File%3AAdam_Stefanovi%C4%87_-_Boj_na_Kosovu%2C_1875.jpg","credit":"National Museum of Serbia","credit_sr":"Narodni muzej Srbije","credit_en":"National Museum of Serbia","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-banovic-strahinja","artist":"Novak Radonić","title_sr":"Banović Strahinja","title_en":"Banović Strahinja","year":"1891 (published)","source_url":"https://commons.wikimedia.org/wiki/File%3A%D0%91%D0%B0%D0%BD%D0%BE%D0%B2%D0%B8%D1%9B_%D0%A1%D1%82%D1%80%D0%B0%D1%85%D0%B8%D1%9A%D0%B0%2C_%D1%81%D0%BB%D0%B8%D0%BA%D0%B0_%D0%9D%D0%BE%D0%B2%D0%B5_%D0%A0%D0%B0%D0%B4%D0%BE%D0%BD%D0%B8%D1%9B%D0%B0.jpg","credit":"Orao, illustrated calendar, no. 1, 1891; National Library of Serbia","credit_sr":"Orao, veliki ilustrovani kalendar, br. 1, 1891; Narodna biblioteka Srbije","credit_en":"Orao, illustrated calendar, no. 1, 1891; National Library of Serbia","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-devojka-kanarinac","artist":"Novak Radonić","title_sr":"Devojka s kanarincem","title_en":"Girl with a Canary","year":"1865","source_url":"https://commons.wikimedia.org/wiki/File%3ANovak_Radoni%C4%87%2C_Devojka_s_kanarincem%2C_1865%2C_Galerija_Matice_srpske%2C_Novi_Sad.jpg","credit":"Gallery of Matica Srpska","credit_sr":"Galerija Matice srpske","credit_en":"Gallery of Matica Srpska","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-anastas-guslar","artist":"Anastas Jovanović","title_sr":"Srbi oko guslara","title_en":"Serbs Around the Guslar","year":"1848","source_url":"https://commons.wikimedia.org/wiki/File%3AAnastas_Jovanovi%C4%87_Srbi_oko_guslara.jpg","credit":"Museum of Vuk and Dositej, Belgrade","credit_sr":"Muzej Vuka i Dositeja, Beograd","credit_en":"Museum of Vuk and Dositej, Belgrade","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-knezeva-vecera-nm","artist":"Adam Stefanović","title_sr":"Kneževa večera","title_en":"The Prince’s Supper","year":"19th century","source_url":"https://commons.wikimedia.org/wiki/File%3AAdam_Stefanovi%C4%87_-_Kne%C5%BEeva_ve%C4%8Dera%2C_XIX_century.jpg","credit":"National Museum of Serbia","credit_sr":"Narodni muzej Srbije","credit_en":"National Museum of Serbia","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-hajduk-veljko","artist":"Anastas Jovanović","title_sr":"Hajduk Veljko","title_en":"Hajduk Veljko","year":"1852","source_url":"https://commons.wikimedia.org/wiki/File%3AHajduk_Veljko%2C_portrait.jpg","credit":"Anastas Jovanović, Serbian Monuments (Spomenici Srbski), 1852.","credit_sr":"Anastas Jovanović, Spomenici Srbski, 1852.","credit_en":"Anastas Jovanović, Serbian Monuments (Spomenici Srbski), 1852.","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"gens-vocnjak","artist":"Sava Šumanović","title_sr":"Voćnjak","title_en":"Orchard","year":"1928","source_url":"https://commons.wikimedia.org/wiki/File%3ASava_%C5%A0umanovi%C4%87_-_Vo%C4%87njak_%281928%29.jpg","credit":"Pavle Beljanski Memorial Collection","credit_sr":"Spomen-zbirka Pavla Beljanskog","credit_en":"Pavle Beljanski Memorial Collection","license":"Public Domain Mark 1.0","license_url":"https://creativecommons.org/publicdomain/mark/1.0/","sections":["gens"]},{"id":"epistulae-art-0","artist":"Uroš Predić","title_sr":"Портрет девојке са књигом у фотељи (Ангелина)","title_en":"Portrait of a Girl with a Book in an Armchair (Angelina)","year":"1884","source_url":"https://commons.wikimedia.org/wiki/File:Uro%C5%A1_Predi%C4%87_-_Angelina%2C_1884.jpg","credit":"Уље на дасци; 26 × 21 cm; аукцијска репродукција Dorotheum","credit_sr":"Уље на дасци; 26 × 21 cm; аукцијска репродукција Dorotheum","credit_en":"Oil on panel; 26 × 21 cm; Dorotheum auction reproduction","sections":["epistulae"]},{"id":"epistulae-art-1","artist":"Arsenije Teodorović","title_sr":"Доситеј Обрадовић","title_en":"Dositej Obradović","year":"1818","source_url":"https://commons.wikimedia.org/wiki/File:Arsa_Teodorovi%C4%87%2C_Dositej_Obradovi%C4%87%2C_1818%2C_oil_on_canvas%2C_National_Museum_of_Serbia.jpg","credit":"Народни музеј Србије; фото: Gmihail · величина прилагођена, приказ кадриран","credit_sr":"Народни музеј Србије; фото: Gmihail · величина прилагођена, приказ кадриран","credit_en":"National Museum of Serbia; photo: Gmihail · resized, display cropped","sections":["epistulae"],"license":"CC BY-SA 3.0 RS","license_url":"https://creativecommons.org/licenses/by-sa/3.0/rs/"},{"id":"acta-zmaj-caricature","artist":"Jovan Jovanović Zmaj i Branko Jovanović Muša (pripisano)","title_sr":"Karikatura u listu Zmaj, str. 25","title_en":"Caricature in Zmaj, p. 25","year":"1864–1871","source_url":"https://commons.wikimedia.org/w/index.php?title=File:Zmaj_magazine_3,_caricature_3.jpg&oldid=969338420","credit_sr":"Fotografija Antioksidans · Univerzitetska biblioteka „Svetozar Marković” · isečak","credit_en":"Photograph Antioksidans · Svetozar Marković University Library · cropped","license":"CC BY-SA 4.0","license_url":"https://creativecommons.org/licenses/by-sa/4.0/","sections":["acta"]},{"id":"metrum-vukanovic-guslar","artist":"Rista Vukanović","title_sr":"Guslar","title_en":"Guslar","year":"1899","source_url":"https://commons.wikimedia.org/wiki/File:Guslar,_R._Vukanovi%C4%87.jpg","credit_sr":"Reprodukcija u Novoj iskri, 1899, br. 2","credit_en":"Reproduced in Nova Iskra, 1899, no. 2","sections":["rhythmus"]},{"id":"poesia-ivanovic-sarajlija","artist":"Katarina Ivanović","title_sr":"Sima Milutinović Sarajlija","title_en":"Sima Milutinović Sarajlija","year":"1840","source_url":"https://commons.wikimedia.org/wiki/File%3ASima_Milutinovi%C4%87_Sarajlija.jpg","credit":"Wikimedia Commons","sections":["poesia"]},{"id":"mediaevalia-miroslav","artist":"Nepoznati srednjovekovni iluminator","title_sr":"Miroslavljevo jevanđelje","title_en":"Miroslav Gospel","year":"kraj XII veka","source_url":"https://commons.wikimedia.org/wiki/File:Page_of_Miroslav_Gospel_01.jpg","detail_source_url":"https://commons.wikimedia.org/wiki/File:Detail_on_the_page_of_Miroslav_Gospel.jpg","credit_sr":"Fotografije: Srpska akademija nauka i umetnosti (2022); stranica i detalj, isečeni i umanjeni za prikaz.","credit_en":"Photographs: Serbian Academy of Sciences and Arts (2022); page and detail, cropped and resized for display.","license":"CC BY-SA 4.0","license_url":"https://creativecommons.org/licenses/by-sa/4.0/","sections":["mediaevalia"]}];
const artSectionLabels={theoria:['Theoria','#41654b'],gens:['Gens','#912d2f'],epistulae:['Epistulae','#73476f'],poesia:['Poesia','#2f5c8e'],acta:['Acta','#252321'],rhythmus:['Rhythmus','#b96217'],stilus:['Stilus','#c29725'],fabula:['Fabula','#206865'],drama:['Drama','#772a42'],vita:['Vita','#583779'],mediaevalia:['Mediaevalia','#76502d']};
function sectionArtworkChips(a){
 const use=new Set(a.sections||sectionArtUses[a.id]||[]);
 // Theoria's current code uses the fixed cover, two fixed page artworks, one about illustration and the
 // eligible high-resolution landscape pool in the footer. Registry-only entries are not counted.
 const eligible=(designArt.length?designArt:[fallbackArt]).filter(x=>x.id!==chosenArt?.id&&!reservedArtworkIds.has(x.id));
 const sharp=eligible.filter(x=>landscapeArt(x)&&Number(x.width)>=1200&&Number(x.height)>=550);
 const pool=sharp.length>=8?sharp:eligible;
 if(['resnik','predic-mali-filozof',...Object.values(fixedFooterArt)].includes(a.id)||pool.some(x=>x.id===a.id))use.add('theoria');
 if(!use.size)return '';
 return '<span class="art-usage-chips">'+Object.keys(artSectionLabels).filter(k=>use.has(k)).map(k=>{const [name,color]=artSectionLabels[k],label=t('Prikazano u zbirci ','Shown in ')+name;return '<a class="art-usage-chip" href="/'+k+'/?lang='+uiLang()+'" aria-label="'+esc(label)+'" title="'+esc(label)+'" style="--art-chip:'+color+'"></a>'}).join('')+'</span>';
}

function designArtworkCredits(){
 const items=[...(designArt.length?designArt:[fallbackArt]),...otherSectionArt],grouped=new Map();
 for(const a of items){if(!grouped.has(a.artist))grouped.set(a.artist,[]);grouped.get(a.artist).push(a)}
 const artistSection=([artist,rows])=>'<section class="art-artist-group"><h4>'+esc(t(artist,artist))+'</h4><ul>'+[...rows].sort((a,b)=>a.title_sr.localeCompare(b.title_sr,'sr-Latn')).map(a=>'<li><div class="art-usage-title">'+link(a.source_url,t(a.title_sr,a.title_en)+' ('+artYear(a)+')')+sectionArtworkChips(a)+'</div><small>'+esc(t(a.credit_sr||a.credit||'Wikimedia Commons',a.credit_en||a.credit||'Wikimedia Commons'))+(a.detail_source_url?' · '+link(a.detail_source_url,t('Detalj rukopisa','Manuscript detail')):'')+(a.license&&a.license?' · '+link(a.license_url,a.license):'')+'</small>'+(a.license&&a.rights_note_sr&&a.rights_note_en?'<small>'+esc(t(a.rights_display_sr||a.rights_note_sr,a.rights_display_en||a.rights_note_en))+'</small>':'')+'</li>').join('')+'</ul></section>';
 const columns=balancedArtistColumns(grouped).map(groups=>'<div class="design-art-column">'+groups.map(artistSection).join('')+'</div>').join('');
 return '<div class="design-art-credit"><h3>'+t('Slikarstvo','Paintings')+'</h3><p>'+t('Vizuelni identitet zbirki zasniva se na srednjovekovnim iluminacijama i srpskom slikarstvu XIX i XX veka. Uz umetnička dela navedeni su izvori reprodukcija.','The collections draw on medieval manuscript illumination and nineteenth- and twentieth-century Serbian painting. Each artwork lists its reproduction sources.')+'</p><div class="design-art-grid">'+columns+'</div><p><a href="art/design/gallery.json">'+t('Podaci o reprodukcijama','Reproduction metadata')+'</a>'+'</p></div>';
}
// Serbian interface text is authored in Serbian Latin or Cyrillic. Convert the display
// only at this boundary; never touch IDs, URL targets, corpus files or evidence quotations.
const srLatin=['a','b','v','g','d','đ','e','ž','z','i','j','k','l','lj','m','n','nj','o','p','r','s','t','ć','u','f','h','c','č','dž','š'];
const srCyrillic=[...'абвгдђежзијклљмнњопрстћуфхцчџш'];
const cyMap=Object.fromEntries(srLatin.flatMap((l,i)=>[[l,srCyrillic[i]],[l.toUpperCase(),srCyrillic[i].toUpperCase()],[l[0].toUpperCase()+l.slice(1),srCyrillic[i].toUpperCase()]]));
const laMap=Object.fromEntries(srCyrillic.flatMap((c,i)=>[[c,srLatin[i]],[c.toUpperCase(),srLatin[i][0].toUpperCase()+srLatin[i].slice(1)]]));
const modernCy=/^[абвгдђежзијклљмнњопрстћуфхцчџш]+$/iu;
const modernLa=/^[abcdefghijlmnoprstuvzčćđžšk]+$/iu;
const protectedLatin=new Set(['Theoria','THEORIA','ChatGPT','OpenAI','GitHub','Wikisource','Lora','Lobster','Cyreal','Impallari','Type','SIL','Wikimedia','Commons','OCR','TXT','JSON','CC','BY','SA','PDM','PD','URL','PDF','ISBN','HTML','UTF','JSTOR','DOI','ARP','ARSFID','COBISS','VRT','CC0','Source','Public','Domain','Mark','old','expired','Oleum','et','opera','Vitae','fragmenta','Google','Digitized','Stuart']);
function latinWordToCyrillic(word){
 if(!modernLa.test(word)||protectedLatin.has(word)||/^[IVXLCDM]{2,}$/.test(word))return word;
 // Orthographically separate consonants (in-j, kon-j, pod-ž, nad-ž, od-ž)
 // must not be mistaken for Serbian digraphs. Ordinary dž/lj/nj remain single letters.
 return word.replace(/in(?=jek|junkt)|kon(?=jug|junk)|(?:nad|pod)(?=ž)|od(?=živ|žal|žar|žub|žur|žet)|dž|lj|nj|[a-zčćđžš]/giu,part=>
  cyMap[part]||[...part].map(c=>cyMap[c]||c).join(''));
}
function cyrillicWordToLatin(word){
 if(!modernCy.test(word))return word; // historic or non-Serbian Cyrillic letterforms survive.
 const upper=word.length>1&&word===word.toUpperCase();
 return [...word].map(c=>upper?(laMap[c]||c).toUpperCase():laMap[c]||c).join('');
}
function translateScript(value,script){
 if(Array.isArray(value))return value.map(v=>translateScript(v,script));
 if(typeof value!=='string')return value;
 // URLs, source links, Latin alphanumerical abbreviations and formal font/brand names retain their spelling.
 return value.replace(/https?:\/\/[^\s<>"'„“”]+|(?:Wikimedia Commons|Marxists Internet Archive|Internet Archive|JSTOR Early Journal Content|NUMDAM|Persée|dolus eventualis|sin(?!\p{L})|cos(?!\p{L})|Google Arts & Culture|World Radio History|The Electrical Experimenter|Electrical Experimenter|My Inventions|Library of Congress|George Grantham Bain Collection|George Grantham Bain|Napoleon Sarony|Vitae fragmenta|Oleum et opera|Public Domain Mark|PD-(?:Serbia|old(?:-70)?(?:-expired)?)|CC0(?: 1\.0)?)|(?:Knjiga|knjiga|str\.|vek|poglavlje|mitologije|književnosti|spisi|zbornik|Petar|Aleksandar|Milan|Mihailo|Nikola|Stefan|Uroš|Simeon|Pavle|Selim)\s+[IVXLCDM]+(?!\p{L})|\p{L}[\p{L}\p{M}]*/gu,word=>{
  if(word.includes('://')||/^(?:Public Domain Mark|PD-|CC0)/.test(word)||['Wikimedia Commons','Marxists Internet Archive','Internet Archive','JSTOR Early Journal Content','NUMDAM','Persée','dolus eventualis','sin','cos','Google Arts & Culture','World Radio History','The Electrical Experimenter','Electrical Experimenter','My Inventions','Library of Congress','George Grantham Bain Collection','George Grantham Bain','Napoleon Sarony'].includes(word)||word==='Vitae fragmenta'||word==='Oleum et opera')return word;
  const numeral=word.match(/^(.+?)(\s+[IVXLCDM]+)$/);
  if(numeral)return translateScript(numeral[1],script)+numeral[2];
  return script==='Cyrl'?latinWordToCyrillic(word):cyrillicWordToLatin(word);
 });
}
const displaySr=value=>translateScript(value,srScript);
const t=(sr,english)=>en?english:displaySr(sr);
const translationGuide=(language=en?'en':srScript==='Latn'?'sr-Latn':'sr-Cyrl')=>'<a class="translation-guide" href="https://serbian-literature.github.io/?lang='+language+'#o-prevodjenju" target="_blank" rel="noopener">'+(language==='en'?'About translation':language==='sr-Latn'?'O prevođenju':'О превођењу')+'</a>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=url=>{try {const u=new URL(url);return /^https?:$/.test(u.protocol)?esc(u.href):''} catch{return ''}};
const categorySr={'Philosophy':'Filozofija','Theology':'Teologija','Political philosophy':'Politička filozofija',
 'Ethnography':'Etnografija','Historiography':'Istoriografija','Art criticism':'Likovna kritika','History of law':'Istorija prava','Law':'Pravo','History of printing':'Istorija štamparstva','Sociology':'Sociologija','History of education':'Istorija obrazovanja','Political history':'Politička istorija','Law and psychology':'Pravo i psihologija','History of biology':'Istorija biologije','Ethics':'Etika',
 'Applied literary criticism':'Primenjena književna kritika',
 'Literary criticism and theory':'Književna kritika i teorija','Education':'Obrazovanje','History':'Istorija','Aesthetics':'Estetika',
 'Avant-garde poetics':'Avangardna poetika','Comparative literature':'Uporedna književnost','Folklore and society':'Folklor i društvo',
 'Philology':'Filologija','Philology and language politics':'Filologija i jezička politika','Philology and language reform':'Filologija i reforma jezika',
 'Folklore, myth, religious theory':'Folklor, mit i teorija religije',
 'Enlightenment, philosophy and aesthetics':'Prosvetiteljstvo, filozofija i estetika',
 'Literary criticism':'Književna kritika','Social and political theory':'Društvena i politička teorija',
 'Literary theory and criticism':'Teorija književnosti i kritika','Enlightenment and poetics':'Prosvetiteljstvo i poetika',
 'Literary history':'Istorija književnosti','Philology and folklore':'Filologija i folklor',
 'Literary theory and aesthetics':'Teorija književnosti i estetika',
 'Philosophy of science and aesthetics':'Filozofija nauke i estetika',
 'Social and educational thought':'Društvena i prosvetna misao','Social and philosophical thought':'Društvena i filozofska misao',
 'Philology and language polemics':'Filologija i jezičke polemike',
 'Social and literary theory':'Društvena i književna teorija','Literary criticism and philology':'Književna kritika i filologija',
 'Literary history and methodology':'Istorija književnosti i metodologija','Literary theory and history':'Teorija i istorija književnosti',
 'Folklore and poetics':'Folklor i poetika','Social thought and education':'Društvena misao i obrazovanje',
 'Intellectual history':'Intelektualna istorija','Dramaturgy':'Dramaturgija',
 'Theology and law':'Teologija i pravo','Geography':'Geografija','Art and aesthetics':'Umetnost i estetika','Economics':'Ekonomija','Electrical engineering':'Elektrotehnika','Ethnology and folklore':'Etnologija i folklor','Human geography':'Društvena geografija','Physical geography':'Fizička geografija','Political theory':'Politička teorija',
 'Mathematics':'Matematika','Complex analysis':'Kompleksna analiza','Geometry':'Geometrija','Number theory':'Teorija brojeva','Mathematical analysis':'Matematička analiza','Applied mathematics':'Primenjena matematika','Physics':'Fizika','Mechanics':'Mehanika','Astronomy':'Astronomija','Optics':'Optika','Natural sciences':'Prirodne nauke','Biology':'Biologija','Botany':'Botanika','Geology':'Geologija','Archaeology':'Arheologija','Chemistry':'Hemija','Medicine':'Medicina','Music theory':'Teorija muzike','Music history':'Istorija muzike','Musicology':'Muzikologija','History of science and technology':'Istorija nauke i tehnike',
};
const cat=c=>en?c:(categorySr[c]?displaySr(categorySr[c]):c);
// Broad subject families share the same original catalogue subcategory keys.
// A cross-disciplinary subcategory belongs to every applicable family; it is never cloned.
const legacyTaxonomy=[
 {id:'@matematika',sr:'Matematika',en:'Mathematics',children:['Mathematics','Complex analysis','Geometry','Number theory','Mathematical analysis','Applied mathematics']},
 {id:'@fizika',sr:'Fizika i astronomija',en:'Physics and astronomy',children:['Physics','Mechanics','Astronomy','Optics','Applied mathematics','Electrical engineering','History of science and technology']},
 {id:'@priroda',sr:'Prirodne nauke',en:'Natural sciences',children:['Natural sciences','Biology','Botany','Geology','Archaeology','Chemistry','Medicine','Astronomy','Physical geography']},
 {id:'@geografija',sr:'Geografija',en:'Geography',children:['Geography','Human geography','Physical geography','Geology','Ethnology and folklore']},
 {id:'@muzika',sr:'Muzika',en:'Music',children:['Music theory','Music history','Musicology']},
 {id:'@filologija',sr:'Filologija',en:'Philology',children:['Philology','Philology and language politics','Philology and language reform','Philology and language polemics','Philology and folklore','Literary criticism and philology']},
 {id:'@folklor',sr:'Folklor',en:'Folklore',children:['Folklore and society','Folklore, myth, religious theory','Folklore and poetics','Philology and folklore','Ethnology and folklore']},
 {id:'@knjizevnost',sr:'Nauka o književnosti',en:'Literary studies',children:['Literary criticism','Literary criticism and theory','Applied literary criticism','Literary criticism and philology','Literary theory and criticism','Literary theory and aesthetics','Literary theory and history','Literary history','Literary history and methodology','Comparative literature','Dramaturgy','Avant-garde poetics','Enlightenment and poetics','Folklore and poetics','Social and literary theory']},
 {id:'@pravo',sr:'Pravo i teologija',en:'Law and theology',children:['Theology and law','Folklore, myth, religious theory']},
 {id:'@umetnost',sr:'Umetnost i estetika',en:'Art and aesthetics',children:['Art and aesthetics','Aesthetics','Dramaturgy','Literary theory and aesthetics','Music theory','Music history','Musicology']},
 {id:'@ekonomija',sr:'Ekonomija',en:'Economics',children:['Economics','Social and political theory']},
 {id:'@filozofija',sr:'Filozofija i estetika',en:'Philosophy and aesthetics',children:['Aesthetics','Enlightenment, philosophy and aesthetics','Literary theory and aesthetics','Philosophy of science and aesthetics','Social and philosophical thought','Art and aesthetics']},
 {id:'@drustvo',sr:'Društvena i politička misao',en:'Social and political thought',children:['Social and political theory','Social and philosophical thought','Social and literary theory','Social and educational thought','Social thought and education','Philology and language politics','Folklore and society','Political theory','Human geography','Ethnology and folklore','Economics','Theology and law']},
 {id:'@istorija',sr:'Istorija',en:'History',children:['History','Archaeology','Intellectual history','Literary history','Literary history and methodology','History of science and technology']},
 {id:'@prosveta',sr:'Prosvetiteljstvo, obrazovanje i istorija ideja',en:'Enlightenment, education and intellectual history',children:['Education','Enlightenment, philosophy and aesthetics','Enlightenment and poetics','Social and educational thought','Social thought and education','Intellectual history']},
];
const machineWork=w=>/\bAI\b|machine|ChatGPT|машинск|mašinsk|veštačk\p{L}*\s+inteligenc|вештачк\p{L}*\s+интелигенц/iu.test([w.translation_attribution,w.translation_attribution_sr,w.translation_credit_en,w.translation_credit_sr].join(' '));
const humanTranslationWork=w=>w.historical_translation===true;
const reviewDocumented=w=>w.translation_status==='reviewed'||w.translation?.status==='reviewed'||w.human_reviewed===true;
const archiveNumber=n=>new Intl.NumberFormat(en?'en-US':srLang()).format(n);
const archiveShare=(n,d)=>new Intl.NumberFormat(en?'en-US':srLang(),{style:'percent',maximumFractionDigits:1}).format(d?n/d:0);
function archiveTranslationStats(){
 const available=works.filter(hasTranslation),full=available.filter(w=>!w.raw_source_incomplete&&!isIncomplete(w)),m=available.filter(machineWork).length,h=available.filter(reviewDocumented).length,unknown=available.filter(w=>!machineWork(w)&&!humanTranslationWork(w)).length,abridged=works.filter(w=>w.translation_status==='abridged').length,ocr=works.filter(isOCR),ocrTranslated=ocr.filter(hasTranslation).length;
 return {available:available.length,full:full.length,m,h,unknown,abridged,ocr:ocr.length,ocrTranslated};
}
function qualityInfo(){
 const q=archiveTranslationStats(),n=archiveNumber,share=archiveShare;
 return '<p>'+t('Na sajtu: ','On the site: ')+n(works.length)+' · '+t('U drugim bibliotekama: ','External libraries: ')+n(externalWorkCount())+'</p>'+
 '<p>'+t('Cela dela s potpunim prevodom: ','Complete works with an unabridged translation: ')+n(q.full)+' · '+t('Prevodi nepotpunih izvora: ','Translations of incomplete source texts: ')+n(q.available-q.full)+' · '+t('Skraćeni prevodi: ','Abridged translations: ')+n(q.abridged)+'</p>'+
 '<p>'+t('Među delima koja imaju prevod celog dostupnog teksta: mašinski prevod naveden je za ','Among works with a translation of the whole available text, a machine translation is documented for ')+n(q.m)+' '+t('od','of')+' '+n(q.available)+' ('+share(q.m,q.available)+'). '+t('Dela za koja nije navedeno poreklo prevoda: ','Works with unspecified translation origin: ')+n(q.unknown)+'.</p>'+
 '<p>'+t('Korpus sadrži ','The collection includes ')+n(q.ocr)+' '+t('dela pribavljena OCR-om, od kojih ','works acquired through OCR, of which ')+n(q.ocrTranslated)+' '+t('ima prevod celog dostupnog teksta. Prevod ne potvrđuje tačnost prepisa.','have a translation of the whole available text. Translation does not establish the accuracy of transcription.')+'</p>';
}








const aliases={'Social thought and education':'Social and educational thought','Literary theory and criticism':'Literary criticism and theory'};
function primaryArea(k){
 if(/Mathematics|Complex analysis|Geometry|Number theory|Mathematical analysis|Physics|Mechanics|Astronomy|Optics|Chemistry|Electrical engineering|Natural sciences|Biology|Botany|Geology|Medicine|Physical geography|History of science|History of biology|^Geography$/.test(k))return 2;
 if(/Literary|Philology|poetics|Comparative literature|Dramaturgy|Musicology|Music theory|Music history|History of printing|Art and aesthetics|Art criticism|^Aesthetics$/.test(k))return 0;
 return 1;
}
function documentedExchange(p){
 const pair=debateSides(p).map(x=>x.evidence[0].work_id).sort().join('/');
 return ['T005/T006','T006/T007','T309/T311','T311/T312'].includes(pair);
}
function validIntraConflict(c){
 if(!c||!c.id||!c.title_sr||!c.title_en||!c.author||!Array.isArray(c.evidence)||c.evidence.length!==2||!c.context_sr||!c.context_en)return false;
 const ids=new Set();for(const e of c.evidence){const w=e&&byId(e.work_id);if(!w||authorKey(w)!==c.author||!e.quote_sr||!TheoriaPassages.validParagraph(e.paragraph_id_sr)||!e.date_sr||!e.date_en||e.source_path!==(w.sr_reading_path||w.sr_path)||e.source_sha256!==activeTextHash(w))return false;ids.add(e.work_id);}
 return ids.size===2;
}
function intraConflictCard(c){
 const e=c.evidence;
 return '<article class="intra-conflict-card"><header class="intra-conflict-heading"><h3>'+esc(bilingual(c,'title'))+'</h3><a href="'+esc(writerHref(c.author))+'">'+esc(authorLabelByName(c.author))+'</a></header><p class="intra-conflict-context">'+esc(bilingual(c,'context'))+'</p><div class="intra-conflict-evidence">'+e.map(x=>evidenceCard(x)).join('')+'</div></article>';
}
function exchangeNote(p){
 const direct=documentedExchange(p);
 return '<p class="desc">'+(direct?t('Stvarni sukob','Documented exchange')+' · '+[...new Set(debateSides(p).flatMap(s=>s.evidence.map(e=>e.work_id)))].sort().map(id=>'<a style="text-decoration:underline" href="#delo/'+id+'">'+esc(title(byId(id)))+'</a>').join(' → '):t('Teorijsko sučeljavanje. Autori u teorijskim sučeljavanjima nisu nužno polemisali.','Editorial comparison. The authors may never have debated each other.'))+'</p>';
}
const categoryTaxonomy=[['@jezik-knjizevnost','Književnost i jezik','Literature and language'],['@drustvo-filozofija','Društvo i filozofija','Society and philosophy'],['@nauka','Nauka','Science']].map(([id,sr,en],i)=>({id,sr,en,children:Object.keys(categorySr).filter(k=>primaryArea(k)===i)}));
const groupName=g=>t(g.sr,g.en);

const icons={
 book:'<path d="M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/>',
 filter:'<path d="M2 6H5M10 6H22M2 17H14M19 17H22"/><circle cx="7.5" cy="6" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/>',
 menu:'<path d="M2 5H22M2 12H22M2 19H22"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>';
const authorKey=w=>w.author_latn || w.author_sr;
const title=w=>en?(w.title_en||w.title_latn||w.title_sr):srScript==='Cyrl'?(w.title_sr||displaySr(w.title_latn)):(w.title_latn||displaySr(w.title_sr));
const authorLabel=w=>en?(w.author_latn||w.author_sr):srScript==='Cyrl'?(w.author_sr||displaySr(w.author_latn)):(w.author_latn||displaySr(w.author_sr));
const authorLabelByName=name=>{const w=works.find(w=>authorKey(w)===name)||externalWorks.find(w=>w.author_latn===name);return w?authorLabel(w):en?name:srScript==='Cyrl'?(authorProfile(name)?.author_sr||displaySr(name)):name};
const href=w=>'#delo/'+encodeURIComponent(w.id);
const writerHref=a=>'#pisac/'+encodeURIComponent(a);
const publicationHref=p=>'#publikacija/'+encodeURIComponent(p.id);
const conceptsHref=a=>'#pojam/'+encodeURIComponent(a);
const categoryHref=a=>'#kategorija/'+encodeURIComponent(a);
const polemicHref=a=>'#polemika/'+encodeURIComponent(a);
const byId=id=>works.find(w=>w.id===id);
const bilingual=(entry,field)=>en?entry[field+'_en']||entry[field+'_sr']||'':entry[field+'_sr']?displaySr(entry[field+'_sr']):entry[field+'_en']||'';
const conceptName=c=>bilingual(c,'label');
const polemicName=p=>bilingual(p,'title');
const sortIndex=(arr,name)=>[...arr].sort((a,b)=>name(a).localeCompare(name(b),en?'en':srLang(),{sensitivity:'base'}));
const validEvidence=e=>{
 const w=e&&byId(e.work_id);if(!w||typeof e.quote_sr!=='string'||!e.quote_sr.trim())return false;
 // New records bind their excerpt to the exact hosted source witness; stale editions are not silently reused.
 if(e.source_path||e.source_sha256){const path=w.sr_reading_path||w.sr_path,hash=w.sr_reading_path?w.reading_sha256:w.sha256;if(e.source_path!==path||e.source_sha256!==hash||!TheoriaPassages.validParagraph(e.paragraph_id_sr))return false;}
 return true;
};
const conceptEvidence=c=>(Array.isArray(c.evidence)?c.evidence:[]).filter(validEvidence);
// The author's own assertion must be identified by an editor. A quotation or
// report of an absent opponent is not sufficient. An author cannot occupy
// two opposing sides (even through two different works).
const directDebateEvidence=e=>Boolean(validEvidence(e)&&e.direct_author_claim===true&&!isIncomplete(byId(e.work_id)));
const debateSides=p=>(Array.isArray(p.sides)?p.sides:[]).filter(s=>s&&s.claim_sr&&s.claim_en&&Array.isArray(s.evidence)&&s.evidence.length&&s.evidence.every(directDebateEvidence));
const validDebate=p=>{
 if(!p||!Array.isArray(p.sides)||p.sides.length<2)return false;
 const sides=debateSides(p);if(sides.length!==p.sides.length)return false;
 const seen=new Set();
 for(const side of sides){
  const authors=new Set(side.evidence.map(e=>authorKey(byId(e.work_id))));
  if([...authors].some(a=>seen.has(a)))return false;
  authors.forEach(a=>seen.add(a));
 }
 return seen.size>=2;
};
const sideAuthorNames=s=>[...new Set(s.evidence.filter(validEvidence).map(e=>authorLabel(byId(e.work_id))))].join(' · ');
const indexEvidenceWorks=()=>uniqueWorks((route==='pojmovi'?concepts.flatMap(conceptEvidence):[...polemics.filter(validDebate).flatMap(p=>debateSides(p).flatMap(s=>s.evidence.filter(validEvidence))),...intraConflicts.filter(validIntraConflict).flatMap(c=>c.evidence)]).map(e=>byId(e.work_id)).filter(Boolean));
const evidenceCount=c=>new Set(conceptEvidence(c).map(e=>e.work_id)).size;
const debateEvidenceCount=p=>new Set(debateSides(p).flatMap(s=>s.evidence.filter(validEvidence).map(e=>e.work_id))).size;
const relatedConcepts=arr=>sortIndex(concepts.filter(c=>conceptEvidence(c).some(e=>arr.some(w=>w.id===e.work_id))),conceptName);
const relatedDebates=arr=>sortIndex(polemics.filter(p=>validDebate(p)&&debateSides(p).some(s=>s.evidence.some(e=>arr.some(w=>w.id===e.work_id)))),polemicName);
const shortIndexLinks=(items,name,href)=>items.length?'<div class="subject-links">'+items.map(c=>'<a href="'+href(c.id)+'">'+esc(name(c))+'</a>').join('')+'</div>':'<p class="muted">'+t('Još nije utvrđeno u obrađenim izvorima.','Not yet established in the indexed sources.')+'</p>';
const hasTranslation=w=>['complete','reviewed','published'].includes(String(w.translation_status||'').toLowerCase())||w.translation?.status==='complete'||w.translation?.status==='reviewed'||w.translation?.status==='published';
const hasAbridgedEdition=w=>String(w.translation_status||'').toLowerCase()==='abridged'&&w.unabridged===false&&w.sr_path==='corpus/sr/'+w.id+'.txt'&&w.en_path==='corpus/en/'+w.id+'.txt';
const hasReaderLanguages=w=>hasTranslation(w)||hasAbridgedEdition(w);
const englishDraft=w=>String(w.translation_status||w.translation?.status||'').toLowerCase()!=='reviewed';
const isOCR=w=>w.acquisition_status==='ocr_draft';
const rawPath=w=>'corpus/sr/'+encodeURIComponent(w.id)+'.txt';
const hasReadingEdition=w=>w.sr_reading_path==='corpus/sr_reading/'+w.id+'.txt';
const workPath=(w,lang)=>['de','fr'].includes(lang)&&lang===w.original_language&&w.original_path?w.original_path:lang==='sr'&&hasReadingEdition(w)?'corpus/sr_reading/'+encodeURIComponent(w.id)+'.txt':'corpus/'+lang+'/'+encodeURIComponent(w.id)+'.txt';
const authors=()=>[...new Set([...works.map(authorKey),...externalWorks.filter(validExternalWork).map(w=>w.author_latn),...authorProfiles.filter(p=>typeof p.author==='string'&&p.author.trim()).map(p=>p.author)])].sort((a,b)=>a.localeCompare(b,'sr',{sensitivity:'base'}));
// The independent author registry is curated from identifiable historical sources.
// Catalogue author keys stay canonical, preserving all existing writer links.
function authorProfile(name){
 const profile=authorProfiles.find(p=>p.author===name), portrait=window.archivePortraits?.[name];
 if(!portrait)return profile||null;
 return {...Object.fromEntries(Object.entries(profile||{}).filter(([key])=>!key.startsWith('portrait_'))),author:name,...portrait};
}
const yearLabel=value=>{
 const s=String(value??'').trim(); if(!s)return '';
 return en?s.replace(/\boko\s+/gi,'c. ').replace(/\bili\b/gi,'or'):displaySr(s.replace(/\b(?:c\.|ca\.|circa)\s*/gi,'oko ').replace(/\bor\b/gi,'ili'));
};
function lifetime(name,arr=works.filter(w=>authorKey(w)===name)){
 const p=authorProfile(name),external=externalWorks.find(w=>w.author_latn===name),birth=yearLabel(bilingual(p||{},'birth')||p?.birth||external?.birth),death=yearLabel(bilingual(p||{},'death')||p?.death||arr[0]?.death||external?.death);
 if(birth&&death)return birth+'–'+death;
 if(birth||death)return (birth||'?')+'–'+(death||'?');
 return t('Godine života nisu utvrđene','Life dates not established');
}
function authorMatch(name){
 const w=works.find(x=>authorKey(x)===name)||externalWorks.find(x=>x.author_latn===name);
 return match([name,w?.author_sr,authorProfile(name)?.author_sr,authorLabelByName(name),displaySr(name),lifetime(name)].join(' '));
}
const portraitPath=p=>{
 if(p?.portrait_remote?.startsWith('https://upload.wikimedia.org/wikipedia/commons/')&&safeUrl(p.portrait_source_url))return p.portrait_remote;
 const path=typeof p?.portrait_path==='string'?p.portrait_path:'';
 return /^art\/authors\/[a-zA-Z0-9_-]+\.(?:jpe?g|webp|png)$/i.test(path)&&p?.portrait_source_url&&safeUrl(p.portrait_source_url)?path:'';
};
function portraitMarkup(name,p,cls=''){
 const src=portraitPath(p),label=authorLabelByName(name),letters=label.trim().split(/\s+/).filter(Boolean).slice(0,2).map(x=>Array.from(x)[0]).join('');
 const placeholder=t('Portret nije dostupan','Portrait unavailable');
 const alt=p?.portrait_kind==='document_facsimile'?t('Faksimil dela: ','Facsimile of a work by '):p?.portrait_kind==='group_photo'?t('Grupna fotografija: ','Group photograph featuring '):p?.portrait_kind==='stamp'?t('Poštanska marka: ','Postage stamp featuring '):t('Portret: ','Portrait of ');
 return '<div class="author-portrait '+cls+'">'+
   '<div class="portrait-placeholder" aria-label="'+esc(placeholder)+'"'+(src?' aria-hidden="true"':' role="img"')+'><span aria-hidden="true">'+esc(letters)+'</span><small aria-hidden="true">'+esc(placeholder)+'</small></div>'+
   (src?'<img src="'+esc(src)+'" alt="'+esc(alt+label)+'" loading="lazy" decoding="async">':'')+'</div>';
}
function authorImageCredit(p){
 if(!portraitPath(p))return safeUrl(p?.portrait_source_url)?'<p class="portrait-credit">'+link(p.portrait_source_url,t('Izvor portreta','Portrait source'))+'</p>':'';
 const credit=esc(bilingual(p,'portrait_credit')||p.portrait_credit||t('Autor portreta nije naveden','Portrait creator not stated')),licenseLabel=bilingual(p,'portrait_license')||p.portrait_license,isPublic=!p.portrait_license,license=isPublic?(/CC BY-SA 4\.0/i.test(String(p.portrait_license||''))?link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'):''):(p.portrait_license_url==='licenses/GFDL-1.2.txt'?'<a href="licenses/GFDL-1.2.txt" target="_blank" rel="noopener noreferrer">'+esc(licenseLabel)+'</a>':link(p.portrait_license_url,licenseLabel)||esc(licenseLabel));
 return '<p class="portrait-credit">'+credit+(license?' · '+license:'')+' · '+link(p.portrait_source_url,p?.portrait_kind==='document_facsimile'?t('Izvor faksimila','Facsimile source'):t('Izvor slike','Image source'))+(safeUrl(p.portrait_identity_source_url)?' · '+link(p.portrait_identity_source_url,t('Izvor portreta ili biografski zapis','Portrait source or biographical record')):'')+'</p>';
}
function writerCard(name){
 const arr=works.filter(w=>authorKey(w)===name),other=externalWorks.filter(w=>validExternalWork(w)&&w.author_latn===name),p=authorProfile(name);
 return '<div class="writer-card"><a class="writer-card-link" href="'+writerHref(name)+'">'+portraitMarkup(name,p)+
   '<div class="writer-card-body"><h3>'+esc(authorLabelByName(name))+'</h3><p class="author-dates">'+esc(lifetime(name,arr))+'</p><p class="author-work-count">'+esc(arr.length+other.length?workCount(arr.length+other.length):t('Dela još nisu u katalogu','Works not yet in catalogue'))+'</p></div></a>'+authorImageCredit(p)+'</div>';
}
function biographyMarkup(p){
 const preferred=en?p?.biography_en:p?.biography_sr;
 const alternate=en?p?.biography_sr:p?.biography_en;
 const valid=b=>b&&typeof b.text==='string'&&b.text.trim()&&safeUrl(b.source_url)&&b.source_label&&(b.license||b.citation_only);
 const bio=valid(preferred)?preferred:valid(alternate)?alternate:null;
 const links=(Array.isArray(p?.biography_links)?p.biography_links:[]).filter(l=>safeUrl(l.url)&&bilingual(l,'label'));
 const sourceLinks=links.filter(l=>!bio||l.url!==bio.source_url).map(l=>link(l.url,bilingual(l,'label'))).filter(Boolean);
 const attribution=bio?link(bio.source_url,!en&&bio===p.biography_sr?displaySr(bio.source_label):bio.source_label)+(bio.license&&!bio.citation_only?' · '+(link(bio.license_url,bio.license)||esc(bio.license)):'')+(safeUrl(bio.contributors_url)?' · '+link(bio.contributors_url,t('Istorija i saradnici','History and contributors')):''):'';
 const extractNote=(bio&&bilingual(bio,'extract_note')?' · '+esc(bilingual(bio,'extract_note')):'')+(bio?.translation_type==='machine'?' · '+t('Mašinski prevod','Machine translation'):'');
 const bioEnglish=bio===p?.biography_en;
 const bioScript=bioEnglish?'en':srLang();
 const bioText=bio?(bioEnglish?bio.text:displaySr(bio.text)):'';
 const scriptNote=bio&&!bioEnglish&&bioText!==bio.text?' · '+t('Pismo prilagođeno prikazu','Script adapted for display'):'';
 const body=bio?'<p class="biography-credit">'+t('Izvor: ','Source: ')+attribution+extractNote+scriptNote+'</p><div class="biography-text" lang="'+esc(bioScript)+'">'+bioText.trim().split(/\n\s*\n/).map(x=>'<p>'+esc(x.trim())+'</p>').join('')+'</div>':'';
 const evidence=sourceLinks.length?'<p class="biography-links">'+sourceLinks.join(' · ')+'</p>':'';
 const fallback=!bio&&!sourceLinks.length&&safeUrl(p?.lifespan_source_url)?'<p>'+link(p.lifespan_source_url,t('Biografski izvor','Biographical source'))+'</p>':'';
 return body||evidence||fallback?'<section class="author-biography"><h2>'+t('Biografija','Biography')+'</h2>'+body+evidence+fallback+'</section>':'';
}
function authorProfileHeader(name,arr){
 const p=authorProfile(name);
 return '<div class="author-profile-header"><div class="author-profile-photo">'+portraitMarkup(name,p,'profile-portrait')+authorImageCredit(p)+'</div><div class="author-profile-identity"><h1>'+esc(authorLabelByName(name))+'</h1>'+(en?'<p lang="sr-Cyrl" class="native-title">'+esc(arr[0]?.author_sr||p?.author_sr||translateScript(name,'Cyrl'))+'</p>':'')+'<p class="author-dates">'+esc(lifetime(name,arr))+'</p>'+
   (p&&bilingual(p,'lifespan_note')?'<p class="author-life-source">'+esc(bilingual(p,'lifespan_note'))+'</p>':'')+
   (p?.lifespan_source_url?'<p class="author-life-source">'+link(p.lifespan_source_url,t('Izvor podataka o godinama života','Source for life dates'))+'</p>':'')+
   '</div></div>'+biographyMarkup(p);
}
// If a local portrait asset fails to load, reveal its neutral labelled placeholder.
document.addEventListener('error',e=>{
 const image=e.target;
 if(image?.matches?.('.author-portrait img')){
  image.hidden=true;const placeholder=image.previousElementSibling;
  if(placeholder){placeholder.removeAttribute('aria-hidden');placeholder.setAttribute('role','img')}
 }
},true);

// Group URLs use an @-prefixed stable ID, so all legacy #kategorija/<category>
// deep links still identify the exact original subcategory.
const categories=(arr=works)=>[...new Set(arr.map(w=>w.category).filter(Boolean))].sort((a,b)=>cat(a).localeCompare(cat(b),en?'en':srLang()));
const uniqueWorks=arr=>[...new Map(arr.map(w=>[w.id,w])).values()];
function categoryGroups(arr=works){
 const keys=categories(arr), known=new Set(categoryTaxonomy.flatMap(g=>g.children));
 const groups=categoryTaxonomy.map(g=>({...g,children:keys.filter(k=>g.children.includes(k))})).filter(g=>g.children.length);
 const other=keys.filter(k=>!known.has(k));
 if(other.length)groups.push({id:'@ostalo',sr:'Druge oblasti',en:'Other subjects',children:other});
 return [...groups].sort((a,b)=>groupName(a).localeCompare(groupName(b),en?'en':srLang(),{sensitivity:'base'}));
}
const categoryGroupFor=id=>categoryGroups().find(g=>g.id===id)||legacyTaxonomy.find(g=>g.id===id);
const categoryParents=(id,arr=works)=>categoryGroups(arr).filter(g=>g.children.includes(id));
const categoryLabel=id=>{const group=categoryGroupFor(id);return group?groupName(group):cat(id)};
const leafLabel=id=>id==='Philology'?t('Filologija (opšta)','Philology (general)'):cat(id);
function categoryWorks(id,arr=works){
 const group=categoryGroupFor(id);
 return uniqueWorks(arr.filter(w=>!id||(group?group.children.includes(w.category):w.category===id)));
}
// Serbian numbers follow the last two digits: 11–14 always take the genitive plural;
 // otherwise final 1 takes the singular, 2–4 the paucal, and all others the genitive plural.
const countForm=n=>{const x=Math.abs(Number(n));if(!Number.isInteger(x))return 2;const last=x%100,unit=x%10;return last>=11&&last<=14?2:unit===1?0:unit>=2&&unit<=4?1:2};
function countLabel(n,srForms,enForms){
 return Number(n).toLocaleString(en?'en':srLang()+'-RS')+' '+(en?enForms[Number(n)===1?0:1]:displaySr(srForms[countForm(n)]));
}
const workCount=n=>countLabel(n,['delo','dela','dela'],['work','works']);
const writerCount=n=>countLabel(n,['pisac','pisca','pisaca'],['writer','writers']);
const wordCount=n=>countLabel(n,['reč','reči','reči'],['word','words']);
const attestationWorkCount=n=>countLabel(n,['delo sa potvrdom','dela sa potvrdama','dela sa potvrdama'],['work with evidence','works with evidence']);
const sourceWorkCount=n=>countLabel(n,['izvorno delo','izvorna dela','izvornih dela'],['source work','source works']);
function categoryChildrenHTML(children,arr=works){
 return '<ul class="category-children">'+children.map(k=>'<li><a href="'+categoryHref(k)+'">'+esc(leafLabel(k))+'</a><span>'+workCount(categoryWorks(k,arr).length)+'</span></li>').join('')+'</ul>';
}
function categoryGroupHTML(g,arr=works){
 return '<section class="category-group"><h3><a href="'+categoryHref(g.id)+'">'+esc(groupName(g))+'</a></h3><p class="category-total">'+workCount(categoryWorks(g.id,arr).length)+'</p>'+categoryChildrenHTML(g.children,arr)+'</section>';
}
function categoryFilterOptions(arr=works){
 const option=(id,label)=>'<option value="'+esc(id)+'">'+esc(label)+'</option>';
 return categoryGroups(arr).map(g=>'<optgroup label="'+esc(groupName(g))+'">'+option(g.id,t('Cela oblast: ','All of ')+groupName(g))+g.children.map(k=>option(k,leafLabel(k))).join('')+'</optgroup>').join('');
}

const isIncomplete=w=>w.editorial_status==='incomplete_source';
// Only mark unresolved recognition/transcription concerns, not ordinary editorial or translation stages.
const ocrUncertain=w=>{
 if(typeof w.ocr_uncertain==='boolean')return w.ocr_uncertain;
 if(isIncomplete(w))return isOCR(w);
 if(['new_ocr_reading_draft','source_restoration_and_layout_pending_full_collation','localized_facsimile_collation_pending_full_review','replacement_reading_edition'].includes(w.editorial_status))return true;
 if(!hasReadingEdition(w))return (isOCR(w)&&w.editorial_status!=='source_edition_collated')||w.ocr_review_priority==='severe';
 // A completed manual transcription is not simply an OCR draft. Mark residual source-reading
 // uncertainties only when the edition reports them, rather than generic scholarly review.
 const scope=[w.reading_scope,w.editorial_note].join(' ');
 return /(?:uncertain(?:ties|t)? (?:print|reading|dialectal|poetic|glyph)|(?:glyph|typograph|reading|wording|forms|diacritics|letters)[^.;]{0,45}(?:uncertain|ambigu|tentative|approximat|doubtful|pending)|residual transcription errors|unclear (?:form|word|reading|expression)|historical (?:glyphs|typography|diacritics|accents)[^.;]{0,50}(?:second|review|approximat)|faint (?:letter|page)|one incomplete word|ambiguous and doubtful|uncertainties noted|unresolved footnote marker|rare typographical ambiguities)/i.test(scope);
};
const severeOCR=w=>w.ocr_uncertain!==false&&(w.ocr_severity==='severe'||(w.id==='T131'&&!/^manual_transcription/.test(w.editorial_status||''))||(w.ocr_review_priority==='severe'&&!/^manual_transcription/.test(w.editorial_status||'')));
const isCurrentDraft=w=>isOCR(w)||isIncomplete(w)||ocrUncertain(w)||severeOCR(w);
const ocrLabel=w=>severeOCR(w)?t('OCR - teško čitljiv','OCR - difficult to read'):t('OCR - moguće greške','OCR - possible errors');
const uncertaintyTag=w=>ocrUncertain(w)||severeOCR(w)?'<span class="badge ocr'+(severeOCR(w)?' severe':'')+'">'+esc(ocrLabel(w))+'</span>':'';
const translationTag=w=>hasAbridgedEdition(w)?'<span class="badge abridged-edition">'+esc(w.translation_scope==='localized_condensation'?t('Prevod sa sažetim odlomcima','Translation with condensed passages'):t('Skraćeno izdanje','Abridged edition'))+'</span>':hasTranslation(w)?'<span class="badge">'+esc(humanTranslationWork(w)&&machineWork(w)?t('Istorijski engleski i mašinski srpski prevod','Historical English and machine Serbian translations'):humanTranslationWork(w)?t('Ljudski prevod','Human translation'):machineWork(w)?(reviewDocumented(w)?t('Mašinski prevod, ljudski pregledan','Human-reviewed machine translation'):t('Mašinski prevod','Machine translation')):reviewDocumented(w)?t('Pregledan prevod, poreklo nije navedeno','Reviewed translation, origin unspecified'):t('Poreklo prevoda nije navedeno','Translation origin unspecified'))+'</span>':'<span class="badge translation-pending">'+esc(t('Engleski prevod nije dostupan','English translation unavailable'))+'</span>';
function translationMatches(w,filter=translationFilter){
 const available=hasReaderLanguages(w);
 if(!filter)return true;
 if(filter==='none')return !available;
 if(!available)return false;
 if(filter==='machine')return machineWork(w);
 if(filter==='human')return humanTranslationWork(w);
 if(filter==='unknown')return !machineWork(w)&&!humanTranslationWork(w);
 if(filter==='abridged')return hasAbridgedEdition(w);
 if(filter==='reviewed')return reviewDocumented(w);
 return true;
}
function ocrQuality(w){
 return severeOCR(w)?'severe':ocrUncertain(w)?'possible':'clear';
}
const ocrMatches=(w,filter=ocrFilter)=>!filter||ocrQuality(w)===filter;
function catalogueFilterOptions(kind){
 if(kind==='translation')return [['',t('Svi statusi prevoda','All translation statuses')],['machine',t('Mašinski prevod','Machine translation')],['human',t('Ljudski prevod','Human translation')],['none',t('Bez prevoda','No translation')],['abridged',t('Skraćeni prevod','Abridged translation')],['unknown',t('Nepoznato poreklo prevoda','Translation origin unknown')],...(works.some(w=>hasReaderLanguages(w)&&reviewDocumented(w))?[['reviewed',t('Ljudski pregledan prevod','Human-reviewed translation')]]:[])];
 return [['',t('Sve OCR oznake','All OCR statuses')],['clear',t('Bez OCR upozorenja','No OCR warning')],['possible',t('OCR - moguće greške','OCR - possible errors')],['severe',t('OCR - teško čitljiv','OCR - difficult to read')]];
}
function catalogueQualityFilter(kind){
 const disabled=workView==='other',isTranslation=kind==='translation',label=isTranslation?t('Status prevoda','Translation status'):t('OCR oznaka','OCR status'),hint=disabled?t('Filter se odnosi na dela objavljena na sajtu.','This filter applies only to works hosted on the site.'):isTranslation?t('Ljudski prevod znači potvrđen ljudski, npr. istorijski prevod. Delo sa različitim prevodima može pripadati i mašinskoj i ljudskoj grupi.','Human translation means a documented human translation, e.g. a historical one. Works with distinct translations can belong to both machine and human groups.'):t('Bez OCR upozorenja ne znači da je tekst ručno lektorisan.','No OCR warning does not mean that the text was manually proofread.');
 const selected=disabled?'':isTranslation?translationFilter:ocrFilter;
 return '<label class="filter quality-filter" title="'+esc(hint)+'">'+icon('filter')+'<select id="'+kind+'-filter" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+catalogueFilterOptions(kind).map(([id,name])=>'<option value="'+id+'"'+(selected===id?' selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>';
}
const workStatusTags=w=>uncertaintyTag(w)+translationTag(w)+philTag(w);
const editorialComment=w=>{
 if(hasReadingEdition(w))return t(w.reading_scope_sr||w.editorial_note_sr||'Čitalačko izdanje; opis i izvor dostupni su u podacima o delu.',w.reading_scope||w.editorial_note||'');
 return t(w.editorial_note_sr||w.status_sr||'',w.editorial_note||w.status||'');
};
function norm(s){return String(s??'').toLowerCase().replace(/[абвгдђежзијклљмнњопрстћуфхцчџш]/g,c=>'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')['абвгдђежзијклљмнњопрстћуфхцчџш'.indexOf(c)]).replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function match(s){return norm(s).includes(norm(query.trim()))}
function workMatch(w){return match([w.title_sr,w.title_latn,w.title_en,w.author_sr,w.author_latn,w.topic,w.category,categorySr[w.category],...categoryParents(w.category).flatMap(g=>[g.sr,g.en]),w.date_or_collection,w.chronology_label_sr,w.chronology_label_en].join(' '))}
function link(url,label){url=safeUrl(url);return url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':''}
function renderHeader(){
 document.documentElement.lang=uiLang();
 const nav=[['dela','Dela','Works'],['pisci','Pisci','Writers'],['kategorije','Kategorije','Categories'],['pojmovi','Pojmovi','Concepts'],['polemike','Polemike','Debates'],['pretraga','Pretraživanje','Search'],['o','O projektu','About']];
 let current=route==='delo'?'dela':(route==='pisac'||route==='publikacija'||route==='pominjanja'||route==='spoljna-dela')?'pisci':route==='pojam'?'pojmovi':route==='kategorija'?'kategorije':route==='polemika'?'polemike':route;
 $('header').innerHTML='<div class="wrap portal-return"><a href="https://serbian-literature.github.io/">'+t('← Srpska književnost','← Serbian Literature')+'</a></div><div class="wrap row"><a class="brand" href="#dela">Theoria</a><nav aria-label="'+t('Glavni meni','Main navigation')+'">'+nav.map(([r,s,e])=>'<a href="#'+r+'"'+(current===r?' class="current" aria-current="page"':'')+'>'+t(s,e)+'</a>').join('')+'</nav><div class="tools"><a class="'+(marks.size?'saved':'')+'" href="#sacuvano" aria-label="'+t('Sačuvana dela','Saved works')+'">'+icon('book')+'</a><div class="lang" role="group" aria-label="'+t('Jezik menija','Interface language')+'"><div class="lang-sr" role="group" aria-label="'+t('Srpsko pismo','Serbian script')+'"><button data-lang="sr-Cyrl" lang="sr-Cyrl" aria-label="Српски — ћирилица" title="Српски — ћирилица" class="'+(!en&&srScript==='Cyrl'?'active':'')+'" aria-pressed="'+(!en&&srScript==='Cyrl')+'">ЋИР</button><button data-lang="sr-Latn" lang="sr-Latn" aria-label="Srpski — latinica" title="Srpski — latinica" class="'+(!en&&srScript==='Latn'?'active':'')+'" aria-pressed="'+(!en&&srScript==='Latn')+'">LAT</button></div><div class="lang-en"><button data-lang="en" lang="en" aria-label="English" title="English" class="'+(en?'active':'')+'" aria-pressed="'+en+'">EN</button></div></div><button class="mobile" aria-label="'+t('Meni','Menu')+'" aria-expanded="false">'+icon('menu')+'</button></div></div>';
 $('footer').innerHTML=footerArtwork()+'<div class="wrap footer-content"><div class="footer-main"><div><span class="footer-wordmark">Theoria</span><p>'+t('Teorijska, kritička i naučna proza','theoretical, critical and scientific prose')+'</p><a class="footer-portal" href="https://serbian-literature.github.io/">'+t('← Srpska književnost','← Serbian Literature')+'</a></div><a class="footer-about" href="#o">'+t('O projektu','About the project')+' <span aria-hidden="true">↗</span></a></div></div>';
}
function searchBox(placeholder){return '<label class="field">'+icon('search')+'<input type="search" id="q" placeholder="'+esc(placeholder)+'" aria-label="'+esc(placeholder)+'" value="'+esc(query)+'"></label>'}
function bookmark(w,cls='mark'){let yes=marks.has(w.id);return '<button type="button" aria-pressed="'+yes+'" aria-label="'+esc(t(yes?'Ukloni iz sačuvanih':'Sačuvaj delo',yes?'Remove bookmark':'Save work')+' · '+title(w))+'" class="'+cls+' '+(yes?'saved':'')+'" data-save="'+esc(w.id)+'">'+icon('book')+'</button>'}

const publicationName=p=>bilingual(p,'title');
const publicationSectionWorks=(p,s)=>[...new Set(Array.isArray(s?.work_ids)?s.work_ids:[])].map(byId).filter(w=>w&&authorKey(w)===p.author);
const publicationSections=p=>(Array.isArray(p?.sections)?p.sections:[]).map(s=>({...s,works:publicationSectionWorks(p,s)})).filter(s=>s.works.length);
const publicationWorks=p=>[...new Map(publicationSections(p).flatMap(s=>s.works).map(w=>[w.id,w])).values()];
const validPublication=p=>p&&typeof p.id==='string'&&/^[a-z0-9-]+$/.test(p.id)&&p.title_sr&&p.title_en&&authors().includes(p.author)&&safeUrl(p.source_url)&&publicationWorks(p).length>0;
const authorPublications=name=>publications.filter(p=>p.author===name&&validPublication(p));
const publicationMeta=p=>[yearPunctuation(p.edition||''),p.posthumous?t('Posthumno izdanje','Posthumous edition'):''].filter(Boolean).join(' · ');
function authorPublicationGroups(name){
 const groups=authorPublications(name);
 if(!groups.length)return '';
 return '<section class="writer-publications"><h2>'+t('Publikacije','Publications')+'</h2><div class="publication-grid">'+groups.map(p=>'<a class="publication-card" href="'+publicationHref(p)+'"><span class="publication-meta">'+esc(publicationMeta(p))+'</span><h3>'+esc(publicationName(p))+'</h3><span class="publication-count">'+esc(workCount(publicationWorks(p).length))+' '+t('u zbirci','in the collection')+'</span><span class="publication-arrow" aria-hidden="true">↗</span></a>').join('')+'</div></section>';
}
function publicationPage(p){
 const arr=publicationWorks(p),sections=publicationSections(p),seen=new Set();
 const blocks=sections.map(s=>{
  const ws=s.works.filter(w=>!seen.has(w.id));ws.forEach(w=>seen.add(w.id));if(!ws.length)return '';
  const caption=yearPunctuation(bilingual(s,'label')),source=link(s.source_url,t('Izvor publikacije','Publication source'));
  return '<section class="publication-volume">'+(caption?'<div class="publication-volume-head"><h2>'+esc(caption)+'</h2>'+(source?'<span class="publication-source">'+source+'</span>':'')+'</div>':'')+ws.map(workRow).join('')+'</section>';
 }).join('');
 return '<a class="publication-back" href="'+writerHref(p.author)+'">'+esc(authorLabelByName(p.author))+'</a><h1>'+esc(publicationName(p))+'</h1><p class="publication-byline">'+esc(publicationMeta(p))+' · '+esc(workCount(arr.length))+' '+t('u zbirci Theoria','in Theoria')+'</p><p class="publication-source">'+link(p.source_url,t('Podaci o izdanju','Edition record'))+'</p>'+blocks;
}

// Original chapter or collection links are based on verified publication membership.
const chapterNumbers={T244:3,T245:4,T246:5,T247:6,T248:10,T249:11,T250:14,T251:16,T252:18,T253:20,T254:21,T255:22};
const chapterNumber=w=>Number.isInteger(w.chapter_number)&&w.chapter_number>0?w.chapter_number:chapterNumbers[w.id];
function parentRelations(w){
 const n=chapterNumber(w),explicit=w.parent_work_id&&byId(w.parent_work_id);
 if(explicit&&explicit.id!==w.id&&authorKey(explicit)===authorKey(w))return [{n,kind:'part',url:href(explicit),sr:explicit.title_sr||explicit.title_latn,en:explicit.title_en||explicit.title_latn}];
 const forced=w.parent_publication_id||(chapterNumbers[w.id]||w.id==='T243'?'dositej-sobranije':w.id==='T026'||w.id==='T103'?'dositej-zivot-prikljucenija':'');
 const list=publications.filter(p=>p.author===authorKey(w)&&p.sections?.some(sec=>sec.work_ids?.includes(w.id)));
 const groups=forced?list.filter(p=>p.id===forced):list;
 return groups.map(p=>({n:n&&(p.id===forced||groups.length===1)?n:undefined,partial:w.chapter_partial===true,kind:forced||n?'part':'collection',url:publicationHref(p),sr:p.title_sr,en:p.title_en}));
}
function parentRelationLabel(r,english){
 return r.n?(english?(r.partial?'From Chapter ':'Chapter ')+r.n+' of':displaySr((r.partial?'Iz ':'')+r.n+'. '+(r.partial?'poglavlja':'poglavlje')+' dela')):r.kind==='part'?(english?'From':displaySr('Iz dela')):(english?'In the publication':displaySr('U publikaciji'));
}
function chapterParent(w,linked=false){
 return parentRelations(w).filter(r=>!(route==='publikacija'&&r.url==='#publikacija/'+encodeURIComponent(key))).map(r=>{
 const name=esc(en?r.en:displaySr(r.sr)),parent=linked?'<a href="'+esc(r.url)+'">'+name+'</a>':'<em>'+name+'</em>';
 return '<div class="work-parent">'+esc(parentRelationLabel(r,en))+' '+parent+'</div>';
 }).join('');
}
function workCard(w){return '<div class="card"><a href="'+href(w)+'"><div class="inner"><div class="meta">'+esc(cat(w.category))+(workMeta(w)?'<i></i>'+esc(workMeta(w)):'') +lengthCardMeta(w)+'</div><h3>'+esc(title(w))+'</h3><p>'+esc(authorLabel(w))+'</p>'+chapterParent(w)+(workStatusTags(w)?'<div class="card-status">'+workStatusTags(w)+'</div>':'')+'</div></a>'+bookmark(w)+'</div>'}
function workRow(w){return '<a class="item" href="'+href(w)+'"><span class="label">'+esc(cat(w.category))+(workMeta(w)?' · '+esc(workMeta(w)):'')+'</span><h3>'+esc(title(w))+'</h3><p>'+esc(authorLabel(w))+'</p>'+chapterParent(w)+(workStatusTags(w)?'<div class="card-status">'+workStatusTags(w)+'</div>':'')+'</a>'}
const none=()=>'<p class="empty">'+t('Nema rezultata.','No results.')+'</p>';
// The historical timeline is based on individually audited dates, not arbitrary
// years mentioned in titles, discussions, or modern reprint metadata.
const chronologyYear=w=>Number.isInteger(w.chronology_year)&&w.chronology_year>=1000&&w.chronology_year<=2100?w.chronology_year:null;
const yearPunctuation=value=>en?String(value):String(value).replace(/(\d{4})(?![\d.–-])(?=\s*(?:[·)]|$))/g,'$1.');
const chronologyLabel=w=>yearPunctuation(bilingual(w,'chronology_label')||t('Godina nije utvrđena','Date not established'));
const workType=w=>bilingual(w,'type');
const workDate=w=>Number.isInteger(w.chronology_year)?yearPunctuation(String(w.chronology_year)+(Number.isInteger(w.chronology_year_end)&&w.chronology_year_end>w.chronology_year?'–'+w.chronology_year_end:'')):'';
const workMeta=w=>[workType(w),workDate(w)].filter(Boolean).join(' · ');
function chronologicalGroups(arr){
 const dated=new Map(),unknown=[];
 for(const w of arr){const year=chronologyYear(w);if(year===null){unknown.push(w);continue}if(!dated.has(year))dated.set(year,[]);dated.get(year).push(w)}
 const order=ws=>[...ws].sort((a,b)=>authorKey(a).localeCompare(authorKey(b),'sr')||title(a).localeCompare(title(b),en?'en':'sr')||a.id.localeCompare(b.id));
 const groups=[...dated].sort(([a],[b])=>a-b).map(([year,ws])=>({year,works:order(ws)}));
 if(unknown.length)groups.push({year:null,works:order(unknown)});return groups;
}
function timelineCard(w){return '<div class="timeline-card card"><a href="'+href(w)+'"><div class="inner"><div class="meta">'+esc(cat(w.category))+'</div><h3>'+esc(title(w))+'</h3><p>'+esc(authorLabel(w))+'</p>'+chapterParent(w)+'<p class="chronology-basis" data-basis="'+esc(w.chronology_basis||'unknown')+'">'+esc(workMeta(w))+'</p>'+(workStatusTags(w)?'<div class="card-status">'+workStatusTags(w)+'</div>':'')+'</div></a>'+bookmark(w)+(safeUrl(w.chronology_source_url)?'<div class="chronology-source">'+link(w.chronology_source_url,t('Izvor datuma','Date source'))+'</div>':'')+'</div>'}
const historicalEventFor=year=>historicalEvents.filter(e=>e.year===year);
function historicalEventMarkup(year){
 return historicalEventFor(year).sort((a,b)=>(a.scope==='sr'?0:1)-(b.scope==='sr'?0:1)).map(ev=>{
  const event=bilingual(ev,'event'), source=link(ev.source_url,event), sr=ev.scope==='sr'||ev.region==='Serbia';
  return event?'<p class="timeline-history" data-scope="'+(sr?'sr':'world')+'"><span class="history-icon" role="img" aria-label="'+t(sr?'Srpska istorija':'Svetska istorija',sr?'Serbian history':'World history')+'">'+(sr?'<img class="history-flag" src="art/icons/serbia.svg" alt="">':'🌍')+'</span><span>'+(source||esc(event))+'</span></p>':'';
 }).join('');
}
function timelineMarkup(arr){
 const details=t('Dela su poređana prema najranijem utvrđenom datumu; podaci o datovanju i izdanju nalaze se uz svako delo.','Works are ordered by the earliest supported date; dating and edition details accompany each work.');
 return '<p class="timeline-description muted">'+esc(details)+'</p>'+chronologicalGroups(arr).map(g=>'<section class="timeline-year'+(g.year===null?' undated':'')+'"><div class="timeline-marker"><h3>'+(g.year===null?t('Godina nije utvrđena','Undated'):esc(yearPunctuation(g.year)))+'</h3>'+historicalEventMarkup(g.year)+'</div><div class="timeline-events">'+g.works.map(timelineCard).join('')+'</div></section>').join('');
}
// Editorial ordering highlights landmark works, followed by a second selection of
// substantial studies. Unranked titles use a deterministic author/title order.
const editorialWorkOrder=["T001","T002","T293","T292","T031","T466","T241","T370","T295","T089","T473","T357","T371","T014","T088","T242","T454","T052","T033","T184","T229","T144","T472","T009","T008","T464","T465","T376","T045","T257","T150","T463","T469","T468","T036","T118","T383","T005","T006","T007","T345","T375","T470","T471","T256","T203","T103","T243","T026","T027","T358","T359","T362","T131","T129","T381","T382","T448","T429","T451","T452","T439","T440","T372","T373","T420","T421","T418","T417","T401","T403","T416","T467","T422","T424","T427","T366","T367","T337","T336","T330","T207","T119","T208","T206","T205","T232","T146","T157","T158","T159","T161","T162","T165","T139","T149","T187","T182","T183","T210","T061","T062","T037","T038","T034","T035","T130","T263","T264","T269","T266","T276","T271","T278","T046","T109","T107","T108","T121","T120","T127","T400","T374","T377","T380","T379","T387","T404","T405","T406","T408","T410","T411","T425","T428","T450","T456","T457","T455","T449"];
const editorialRanks=new Map(editorialWorkOrder.map((id,i)=>[id,i]));
const workSortOptions=()=>[['importance',t('Po važnosti','By importance')],['author',en?'By writer (A–Z)':displaySr(srScript==='Cyrl'?'Po piscu (azbučno)':'Po piscu (abecedno)')],['title',t('Po naslovu dela','By title')],['length',t('Po dužini (broj reči)','By length (word count)')]];
const workSorterLocale=()=>en?'en':srLang();
function workAuthorSortKey(w){
 const name=authorKey(w)||'';
 const common={'Mihailo Petrović Alas':'Petrović Alas, Mihailo','Anica Savić Rebac':'Savić Rebac, Anica','Vuk Stefanović Karadžić':'Karadžić, Vuk Stefanović','Petar II Petrović Njegoš':'Petrović Njegoš, Petar II','Sima Milutinović Sarajlija':'Milutinović Sarajlija, Sima','Milan Kujundžić Aberdar':'Kujundžić Aberdar, Milan','Jovan Grčić Milenko':'Grčić Milenko, Jovan','Dimitrije Gligorić Sokoljanin':'Gligorić Sokoljanin, Dimitrije','Draga Dimitrijević Dejanović':'Dimitrijević Dejanović, Draga'};
 const parts=name.trim().split(/\s+/),key=common[name]||(parts.length>1?parts.at(-1)+', '+parts.slice(0,-1).join(' '):name);
 return en?key:displaySr(key);
}
function workOriginalLength(w,statMap){
 if(w.original_language&&w.original_language!=='sr'){
  if(!Number.isSafeInteger(w.original_words)||w.original_words<0)return null;
  if(w.original_language==='en'&&w.original_word_count_sha256&&w.original_word_count_sha256!==(w.en_sha256||w.translation_sha256))return null;
  return w.original_words;
 }
 const s=statMap.get(w.id);return validCorpusStat(s)&&s.sha256===activeTextHash(w)?s.words:null;
}
function orderedWorks(arr,mode=workSort){
 const stats=new Map(corpusStatistics.filter(validCorpusStat).map(x=>[x.id,x])),coll=new Intl.Collator(workSorterLocale(),{sensitivity:'base',numeric:true,ignorePunctuation:true});
 const name=(x,y)=>coll.compare(workAuthorSortKey(x),workAuthorSortKey(y))||coll.compare(title(x),title(y))||x.id.localeCompare(y.id);
 const tit=(x,y)=>coll.compare(title(x),title(y))||name(x,y);
 const rank=(w)=>editorialRanks.has(w.id)?editorialRanks.get(w.id):Number.MAX_SAFE_INTEGER;
 const length=(x,y)=>(workOriginalLength(y,stats)??-1)-(workOriginalLength(x,stats)??-1)||name(x,y);
 return [...arr].sort(mode==='author'?name:mode==='title'?tit:mode==='length'?length:(x,y)=>rank(x)-rank(y)||name(x,y));
}
function workDirectionOptions(){
 if(workSort==='length')return [['default',t('Najduža prvo','Longest first')],['reverse',t('Najkraća prvo','Shortest first')]];
 if(workSort==='importance')return [['default',t('Važnija prvo','More important first')],['reverse',t('Manje važna prvo','Less important first')]];
 return [['default',en?'A–Z':srScript==='Cyrl'?'А–Ш':'A–Ž'],['reverse',en?'Z–A':srScript==='Cyrl'?'Ш–А':'Ž–A']];
}
function workSortControls(){
 const options=workSortOptions();
 if(workView!=='grid')return '';
 const cur=options.find(x=>x[0]===workSort)[1],dirs=workDirectionOptions(),dir=dirs[reversedWorks?1:0][1],sortTitle=t('Sortiranje dela','Sort works'),directionTitle=t('Redosled','Direction'),quickLabel=t('Obrni redosled dela','Reverse work order')+': '+dirs[reversedWorks?0:1][1];
 return '<div class="work-sort-group" role="group" aria-label="'+esc(sortTitle)+'"><details class="work-sort work-order-dropdown"><summary aria-label="'+esc(sortTitle+': '+cur+', '+dir)+'" title="'+esc(sortTitle+': '+dir)+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h15M3 10h12M3 15h8M3 20h5M20 11v8m-3-3 3 3 3-3"/></svg><span>'+esc(cur)+'</span></summary><div class="work-sort-menu" role="group" aria-label="'+esc(sortTitle)+'"><div role="group" aria-label="'+esc(t('Kriterijum','Criterion'))+'"><div class="sort-group-label">'+t('Kriterijum','Criterion')+'</div>'+options.map(([id,label])=>'<button type="button" data-work-sort="'+id+'" aria-pressed="'+(workSort===id)+'" class="'+(workSort===id?'selected':'')+'">'+esc(label)+'</button>').join('')+'</div><div class="sort-direction-group" role="group" aria-label="'+esc(directionTitle)+'"><div class="sort-group-label">'+directionTitle+'</div>'+dirs.map(([id,label])=>'<button type="button" data-work-direction="'+id+'" aria-pressed="'+((id==='reverse')===reversedWorks)+'" class="'+((id==='reverse')===reversedWorks?'selected':'')+'">'+esc(label)+'</button>').join('')+'</div></div></details><button class="work-sort-quick" type="button" data-work-reverse="true" aria-label="'+esc(quickLabel)+'" title="'+esc(quickLabel)+'" aria-pressed="'+reversedWorks+'"><span aria-hidden="true">'+(reversedWorks?'↑':'↓')+'</span></button></div>';
}
function lengthCardMeta(w){
 if(workSort!=='length'||workView!=='grid')return '';
 const stats=new Map(corpusStatistics.filter(validCorpusStat).map(x=>[x.id,x])),n=workOriginalLength(w,stats),fmt=n==null?t('Dužina nije utvrđena','Length not established'):new Intl.NumberFormat(en?'en-US':srLang()).format(n)+' '+(en?(n===1?'word':'words'):displaySr(n%10===1&&n%100!==11?'reč':'reči'));
 return '<span class="work-length" data-work-length="'+(n??'')+'">'+esc(fmt)+'</span>';
}
function worksViewControls(){
 return '<div class="work-view-toggle" role="group" aria-label="'+t('Prikaz dela','Works view')+'"><button type="button" data-work-view="grid" aria-pressed="'+(workView==='grid')+'" class="'+(workView==='grid'?'active':'')+'">'+t('Spisak dela','List of works')+'</button><button type="button" data-work-view="timeline" aria-pressed="'+(workView==='timeline')+'" class="'+(workView==='timeline'?'active':'')+'">'+t('Hronološka linija','Timeline')+'</button>'+(route!=='sacuvano'&&externalWorkCount()?'<button type="button" data-work-view="other" aria-pressed="'+(workView==='other')+'" class="'+(workView==='other'?'active':'')+'">'+t('Ostalo','Other')+'</button>':'')+'</div>';
}
function listing(){
 if(route==='pisci'){
 const names=authors().filter(authorMatch);
 $('.list').innerHTML=names.length?'<div class="writer-grid">'+names.map(writerCard).join('')+'</div>':none();
 $('.count').textContent='('+names.length+')';return;
 }
 if(route==='kategorije'){
 const groups=categoryGroups().map(g=>({...g,children:match(g.sr+' '+g.en)?g.children:g.children.filter(k=>match(k+' '+categorySr[k]))})).filter(g=>g.children.length);
 if(categoryOrder){
  const size=id=>categoryWorks(id).length;
  groups.sort((a,b)=>categoryOrder*(size(b.id)-size(a.id)));
  for(const g of groups)g.children=[...g.children].sort((a,b)=>categoryOrder*(size(b)-size(a)));
 }
 const orderOptions=[[0,t('Podrazumevani redosled','Default order')],[1,t('Najveće prvo','Largest first')],[-1,t('Najmanje prvo','Smallest first')]];
 const orderLabel=orderOptions.find(([id])=>id===categoryOrder)[1], orderTitle=t('Sortiranje kategorija','Sort categories');
 $('.list').innerHTML='<details class="work-sort category-sort"><summary aria-label="'+esc(orderTitle+': '+orderLabel)+'" title="'+esc(orderTitle)+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 5h15M3 10h12M3 15h8M3 20h5M20 11v8m-3-3 3 3 3-3"/></svg><span>'+esc(orderLabel)+'</span><span class="category-sort-chevron" aria-hidden="true">▾</span></summary><div class="work-sort-menu" role="group" aria-label="'+esc(orderTitle)+'">'+orderOptions.map(([id,label])=>'<button type="button" data-category-order="'+id+'" aria-pressed="'+(categoryOrder===id)+'" class="'+(categoryOrder===id?'selected':'')+'">'+esc(label)+'</button>').join('')+'</div></details><div class="category-tree">'+(groups.map(g=>categoryGroupHTML(g)).join('')||none())+'</div>';
 $('.count').textContent='('+groups.length+')';return;
 }
 if(route==='pojmovi'){
 const ids=new Set(categoryWorks(category).map(w=>w.id));
 const idx=sortIndex(concepts,conceptName).filter(c=>conceptEvidence(c).some(e=>ids.has(e.work_id))&&match([c.label_sr,c.label_en,c.definition_sr,c.definition_en,...conceptEvidence(c).flatMap(e=>[e.quote_sr,e.quote_en])].join(' ')));
 $('.list').innerHTML=idx.length?'<div class="concept-grid">'+idx.map(c=>'<a class="item concept-card" href="'+conceptsHref(c.id)+'"><h3>'+esc(conceptName(c))+'</h3><span class="concept-attestations">'+attestationWorkCount(evidenceCount(c))+'</span><span class="index-arrow" aria-hidden="true">↗</span></a>').join('')+'</div>':none();
 $('.count').textContent='('+idx.length+')';return;
 }
 if(route==='polemike'){
 const ids=new Set(categoryWorks(category).map(w=>w.id));
 const idx=sortIndex(polemics.filter(validDebate),polemicName).filter(p=>debateSides(p).some(s=>s.evidence.some(e=>ids.has(e.work_id)))&&match([p.title_sr,p.title_en,p.description_sr,p.description_en,...debateSides(p).flatMap(s=>[s.claim_sr,s.claim_en,sideAuthorNames(s),...s.evidence.flatMap(e=>[e.quote_sr,e.quote_en])])].join(' ')));
 const grid=idx=>idx.length?'<div class="debate-grid">'+idx.map(p=>'<a class="item debate-item" href="'+polemicHref(p.id)+'"><h3>'+esc(polemicName(p))+'</h3>'+''+'<div class="claim-pair">'+debateSides(p).map((s,i)=>'<div class="claim-card"><span class="claim-label">'+esc(sideAuthorNames(s))+'</span><p>'+esc(bilingual(s,'claim'))+'</p></div>').join('')+'</div><span class="debate-attestations">'+sourceWorkCount(debateEvidenceCount(p))+'</span><span class="index-arrow" aria-hidden="true">↗</span></a>').join('')+'</div>':none();
 const intra=intraConflicts.filter(validIntraConflict).filter(c=>c.evidence.some(e=>ids.has(e.work_id))&&match([c.title_sr,c.title_en,c.author,c.context_sr,c.context_en,...c.evidence.flatMap(e=>[e.quote_sr,e.quote_en,e.date_sr,e.date_en])].join(' ')));
 $('.list').innerHTML=debateToggle('stvarni',grid(idx.filter(documentedExchange)))+debateToggle('pronadjene',grid(idx.filter(p=>!documentedExchange(p))))+debateToggle('nedoslednosti',intra.length?intra.map(intraConflictCard).join(''):none())+'<button type="button" class="debate-top" data-debate-top>'+esc(t('Na vrh','Back to top'))+' ↑</button>';
 $('.list').querySelectorAll('[data-debate-section]').forEach(el=>el.addEventListener('toggle',()=>debateOpen.set(el.dataset.debateSection,el.open)));
 $('.count').textContent='('+(idx.length+intra.length)+')';return;
 }
 if(!$('.grid'))return;
 if(route!=='sacuvano'&&workView==='other'){
  const ext=externalWorks.filter(validExternalWork).filter(w=>match([w.title_sr,w.title_en,w.author_sr,w.author_latn,w.institution_sr,w.institution_en,String(w.year)].join(' '))&&philMatch(w));
  const groups=new Map();for(const w of ext){if(!groups.has(w.author_latn))groups.set(w.author_latn,[]);groups.get(w.author_latn).push(w)}
  $('.count').textContent='('+ext.length+')';
  const g=$('.grid');g.className='grid other-view';g.innerHTML='<p class="other-catalogue-note">'+esc(otherCatalogueNote())+'</p>'+([...groups].sort(([a],[b])=>a.localeCompare(b,'sr-Latn')).map(([name,rows])=>'<section class="external-author-works"><h3><a href="'+writerHref(name)+'">'+esc(authorLabelByName(name))+'</a></h3>'+externalWorkCards(rows)+'</section>').join('')||none());return;
 }
 const arr=orderedWorks(categoryWorks(category).filter(w=>(route!=='sacuvano'||marks.has(w.id))&&workMatch(w)&&translationMatches(w)&&ocrMatches(w)&&philMatch(w)));
 if(reversedWorks&&workView==='grid'){arr.reverse();if(workSort==='length'){const stats=new Map(corpusStatistics.filter(validCorpusStat).map(x=>[x.id,x]));arr.sort((a,b)=>Number(workOriginalLength(a,stats)===null)-Number(workOriginalLength(b,stats)===null));}}
 $('.count').textContent='('+arr.length+')';
 const grid=$('.grid');grid.className='grid'+(workView==='timeline'?' timeline-view':'');
 grid.innerHTML=(arr.length?(workView==='timeline'?timelineMarkup(arr):arr.map(workCard).join('')):'')||(route==='sacuvano'&&!marks.size?'<p>'+t('Obeležite delo da biste ga ovde sačuvali.','Bookmark a work to save it here.')+'</p>':none());
}
const activeTextHash=w=>w.sr_reading_path?w.reading_sha256:w.sha256;
const validCorpusStat=x=>x&&/^T\d+$/.test(x.id)&&/^[a-f0-9]{64}$/.test(x.sha256)&&['words','paragraphs','sentences'].every(k=>Number.isSafeInteger(x[k])&&x[k]>=0);
function corpusTotals(){
 const byId=new Map(corpusStatistics.filter(validCorpusStat).map(x=>[x.id,x]));
 if(!works.length||byId.size!==works.length||works.some(w=>byId.get(w.id)?.sha256!==activeTextHash(w)))return null;
 return works.reduce((sum,w)=>{const x=byId.get(w.id);for(const k of ['words','paragraphs','sentences'])sum[k]+=x[k];return sum},{words:0,paragraphs:0,sentences:0});
}
function collectionSummary(){
 const totals=corpusTotals(),n=works.length+externalWorkCount(),a=authors().length; const q=archiveTranslationStats();
 const format=x=>x==null?'—':new Intl.NumberFormat(en?'en-US':srLang()).format(x);
 const noun=(value,sr,english)=>en?english[value===1?0:1]:displaySr(sr[value==null?2:countForm(value)]);
 const cards=[{value:n,note:t('Na sajtu: ','On the site: ')+format(works.length)+' · '+t('U drugim bibliotekama: ','External: ')+format(externalWorkCount()),label:noun(n,['delo','dela','dela'],['work','works'])},{value:a,label:noun(a,['pisac','pisca','pisaca'],['writer','writers'])},
  {value:totals?.words,label:noun(totals?.words,['reč','reči','reči'],['word','words']),note:t('Tekstovi na sajtu','Texts on the site')},{value:totals?.paragraphs,label:noun(totals?.paragraphs,['pasus','pasusa','pasusa'],['paragraph','paragraphs']),note:t('Tekstovi na sajtu','Texts on the site')},{value:q.available,label:noun(q.available,['prevod','prevoda','prevoda'],['translation','translations']),note:t('Mašinski: ','Machine: ')+format(q.m)+' ('+archiveShare(q.m,q.available)+')'}];
 return '<section class="wrap corpus-summary" aria-labelledby="corpus-summary-title"><h2 id="corpus-summary-title">'+t('Zbirka u brojkama','Collection at a glance')+'</h2><div class="corpus-stat-grid">'+cards.map(c=>'<div class="corpus-stat-card"><strong>'+esc(format(c.value))+'</strong><span>'+esc(c.label)+'</span>'+(c.note?'<small>'+esc(c.note)+(c===cards[cards.length-1]?' · '+translationGuide():'')+'</small>':'')+'</div>').join('')+'</div></section>';
}
function home(){
 let saved=route==='sacuvano';if(saved&&workView==='other')workView='grid';
 main.innerHTML=(saved?'':'<section class="hero"><div class="hero-inner wrap"><div class="hero-text"><h1 class="theoria-wordmark">'+'Theoria'+'</h1></div>'+homepageArtwork()+'</div></section>'+collectionSummary())+'<section class="wrap section"><div class="line collection-line"><h2>'+(saved?t('Sačuvana dela','Saved works'):t('Zbirka dela','Collection'))+'<span class="count"></span></h2><div class="controls">'+searchBox(t('Pretraži dela i pisce','Search works and writers'))+'<label class="filter">'+icon('filter')+'<select id="category"'+(workView==='other'?' disabled':'')+' aria-label="'+t('Oblast','Subject')+'"><option value="">'+t('Sve oblasti','All subjects')+'</option>'+categoryFilterOptions()+'</select></label>'+catalogueQualityFilter('translation')+catalogueQualityFilter('ocr')+'<button type="button" class="filter" data-clear-filters>'+t('Poništi','Reset')+'</button></div></div>'+philFiltersHTML()+'<div class="work-view-bar">'+worksViewControls()+workSortControls()+'</div><div class="grid"></div>'+'</section>';
 $('#category').value=workView==='other'?'':category;listing();
}
// Each excerpt has an explicit source-language marker and links to the complete work.
function evidenceCard(e){
 const w=byId(e.work_id);if(!w)return '';
 const translated=en&&typeof e.quote_en==='string'&&e.quote_en.trim();
 const language=translated?'en':'sr';
 const sourceQuote=translated?e.quote_en:e.quote_sr;
 const directExcerpt=Boolean(translated&&e.quote_en_kind==='direct-excerpt-translation');
 const linkLanguage=directExcerpt?'sr':language, linkQuote=directExcerpt?e.quote_sr:sourceQuote;
 // Omission markers are presentation metadata: the stored quote is an exact source substring.
 const quote=(e['omitted_before_'+language]?'... ':'')+sourceQuote+(e['omitted_after_'+language]?' ...':'');
 return '<article class="evidence passage-card" data-passage-card tabindex="0" role="group" aria-label="'+esc(t('Odlomak','Passage'))+'">'+(e.date_sr||e.date_en?'<span class="evidence-date">'+esc(bilingual(e,'date'))+'</span>':'')+'<blockquote lang="'+language+'">'+esc(quote)+'</blockquote>'+(directExcerpt?'<p class="excerpt-label">'+esc(t('ChatGPT prevod odlomka; veza vodi na tačan srpski izvornik.','ChatGPT translation of the excerpt; the link opens the exact Serbian source.'))+'</p>':e.source_role==='serbian-translation'&&!translated?'<p class="excerpt-label">'+esc(t('Srpski prevod izvornika ('+e.original_language+')','Serbian translation of the original ('+e.original_language+')'))+'</p>':en&&!translated?'<p class="excerpt-label">'+t('','Serbian original; English excerpt not yet available')+'</p>':'')+'<cite class="passage-citation"><span class="passage-source"><a class="citation-author" href="'+esc(writerHref(authorKey(w)))+'"><span class="citation-field">'+t('Autor','Author')+': </span>'+esc(authorLabel(w))+'</a><a class="citation-work" href="'+esc(href(w))+'"><span class="citation-field">'+t('Delo','Work')+': </span><i>'+esc(title(w))+'</i></a></span><a class="passage-click-target" href="'+esc(philEvidenceHref(w,linkLanguage,linkQuote,e['paragraph_id_'+linkLanguage]||'',e))+'">'+t('Otvori odlomak','Open passage')+' →</a>'+philEvidenceBadge(w,linkLanguage,linkQuote,e)+'</cite></article>';
}
function collectionSourcesMarkup(){
 const sourceRows=(collectionSources||[]).map(s=>'<li><div>'+link(s.url,bilingual(s,'name'))+'</div><p>'+esc(bilingual(s,'description'))+'</p></li>').join('');
 const rationale=t('Korpus je formiran tako da uključuje javno dostupna dela srpskih autora i autorki. ','The corpus has been assembled to include publicly available works by Serbian authors, both women and men.');
 return '<section class="collection-sources design-card"><h2>'+t('Formiranje korpusa','Corpus selection')+'</h2><p>'+esc(rationale)+'</p><h3>'+t('Izvori i zbirke','Sources and collections')+'</h3><ul class="collection-source-list">'+sourceRows+'</ul></section>';
}

// Independently reviewed inter-author reference index.
function validReference(r){
 const w=r&&byId(r.work_id);
 if(!w||!r.id||typeof r.quote_sr!=='string'||!r.quote_sr.trim()||
    !['mention','citation'].includes(r.kind)||r.source_author!==authorKey(w)||
    r.target_author===r.source_author||!authors().includes(r.target_author)||
    isIncomplete(w))return false;
 const path=w.sr_reading_path||w.sr_path;
 const hash=w.sr_reading_path?w.reading_sha256:w.sha256;
 // A changed source edition needs fresh verification before exposing its excerpt.
 return r.source_path===path&&(!hash||r.source_sha256===hash);
}
const referencesFor=(target,source='')=>authorReferences.filter(r=>validReference(r)&&r.target_author===target&&(!source||r.source_author===source));
const referenceHref=(target,source)=>'#pominjanja/'+encodeURIComponent(target)+'/'+encodeURIComponent(source);
const referenceCount=n=>countLabel(n,['pominjanje','pominjanja','pominjanja'],['reference','references']);
function referenceAuthorGroups(target){
 const grouped=new Map();
 for(const r of referencesFor(target)){if(!grouped.has(r.source_author))grouped.set(r.source_author,[]);grouped.get(r.source_author).push(r)}
 return [...grouped].sort((a,b)=>authorLabelByName(a[0]).localeCompare(authorLabelByName(b[0]),uiLang(),{sensitivity:'base'}));
}
function authorReferenceGroups(name){
 const heading=t('Pominjanja kod drugih autora','Mentioned by other authors');
 const groups=referenceAuthorGroups(name);
 return '<section class="writer-references"><h2>'+heading+'</h2>'+(groups.length?'<div class="reference-author-grid">'+groups.map(([source,rs])=>'<a class="reference-author" href="'+esc(referenceHref(name,source))+'"><span>'+esc(authorLabelByName(source))+'</span><span class="muted">'+esc(referenceCount(rs.length))+' · '+esc(workCount(new Set(rs.map(r=>r.work_id)).size))+'</span></a>').join('')+'</div><p class="reference-index-note">'+t('Izbor proverenih mesta iz zbirke.','A selected index of verified passages from the collection.')+'</p>':'<p class="muted">'+t('Još nema proverenih pominjanja u indeksu.','No verified references have been indexed yet.')+'</p>')+'</section>';
}
function referenceCard(r){
 const w=byId(r.work_id);if(!w||!validReference(r))return '';
 const translated=en&&hasTranslation(w)&&typeof r.quote_en==='string'&&r.quote_en.trim()&&r.en_path===w.en_path&&(!textVersions.some(v=>v.work_id===w.id&&v.lang==='en')||textVersions.some(v=>v.work_id===w.id&&v.lang==='en'&&v.sha256===r.en_sha256));
 const language=translated?'en':'sr';
 const sourceQuote=translated?r.quote_en:r.quote_sr;
 const quote=(r['omitted_before_'+language]?'... ':'')+sourceQuote+(r['omitted_after_'+language]?' ...':'');
 const kind=r.kind==='citation'?t('Citiranje / upućivanje','Citation / reference'):t('Pominjanje','Mention');
 const jump=()=>typeof evidencePassageHref==='function'?evidencePassageHref(w,language,sourceQuote,r['paragraph_id_'+language]||''):href(w);
 return '<article class="evidence author-reference passage-card" data-passage-card><p class="reference-kind">'+esc(kind)+'</p><blockquote lang="'+language+'">'+esc(quote)+'</blockquote>'+
  (en&&!translated?'<p class="excerpt-label">'+t('','Serbian source; an aligned English excerpt has not yet been verified.')+'</p>':'')+
  '<cite class="passage-citation"><span class="passage-source"><a class="citation-author" href="'+esc(writerHref(authorKey(w)))+'"><span class="citation-field">'+t('Autor','Author')+': </span>'+esc(authorLabel(w))+'</a><a class="citation-work" href="'+esc(href(w))+'"><span class="citation-field">'+t('Delo','Work')+': </span><i>'+esc(title(w))+'</i></a></span><a class="reference-passage" href="'+esc(jump())+'">'+t('Otvori odlomak','Open passage')+' →</a></cite></article>';
}
function referencePage(target,source){
 const rs=referencesFor(target,source);
 if(!rs.length||!authors().includes(target)||!authors().includes(source))return '<h1>'+t('Pominjanja nisu pronađena','References not found')+'</h1><a href="#pisci">'+t('Svi pisci','All writers')+'</a>';
 const sorted=[...rs].sort((a,b)=>title(byId(a.work_id)).localeCompare(title(byId(b.work_id)),uiLang(),{sensitivity:'base'})||a.id.localeCompare(b.id));
 return '<a href="'+esc(writerHref(target))+'">'+esc(authorLabelByName(target))+'</a><h1>'+t('Pominjanja i citati','Mentions and citations')+'</h1><div class="reference-direction"><a href="'+esc(writerHref(source))+'">'+esc(authorLabelByName(source))+'</a><span aria-hidden="true">→</span><a href="'+esc(writerHref(target))+'">'+esc(authorLabelByName(target))+'</a></div><p class="muted">'+esc(referenceCount(sorted.length))+'</p><div class="evidence-list">'+sorted.map(referenceCard).join('')+'</div>';
}

function validExternalWork(w){return w&&typeof w.id==='string'&&/^[a-z0-9-]+$/.test(w.id)&&w.author_sr&&w.author_latn&&w.title_sr&&w.title_en&&Number.isInteger(w.year)&&safeUrl(w.source_url)&&Array.isArray(w.links)&&w.links.length>0&&w.links.every(l=>safeUrl(l.url)&&l.label_sr&&l.label_en);}
const externalWorkCount=()=>externalWorks.filter(validExternalWork).length;
function catalogueLinkedNote(){return t('Za pojedina dela nije utvrđeno pravo ponovnog objavljivanja ili nije dostupan dovoljno pouzdan prepis. Zbog toga u katalogu navodimo podatke o tim delima i veze do celovitih tekstova u digitalnim bibliotekama. U broj dela ulaze i tako povezana dela, a u broj prevoda samo celoviti prevodi.','For some works, permission to republish has not been established or a sufficiently reliable transcription is not available. The catalogue therefore includes their bibliographic details and links to the complete texts in digital libraries. Linked works are included in the work count; only complete translations are included in the translation count.');}
function otherCatalogueNote(){return t('Za pojedina dela nije utvrđeno pravo ponovnog objavljivanja na ovom sajtu ili nije dostupan dovoljno pouzdan prepis. Iako su dostupna za čitanje u drugim digitalnim bibliotekama, to ne podrazumeva i dozvolu za njihovo objavljivanje na drugim platformama. Stoga ovde navodimo bibliografske podatke o tim delima i veze do njihovih celovitih tekstova. Klikom na vezu možete ih čitati neposredno u digitalnoj biblioteci u kojoj su dostupna.','For certain works, permission to republish on this site has not been established or a sufficiently reliable transcription is not available. Although they are available to read in other digital libraries, this does not necessarily grant permission to republish them on other platforms. We therefore provide bibliographic details and links to the complete texts. Follow a link to read the work directly in the digital library that hosts it.');}
function externalAuthorIndex(){
 if(!externalWorkCount())return '';
 return '<section class="external-author-index"><h2>'+t('Dela u drugim digitalnim bibliotekama','Works in other digital libraries')+'</h2><p><a href="#spoljna-dela">'+t('Prikaži dela','View works')+'</a> · <a href="#o/katalog">'+t('Saznajte više','Learn more')+'</a></p></section>';
}
function externalPartialReadings(w){
 const items=(Array.isArray(w.partial_readings)?w.partial_readings:[]).filter(x=>/^corpus\/linked\/[a-z0-9-]+\.txt$/.test(x.path)&&x.label_sr&&x.label_en);
 return items.length?'<div class="external-reads">'+items.map(x=>'<a href="'+esc(x.path)+'" download>'+esc(bilingual(x,'label'))+'</a>').join(' · ')+'</div>':'';
}
function externalWorkCards(rows){
 return '<div class="external-work-grid">'+rows.map(w=>'<article class="external-work-card"><span class="label">'+esc(yearPunctuation(String(w.year)))+(w.type_sr&&w.type_en?' · '+esc(bilingual(w,'type')):'')+'</span><h3>'+esc(bilingual(w,'title'))+'</h3><div class="card-status">'+philTag(w)+'</div><p><a class="phil-external-link" href="'+href(w)+'">'+t('Tekstološki karton','Philological dossier')+' →</a></p><p class="external-institution">'+esc(bilingual(w,'institution'))+'</p><p class="external-rights">'+esc(bilingual(w,'rights'))+'</p>'+(w.edition_reference?'<p class="external-rights">'+esc(w.edition_reference)+'</p>':'')+'<ul>'+w.links.map(l=>'<li>'+link(l.url,bilingual(l,'label'))+'</li>').join('')+'</ul>'+externalPartialReadings(w)+(w.rights_url||w.terms_url?'<p class="external-license">'+(w.rights_url?link(w.rights_url,t('Autorska prava','Copyright')):'')+(w.terms_url?' · '+link(w.terms_url,t('Uslovi korišćenja','Terms of use')):'')+'</p>':'')+'</article>').join('')+'</div>';
}
function externalWorkListing(name=''){
 const list=externalWorks.filter(validExternalWork).filter(w=>!name||w.author_latn===name);
 if(name&&list.length)return '<a href="'+writerHref(name)+'">'+esc(authorLabelByName(name))+'</a><h1>'+t('Dela u drugim digitalnim bibliotekama','Works in other digital libraries')+'</h1><p class="desc"><a href="#o/katalog">'+t('Saznajte više','Learn more')+'</a></p>'+externalWorkCards(list);
 const groups=new Map();for(const w of list){if(!groups.has(w.author_latn))groups.set(w.author_latn,[]);groups.get(w.author_latn).push(w)}
 return '<a href="#pisci">'+t('Svi pisci','All writers')+'</a><h1>'+t('Dela u drugim digitalnim bibliotekama','Works in other digital libraries')+'</h1><p class="desc"><a href="#o/katalog">'+t('Saznajte više','Learn more')+'</a></p>'+[...groups].map(([author,rows])=>'<h2><a href="'+writerHref(author)+'">'+esc(authorLabelByName(author))+'</a></h2>'+externalWorkCards(rows)).join('');
}
function indexPage(){
 let content;
 if(['pisci','pojmovi','kategorije','polemike'].includes(route)){
 const pages={pisci:[t('Pisci','Writers'),''],kategorije:[t('Kategorije','Categories'),''],pojmovi:[t('Pojmovi','Concepts'),t('Pojmovi su izabrani iz tekstova dostupnih na sajtu. Svaki pojam potkrepljen je citatom.','Concepts are selected from texts available on the site. Each concept is supported by a quotation.')],polemike:[t('Polemike','Debates'),t('Neslaganja u mišljenju između različitih autora na ovom sajtu.','Differences of opinion between different authors on this site.')]};
 const [name,desc]=pages[route];
 content='<h1>'+name+'<span class="count"></span></h1>'+(desc?'<p class="desc">'+esc(desc)+'</p>':'')+(route==='polemike'?debateIntro():'')+(['pojmovi','polemike'].includes(route)?'<div class="controls index-controls">'+searchBox(t('Pretraži...','Search...'))+'<label class="filter">'+icon('filter')+'<select id="category" aria-label="'+t('Oblast','Subject')+'"><option value="">'+t('Sve oblasti','All subjects')+'</option>'+categoryFilterOptions(indexEvidenceWorks())+'</select></label><button type="button" class="filter" data-clear-filters>'+t('Poništi','Reset')+'</button></div>':'<div class="controls index-controls">'+searchBox(t('Pretraži...','Search...'))+'<button type="button" class="filter" data-clear-filters>'+t('Poništi','Reset')+'</button></div>')+'<div class="list"></div>';
 } else if(route==='spoljna-dela'){
 content=externalWorkListing(key);
 } else if(route==='pisac'){
 const arr=works.filter(w=>authorKey(w)===key),other=externalWorks.filter(w=>validExternalWork(w)&&w.author_latn===key);
 if(!arr.length&&!other.length&&!authorProfile(key))content='<h1>'+t('Pisac nije pronađen','Writer not found')+'</h1><a href="#pisci">'+t('Svi pisci','All writers')+'</a>';
 else if(!arr.length&&!other.length)content='<a href="#pisci">'+t('Svi pisci','All writers')+'</a>'+authorProfileHeader(key,[])+authorReferenceGroups(key)+'<section class="writer-works"><h2>'+t('Dela','Works')+'</h2><p>'+t('Dela ovog pisca još nisu u katalogu.','This writer’s works are not yet in the catalogue.')+'</p></section>';
 else if(!arr.length)content='<a href="#pisci">'+t('Svi pisci','All writers')+'</a>'+authorProfileHeader(key,other)+'<section class="writer-works"><h2>'+t('Dela','Works')+' ('+other.length+')</h2><p><a href="#o/katalog">'+t('Saznajte više','Learn more')+'</a></p>'+externalWorkCards(other)+'</section>';
 else content='<a href="#pisci">'+t('Svi pisci','All writers')+'</a>'+authorProfileHeader(key,arr)+authorReferenceGroups(key)+authorPublicationGroups(key)+'<section class="writer-works"><h2>'+t('Dela','Works')+' ('+arr.length+')</h2><div class="grid writer-work-grid">'+arr.map(workCard).join('')+'</div>'+(other.length?'<h3>'+t('Dela u drugim digitalnim bibliotekama','Works in other digital libraries')+'</h3>'+externalWorkCards(other):'')+'</section><h2>'+t('Pojmovi','Concepts')+'</h2>'+shortIndexLinks(relatedConcepts(arr),conceptName,conceptsHref)+'<h2>'+t('Polemike','Debates')+'</h2>'+shortIndexLinks(relatedDebates(arr),polemicName,polemicHref)+'<h2>'+t('Kategorije','Categories')+'</h2><div class="category-tree writer-categories">'+categoryGroups(arr).map(g=>categoryGroupHTML(g,arr)).join('')+'</div>';
 } else if(route==='pominjanja'){
 const [target,source]=key.split('/');content=referencePage(target,source);
 } else if(route==='publikacija'){
 const p=publications.find(p=>p.id===key&&validPublication(p));
 content=p?publicationPage(p):'<h1>'+t('Publikacija nije pronađena','Publication not found')+'</h1><a href="#pisci">'+t('Svi pisci','All writers')+'</a>';
 } else if(route==='kategorija'){
 key=aliases[key]||key;const group=categoryGroupFor(key),arr=categoryWorks(key);
 const parentLinks=group?'':'<div class="subject-links">'+categoryParents(key).map(g=>'<a href="'+categoryHref(g.id)+'">'+esc(groupName(g))+'</a>').join('')+'</div>';
 content='<a href="#kategorije">'+t('Sve kategorije','All categories')+'</a>'+parentLinks;
 if(!group&&!categories().includes(key))content+='<h1>'+t('Kategorija nije pronađena','Category not found')+'</h1>';
 else content+='<h1>'+esc(group?groupName(group):leafLabel(key))+'<span class="count">('+arr.length+')</span></h1>'+
  (group?'<h2>'+t('Potkategorije','Subcategories')+'</h2>'+categoryChildrenHTML(group.children):'')+
  '<h2>'+t(group?'Dela u oblasti':'Dela u potkategoriji',group?'Works in this family':'Works in this subcategory')+'</h2>'+arr.map(workRow).join('');
 } else if(route==='pojam'){
 // Preserve old subject URLs as links to the correctly named category, rather than treating them as concepts.
 const c=concepts.find(c=>c.id===key);
 if(!c&&categories().includes(key))content='<h1>'+esc(cat(key))+'</h1><a href="'+categoryHref(key)+'">'+t('Otvori kategoriju','Open category')+'</a>';
 else if(!c)content='<h1>'+t('Pojam nije pronađen','Concept not found')+'</h1><a href="#pojmovi">'+t('Svi pojmovi','All concepts')+'</a>';
 else content='<a href="#pojmovi">'+t('Svi pojmovi','All concepts')+'</a><h1>'+esc(conceptName(c))+'</h1>'+(c.definition_sr?'<p class="desc"><strong>'+t('Definicija','Definition')+': </strong>'+esc(bilingual(c,'definition'))+'</p>':'')+'<div class="evidence-list">'+conceptEvidence(c).map(evidenceCard).join('')+'</div>';
 } else if(route==='polemika'){
 const p=polemics.find(p=>p.id===key&&validDebate(p));
 if(!p)content='<h1>'+t('Polemika nije pronađena','Debate not found')+'</h1><a href="#polemike">'+t('Sve polemike','All debates')+'</a>';
 else content='<a href="#polemike">'+t('Sve polemike','All debates')+'</a><h1>'+esc(polemicName(p))+'</h1>'+exchangeNote(p)+'<div class="debate-sides">'+debateSides(p).map((s,i)=>'<section class="debate-side"><span class="label">'+esc(sideAuthorNames(s))+'</span><h2>'+esc(bilingual(s,'claim'))+'</h2>'+s.evidence.filter(validEvidence).map(evidenceCard).join('')+'</section>').join('')+'</div>';
 } else {
 const translated=works.filter(hasTranslation).length,incomplete=works.filter(isIncomplete).length,reading=works.filter(hasReadingEdition).length;
 const projectCopyEn=["Theoria is one component of a project, initiated by three students, to digitize Serbian literature and present it to the world. The platform aims to present the most important publicly available {works}, together with their {translations}. The website enables {parallel} and provides {notes} for foreign readers, who cannot be assumed to be familiar with the context of Serbian culture and history.", "The {concepts} section of the website also offers an overview of the terms authors use in their works. Each term is accompanied by a direct quotation with an explanation; where several authors use the same term, a passage from each author is given. This leads directly to the {debates} page, which presents differences of opinion found in the texts.", "Concepts, debates and works can be filtered by {categories}. Curious readers can also explore a {timeline} on the homepage, accompanied by historical context from Serbia and around the world."];
 const projectCopySr=["Theoria je jedan od sastavnih delova projekta koji su započela tri studenta radi digitalizacije i predstavljanja srpske književnosti u svetu. Cilj platforme je da predstavi najvažnija javno dostupna {works}, zajedno sa njihovim {translations}. Sajt omogućava {parallel} i pruža {notes} stranom čitaocu, čije se poznavanje konteksta srpske kulture i istorije ne može podrazumevati.", "Pored toga, odeljak sajta {concepts} služi za pregled termina koji autori koriste u svojim delima. Svaki termin prati direktan citat sa objašnjenjem, a u slučajevima u kojima više autora koristi isti termin, dat je odlomak svakog autora. Iz ovoga direktno proizilazi i stranica {debates}, koja prikazuje razlike u mišljenju pronađene u tekstovima.", "Pojmovi, polemike i dela mogu se razvrstati po {categories}. Takođe, radoznali čitalac može na početnoj stranici sajta videti i {timeline}, praćen istorijskim kontekstom, kako srpskim tako i svetskim."];
 const renderProjectCopy=english=>{
  const local=(sr,e)=>english?e:displaySr(sr);
  const features={works:['#dela',local('dela teorijske, kritičke i naučne proze','works of theoretical, critical and scientific prose')],concepts:['#pojmovi',local('Pojmovi','Concepts')],debates:['#polemike',local('Polemike','Debates')],categories:['#kategorije',local('kategorijama','category')],timeline:['#dela/chronology',local('hronološki prikaz dela','chronological view of the works')]};
  const demo=local('Ovako izgleda fusnota u tekstu. Pomeranjem miša sa reči, ona nestaje. Vraćanjem, ona se opet pojavljuje.','This is what a footnote looks like in the text. Move the pointer away from the word and it disappears. Move back and it reappears.');
  const explanation=local('U slučaju da je fusnota iz originalnog teksta, na vrhu će stajati „Napomena iz teksta”. U slučaju da je dodata naknadno, na vrhu će stajati „Napomena prevodioca”. Svi prevodi su mašinski, osim ako nije drugačije navedeno.','If a footnote comes from the original text, “Note from the text” will appear at the top. If it was added later, “Translator’s note” will appear at the top. All translations are machine translations unless otherwise stated.');
  const explanationMarkup=[local('Napomena iz teksta','Note from the text'),local('Napomena prevodioca','Translator’s note')].reduce((html,term)=>html.replace(esc(term),'<b class="project-tip-label">'+esc(term)+'</b>'),esc(explanation));
  const label=local('fusnote','footnotes');
  return (english?projectCopyEn:projectCopySr).map(p=>'<p>'+p.split(/(\{[a-z]+\})/g).map(part=>{
   const k=part.match(/^\{([a-z]+)\}$/)?.[1],f=features[k];
   if(f)return '<a class="project-feature" href="'+f[0]+'">'+esc(f[1])+'</a>';
   if(k==='translations')return esc(local('prevodima','translations'));
   if(k==='parallel')return '<button type="button" class="project-feature project-split-trigger" data-project-split="true" aria-expanded="'+aboutSplit+'">'+esc(local('uporedno čitanje','side-by-side reading'))+'</button>';
   if(k==='notes')return '<span class="word project-footnote" tabindex="0" aria-label="'+esc(label+': '+demo+' '+explanation)+'">'+esc(label)+'<span class="project-tip" role="tooltip">'+esc(demo)+'<span class="project-tip-paragraph">'+explanationMarkup+'</span></span></span>';
   return esc(english?part:displaySr(part));
  }).join('')+'</p>').join('')+'<p>'+translationGuide(english?'en':srScript==='Latn'?'sr-Latn':'sr-Cyrl')+'</p>';
 };
 const normalButton='<button type="button" class="normal-view" data-project-split="false">'+t('Vrati se na normalni prikaz','Return to normal view')+'</button>';
 const projectDescription=aboutSplit?'<div class="about-split-toolbar">'+normalButton+'</div><div class="project-description project-parallel"><section lang="'+srLang()+'"><h2>'+displaySr('Srpski')+'</h2>'+renderProjectCopy(false)+'</section><section lang="en"><h2>English</h2>'+renderProjectCopy(true)+'</section></div>':'<div class="project-intro"><div class="project-description">'+renderProjectCopy(en)+'</div>'+aboutArtwork()+'</div>';
 content='<h1>'+t('O projektu','About Theoria')+'</h1>'+projectDescription+'<p>'+t('Biramo tekstove srpskih autora koji tumače književnost, jezik, društvo ili prirodu i obrazlažu svoje tvrdnje. Uključujemo kritike, rasprave i naučne studije. Svako delo svrstavamo prema glavnom pitanju kojim se bavi. Za čitanje na sajtu potreban je dostupan izvor i pravo objavljivanja.','We select criticism, argument and research by Serbian authors on language, literature, society or nature. Each work is assigned by its main question. Hosting requires an accessible source and permission to reproduce it.')+'</p><div class="project-data" id="catalogue"><h2>'+t('Katalog','Catalogue')+'</h2><p class="catalogue-linked">'+esc(catalogueLinkedNote())+'</p><p class="catalogue-links"><a href="corpus/catalogue.json" download="theoria-katalog.json">'+t('Preuzmi katalog dela na sajtu (JSON)','Download hosted catalogue (JSON)')+'</a> · <a href="corpus/external-works.json" download="theoria-spoljna-dela.json">'+t('Preuzmi katalog dela u drugim bibliotekama (JSON)','Download external catalogue (JSON)')+'</a> · '+link('https://github.com/serbian-literature/theoria',t('Izvorni kod projekta','Project source code'))+' · <a href="#pretraga">'+t('Pretraživanje tekstova i bibliografski izvoz','Full-text search and bibliographic export')+'</a></p></div>'+collectionSourcesMarkup()+'<section class="project-design design-card" id="design"><h2>'+t('Dizajn','Design')+'</h2>'+designArtworkCredits()+'<div class="design-typography"><h3>'+t('Tipografija','Typography')+'</h3><p>'+link("https://github.com/google/fonts/tree/main/ofl/lora","Lora")+' (Cyreal) '+t("je serifni font za naslove i čitanje dužih tekstova. Podržava srpsku ćirilicu i latinicu i dostupan je pod otvorenom licencom","is a serif typeface used for headings and extended reading. It supports Serbian Cyrillic and Latin and is available under the open license")+' '+link("https://openfontlicense.org/","SIL Open Font License 1.1")+'.</p><div class="type-sample"><span class="type-display">'+'Theoria'+'</span><p>'+t('Teorijska, kritička i naučna proza','Theoretical, critical and scientific prose')+'</p></div></div></section>';
 }
 main.innerHTML='<section class="wrap sub'+(['pojmovi','pojam','polemike','polemika'].includes(route)?' intellectual-index '+(route==='pojam'||route==='pojmovi'?'concept-index':'debate-index'):'')+'">'+content+'</section>';
 if(['pojmovi','polemike'].includes(route)&&$('#category'))$('#category').value=category;
 if($('#q'))listing();if(route==='polemike'&&debateSections.some(x=>x[0]===key))requestAnimationFrame(()=>debateJump(key));
}

const chapterManifests=new Map(),chapterFiles=new Map(),chapterSelection=new Map();
const validChapterFile=(entry,w,lang)=>entry&&typeof entry.path==='string'&&new RegExp('^corpus/chapters/'+w.id+'/c[0-9]+\\.'+lang+'\\.json$').test(entry.path)&&/^[a-f0-9]{64}$/.test(entry.sha256);
async function verifyChapterBytes(text,sha){
 if(!globalThis.crypto?.subtle)return false;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('')===sha;
}
async function readChapterManifest(w){
 const path=w.chapter_manifest;if(typeof path!=='string'||path!=='corpus/chapters/'+w.id+'.json'||!/^[a-f0-9]{64}$/.test(w.chapter_manifest_sha256||''))return null;
 if(!chapterManifests.has(path))chapterManifests.set(path,fetch(path+'?v='+w.chapter_manifest_sha256.slice(0,12),{cache:'no-cache'}).then(async r=>{
  if(!r.ok)throw Error('Chapter index unavailable');const raw=await r.text();if(!await verifyChapterBytes(raw,w.chapter_manifest_sha256))throw Error('Chapter index does not match edition');
  const m=JSON.parse(raw),sr=hasReadingEdition(w)?w.reading_sha256:(w.sha256||w.source_sha256);
  if(m.work_id!==w.id||m.source_sha256?.sr!==sr||hasReaderLanguages(w)&&m.source_sha256?.en!==(w.translation_sha256||w.en_sha256)||!Array.isArray(m.chapters)||!m.chapters.length||
    m.chapters.some(c=>!/^c[0-9]+$/.test(c.id)||!c.title_sr||!c.title_en||!validChapterFile(c.sr,w,'sr')||(hasReaderLanguages(w)&&!validChapterFile(c.en,w,'en'))))throw Error('Invalid chapter index');
  return m;
 }).catch(e=>{chapterManifests.delete(path);throw e}));
 return chapterManifests.get(path);
}
async function readChapterFile(w,chapter,lang){
 const e=chapter[lang];if(!validChapterFile(e,w,lang))throw Error('Invalid chapter');
 const k=e.path+'?v='+e.sha256.slice(0,12);
 if(!chapterFiles.has(k))chapterFiles.set(k,fetch(k,{cache:'no-cache'}).then(async r=>{
  if(!r.ok)throw Error('Chapter unavailable');const raw=await r.text();if(!await verifyChapterBytes(raw,e.sha256))throw Error('Chapter does not match edition');
  const d=JSON.parse(raw);if(typeof d.text!=='string'||!d.text.trim()||!Array.isArray(d.ids)||d.ids.some(id=>!TheoriaPassages.validParagraph(id))||d.ids.length!==paragraphPassages(d.text).length||!Array.isArray(d.lines)||d.lines.length!==d.ids.length)throw Error('Invalid chapter text');
  return d;
 }).catch(e=>{chapterFiles.delete(k);throw e}));
 return chapterFiles.get(k);
}
function chapterLabel(chapter){if(en)return chapter.title_en;const x=chapter.title_sr,roman=x.match(/^((?:Глава|Књига)\s+)([IVXLCDM]{1,8})(.*)$/s);if(roman)return displaySr(roman[1])+roman[2]+displaySr(roman[3]);const m=x.match(/^([IVXLCDM]{1,8}\.?(?:\s+))(.*)$/s);return m?m[1]+displaySr(m[2]):displaySr(x);}
function selectedChapterParam(){return new URLSearchParams((location.hash.split('?')[1]||'')).get('chapter');}
function goReaderChapter(w,id){
 if(!/^c[0-9]+$/.test(id))return;
 chapterSelection.set(w.id,id);
 location.hash='#delo/'+w.id+'/'+readerMode+'?chapter='+id;
}
async function resolveReaderChapter(w,m,request){
 const chapters=m.chapters,byId=id=>chapters.find(c=>c.id===id);
 let chosen=byId(request?.paragraphId&&m.paragraph_index?.[request.lang]?.[request.paragraphId])||byId(request?.quoteId&&m.quote_index?.[request.lang]?.[request.quoteId]);
 if(!chosen&&request?.quoteId){
  const quote=indexedQuote(w,request);
  if(quote){for(const chapter of chapters){if(!chapter[request.lang])continue;const part=await readChapterFile(w,chapter,request.lang);if(TheoriaPassages.findQuoteRanges(part.text,quote).length){chosen=chapter;break}}}
 }
 return chosen||byId(selectedChapterParam())||byId(chapterSelection.get(w.id))||byId(w.default_chapter)||chapters[0];
}
function renderChapterNavigation(w,m,chapter){
 const n=m.chapters.indexOf(chapter),sel=$('#reader-chapter-nav');if(!sel)return;
 const opts=m.chapters.map((c,i)=>'<option value="'+esc(c.id)+'"'+(c.id===chapter.id?' selected':'')+'>'+esc(chapterLabel(c))+'</option>').join('');
 const button=(c,label,sign)=>'<button type="button" class="chapter-step" data-reader-chapter="'+(c?esc(c.id):'')+'"'+(c?'':' disabled')+' aria-label="'+esc(label)+'">'+sign+' <span>'+esc(label)+'</span></button>';
 sel.innerHTML='<div class="chapter-select"><label for="reader-chapter-select">'+t('Odeljak','Section')+'</label><select id="reader-chapter-select">'+opts+'</select><span class="chapter-count">'+(n+1)+' / '+m.chapters.length+'</span></div><div class="chapter-steps">'+button(m.chapters[n-1],t('Prethodni','Previous'),'‹')+button(m.chapters[n+1],t('Sledeći','Next'),'›')+'</div>';
 const bottom=$('#reader-chapter-bottom');if(bottom)bottom.innerHTML=button(m.chapters[n-1],t('Prethodni odeljak','Previous section'),'‹')+button(m.chapters[n+1],t('Sledeći odeljak','Next section'),'›');
}
function verifiedChapterVersion(w,lang,manifest){
 const sha=manifest.source_sha256[lang];return textVersions.find(v=>validTextVersion(v)&&v.work_id===w.id&&v.lang===lang&&v.path===workPath(w,lang)&&v.sha256===sha)||null;
}
function getText(w,lang){
 const path=workPath(w,lang);
 if(!textCache.has(path))textCache.set(path,fetch(path,{cache:"no-cache"}).then(r=>{if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('HTTP '+r.status);return r.text()}).then(s=>{if(!s.trim())throw Error('empty text');return s}).catch(e=>{textCache.delete(path);throw e}));
 return textCache.get(path);
}
// Script choices govern the presentation only. The raw source, exact excerpts and
// original-script reading choice always survive, including in parallel mode.
const exactScriptWork=w=>/philology|language reform|language polemics/i.test(w.category||'')||w.ocr_review_priority==='severe'||['T045','T131'].includes(w.id);
 // These three witnessed texts are written throughout in the older Slaveno-Serbian
 // or pre-reform alphabet, rather than merely quoting a few archaic examples.
const historicalScriptWork=w=>w.historical_script===true||['T005','T007','T104'].includes(w.id);
const effectiveReaderScript=w=>w.preserve_original_script?'original':historicalScriptWork(w)?(readerScript==='Cyrl'?'Cyrl':'original'):(readerScript!=='auto'?readerScript:(en||exactScriptWork(w)?'original':srScript));
function readerScriptControls(w){
 if(w.preserve_original_script||!historicalScriptWork(w))return '';
 const current=effectiveReaderScript(w);
 return '<div class="reader-script"><div class="script-options" role="group" aria-label="'+t('Pismo izvornika','Source script')+'">'+[['original',t('Izvorno pismo','Original script')],['Cyrl',t('Ćirilica (preslovljeno)','Cyrillic (transliterated)')]].map(([v,label])=>'<button type="button" data-reading-script="'+v+'" aria-pressed="'+(current===v)+'" class="'+(current===v?'active':'')+'">'+label+'</button>').join('')+'</div><p class="muted">'+t('Preslovljavanje je ograničeno na jednoznačne zamene slova; istorijski oblici, nejasni znaci i navodi ostaju sačuvani.','Transliteration is limited to unambiguous letter substitutions; historical forms, ambiguous characters and quotations are preserved.')+'</p></div>';
}
function historicalCyrillic(text){
 const letters={'і':'и','І':'И','ї':'и','Ї':'И','ы':'и','Ы':'И','ѳ':'т','Ѳ':'Т','ѡ':'о','Ѡ':'О','є':'е','Є':'Е','ѥ':'је','Ѥ':'Је','ѵ':'и','Ѵ':'И'};
 // Keep ambiguous yat (ѣ), old i/j before vowels, yers within words, and foreign examples.
 // This is a display transliteration, never a corrected or modernized source.
 const convert=segment=>segment.replace(/[лЛ][ьЬ](?=\p{L})/gu,m=>m[0]==='Л'?'Љ':'љ').replace(/[нН][ьЬ](?=\p{L})/gu,m=>m[0]==='Н'?'Њ':'њ').replace(/(?<=[абвгджзклмнпрстфхцчш])ъ(?![\p{L}\p{M}])/giu,'').replace(/[іІїЇыЫѳѲѡѠєЄѥѤѵѴ]/gu,(ch,i,str)=>/[іІїЇ]/u.test(ch)&&/[аеёиоуъыьэюяѣє]/iu.test(str[i+1]||'')?ch:letters[ch]||ch);
 const quoted=/„[^“”]*[“”]|“[^”]*”|«[^»]*»|»[^«]*«|"[^"\n]*"/gu;
 let out='',i=0;for(const q of text.matchAll(quoted)){out+=convert(text.slice(i,q.index))+q[0];i=q.index+q[0].length}return out+convert(text.slice(i));
}
function sourceDisplayText(w,txt){
 const script=effectiveReaderScript(w),text=formatSerbianReading(txt);
 if(script==='original')return text;
 if(historicalScriptWork(w))return historicalCyrillic(text);
 const cy=(text.match(/[абвгдђежзијклљмнњопрстћуфхцчџш]/giu)||[]).length;
 const la=(text.match(/[a-zčćđžš]/giu)||[]).length;
 // Only the Serbian narrative script is converted. In predominantly Cyrillic
 // editions all embedded Latin stays verbatim; in the verified Latin T256 source
 // the known French phrases/citation are protected. Uncertain Latin OCR stays intact.
 if(script==='Cyrl'&&(cy>=la||w.id!=='T256'))return text;
 if(script==='Latn'&&la>cy)return text;
 const quoted=/„[^“”]*[“”]|“[^”]*”|«[^»]*»|"[^"\n]*"|suffrage universel|Physique sociale, par Quetelet, Bruxelles|Stuart/gu;
 let out='',i=0;for(const q of text.matchAll(quoted)){out+=convertNarrative(text.slice(i,q.index),script)+q[0];i=q.index+q[0].length}return out+convertNarrative(text.slice(i),script);
}
function convertNarrative(text,script){
 // Intact words containing archaic/non-Serbian Cyrillic characters and known foreign phrases
 // stay in their original script, as do URLs and Roman numeral headings.
 return text.replace(/https?:\/\/[^\s<>"'„“”]+|^[IVXLCDM]+(?=\s+(?:poglavlje|одељак)\b)|\p{L}[\p{L}\p{M}]*/gmu,word=>{
  if(word.includes('://')||/^[IVXLCDM]+$/.test(word))return word;
  return script==='Latn'?cyrillicWordToLatin(word):latinWordToCyrillic(word)
 });
}
function chapterPaneContext(w,lang){
 return parentRelations(w).map(r=>'<div class="pane-chapter-context">'+esc(parentRelationLabel(r,lang==='en'))+' <a href="'+esc(r.url)+'">'+esc(lang==='en'?r.en:displaySr(r.sr))+'</a></div>').join('');
}
function pane(lang,w={}){const label=lang==='sr'?displaySr('Srpski'):'English';return '<article class="text-pane" lang="'+(lang==='sr'?'sr':'en')+'"><div class="label pane-language">'+label+'</div>'+chapterPaneContext(w,lang)+'<div class="pane-title-notes"></div><div class="reading-text" data-pane="'+lang+'" role="region" aria-label="'+esc(label)+'" tabindex="0" aria-busy="true">'+t('Učitavanje teksta…','Loading text…')+'</div></article>'}
function readerAbridgedNotice(w){
 if(!hasAbridgedEdition(w))return '';
 const omitted=w.translation_scope==='localized_condensation'?t('Sva poglavlja i 20 napomena iz teksta prevedeni su na engleski. Dva odlomka su sažeto preneta i obeležena u prevodu.','All chapters and 20 source notes have been translated into English. Two passages are condensed and marked in the translation.'):w.abridgement_count===4?t('Izvornik i prevod sadrže četiri označena izostavljanja.','The original-language reading text and translation contain four marked omissions.'):t('Ovo izdanje sadrži označena izostavljanja.','This edition contains marked omissions.');
 return '<p class="reader-abridged-notice">'+esc(omitted)+'</p>';
}
function readerTranslationNotice(w,mode){
 if(hasReaderLanguages(w)&&!machineWork(w)&&!w.historical_translation)return '<p class="reader-translation-notice">'+t('Način prevođenja nije naveden.','Translation method unspecified.')+'</p>';
 if(w.historical_translation)return '<p class="reader-translation-notice">'+esc(en?w.translation_credit_en:displaySr(w.translation_credit_sr))+(machineWork(w)?' · '+translationGuide():'')+'</p>';

 if(!hasReaderLanguages(w))return '';
 const original=w.original_language||'sr',translated=original==='en'?'sr':'en';
 if(!w.original_path||!['de','fr'].includes(original)){if(mode!==translated&&mode!=='split')return ''}
 return '<p class="reader-translation-notice">'+t('Mašinski prevod','Machine translation')+(machineWork(w)?' · '+translationGuide():'')+'</p>';
}
function readerAnnotations(w,lang){
 const notes=(Array.isArray(w['notes_'+lang])?w['notes_'+lang]:[]).map(n=>({...n,reader_note_label:lang==='en'?(TheoriaPhilology.role(w,lang)==='translation'?'Translator’s note':'Portal note'):displaySr(TheoriaPhilology.role(w,lang)==='translation'?'Napomena prevodioca':'Napomena portala')}));
 if(lang!=='sr')return notes;
 const script=effectiveReaderScript(w),alias=x=>historicalScriptWork(w)&&script==='Cyrl'?historicalCyrillic(x):script==='Latn'?translateScript(x,'Latn'):x;
 return notes.map(n=>({...n,note:displaySr(n.note),aliases:[...new Set([...(Array.isArray(n.aliases)?n.aliases:[]),alias(n.term),...(Array.isArray(n.aliases)?n.aliases.map(alias):[])])].filter(a=>a&&a!==n.term)}));
}
function renderAnnotatedText(target,txt,notes,prepared=null){
 target.replaceChildren();
 const {notesByTerm,pattern}=prepared||annotationPattern(notes);
 if(!pattern){target.textContent=txt;return;}
 let cursor=0;
 for(const m of txt.matchAll(pattern)){
  target.append(document.createTextNode(txt.slice(cursor,m.index)));
  const n=notesByTerm.get(m[0]),span=document.createElement('span');
  const noteLabel=n.reader_note_label||'Translator’s note';
  span.className='word';span.tabIndex=0;span.textContent=m[0];if(matchMedia('(hover:hover)').matches)span.title=noteLabel+': '+n.note;
  span.setAttribute('aria-label',noteLabel+' · '+m[0]+': '+n.note);
  const hide=()=>dismissReaderTip();
  const show=()=>{hide();const tip=document.createElement('div');tip.id='tip';tip.setAttribute('role','tooltip');
    const title=document.createElement('b');title.textContent=noteLabel;tip.append(title,document.createTextNode(n.note));document.body.append(tip);
    if(matchMedia('(max-width:700px), (pointer:coarse)').matches){
     const close=document.createElement('button');close.className='source-footnote-close';close.textContent='×';close.setAttribute('aria-label',t('Zatvori','Close'));
     close.onclick=hide;tip.prepend(close);
    }
    const r=span.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.max(8,Math.min(r.left,window.innerWidth-w-8))+'px';
    tip.style.top=(r.bottom+h+16<=window.innerHeight?r.bottom+8:Math.max(8,r.top-h-8))+'px';};
  span.addEventListener('mouseenter',show);span.addEventListener('mouseleave',()=>{if(!matchMedia('(max-width:700px), (pointer:coarse)').matches)hide()});span.addEventListener('focus',show);span.addEventListener('blur',e=>{if(!e.relatedTarget?.closest?.('#tip')&&!matchMedia('(pointer:coarse)').matches)hide()});span.addEventListener('click',show);span.addEventListener('keydown',e=>{if(e.key==='Escape')hide();if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}});
  target.append(span);cursor=m.index+m[0].length;
 }
 target.append(document.createTextNode(txt.slice(cursor)));
}
function annotationPattern(notes){
 const entries=(Array.isArray(notes)?notes:[]).filter(n=>n.term&&n.note);
 if(!entries.length)return {notesByTerm:new Map(),pattern:null};
 const notesByTerm=new Map(entries.map(n=>[n.term,n]));
 for(const n of entries)for(const alias of Array.isArray(n.aliases)?n.aliases:[]){if(typeof alias==='string'&&alias&&!notesByTerm.has(alias))notesByTerm.set(alias,n);}
 const terms=[...notesByTerm.keys()].sort((a,b)=>b.length-a.length);
 const escapeRegExp=s=>s.replace(/[.*+?^${}()|\[\]\\]/g,'\\$&');
 // Match complete words, including Unicode letters and combining marks.
 const wordEdge=/[\p{L}\p{M}\p{N}_]/u;
 const bounded=s=>(wordEdge.test([...s][0])?'(?<![\\p{L}\\p{M}\\p{N}_])':'')+escapeRegExp(s)+(wordEdge.test([...s].at(-1))?'(?![\\p{L}\\p{M}\\p{N}_])':'');
 const pattern=new RegExp(terms.map(bounded).join('|'),'gu');
 return {notesByTerm,pattern};
}
// Reflow only probable physical line wrapping in a Serbian display. The TXT file,
 // including all punctuation, words, editorial marks and deliberate lineation, is not changed.
function formatSerbianReading(text){
 const lines=String(text).replace(/\r\n?/g,'\n').split('\n');
 const nonblank=lines.filter(l=>l.trim());
 const lengths=nonblank.map(l=>l.trim().length).filter(n=>n>=50&&n<=135).sort((a,b)=>a-b);
 // A long run of regularly sized transcribed lines indicates column/print wrapping.
 const width=lengths[Math.floor(lengths.length/2)]||0;
 const wrapped=lengths.length>=8&&lengths.length/nonblank.length>=.58&&
    lengths.filter(n=>Math.abs(n-width)<=22).length/lengths.length>=.75;
 const cutoff=Math.max(49,width*.75);
 const heading=l=>{const t=l.trim();return t.length<=135&&/\p{L}/u.test(t)&&!/\p{Ll}/u.test(t)};
 const structured=l=>/^\s{2,}|^\s*\t|^\s*(?:[•*—–-]\s|\[\d+\]|\d{1,4}[.)]\s|[IVXLCDM]+[.)]\s|[А-ЯA-Z][.)]\s)/u.test(l)||heading(l)||/^\s*\d+\s*$/.test(l);
 const long=l=>l!=null&&l.trim().length>=cutoff&&l.trim().length<=135&&!structured(l);
 const lower=l=>/^\s*[\p{Ll}\p{M}]/u.test(l);
 const sentenceEnd=l=>/[.!?…:;][»”"’')\]]*\s*$/u.test(l);
 const out=[];
 for(let i=0;i<lines.length;i++){
   const line=lines[i],previous=lines[i-1],before=lines[i-2],following=lines[i+1];
   if(!line.trim()){
     if(out.length&&out[out.length-1]!=='')out.push('');
     continue;
   }
   // A short continuation can be attached only inside a clearly wrapped prose run.
   // Preserve indented verse, headings, list boundaries, hyphenated and uncertain
   // line breaks; do not delete printed words, marks, or authorial section numbers.
   const proseContinuation=wrapped&&previous!=null&&long(previous)&&!structured(line)&&
     !/[\u00AD\u2010\u2011-]\s*$/.test(previous)&&
     (!sentenceEnd(previous)||lower(line))&&
     (long(line)||lower(line)&&long(before)&&line.trim().length>=12)&&
     (long(before)||long(following)||lower(line));
   if(proseContinuation&&out.length&&out[out.length-1]!=='')
     out[out.length-1]+=' '+line;
   else out.push(line);
 }
 if(out[out.length-1]==='')out.pop();
 return out.join('\n');
}
// Synchronization uses the scrollable distance of each pane, not its raw scrollTop,
// so different text lengths, line wrapping and layout dimensions stay in proportion.
function scrollRange(pane){return Math.max(0,pane.scrollHeight-pane.clientHeight)}
function scrollFraction(pane){const range=scrollRange(pane);return range?Math.min(1,Math.max(0,pane.scrollTop/range)):0}
function synchronizeReaderPanes(left,right){
 if(!left||!right)return;
 // Preserve the most recently scrolled pane as the leader even when the other
 // text is still downloading, and re-align when fonts/images change layout.
 const expected=new WeakMap();let active=left,frame=0,resize,mutations;
 const ready=p=>p.getAttribute('aria-busy')==='false'&&!p.classList.contains('load-error');
 const linked=()=>ready(left)&&ready(right);
 const map=(from,to)=>{
   if(!linked()||!scrollRange(from))return;
   const mapped=scrollFraction(from)*scrollRange(to);
   if(Math.abs(to.scrollTop-mapped)<=1)return;
   to.scrollTop=mapped;expected.set(to,to.scrollTop);
 };
 const disconnect=()=>{cancelAnimationFrame(frame);resize?.disconnect();mutations?.disconnect();};
 const reschedule=()=>{
   if(frame)return;
   frame=requestAnimationFrame(()=>{frame=0;if(!left.isConnected||!right.isConnected){disconnect();return;}map(active,active===left?right:left);});
 };
 const sync=(from,to)=>{
   const pending=expected.get(from);
   if(pending!==undefined){expected.delete(from);if(Math.abs(from.scrollTop-pending)<=1.5)return;}
   active=from;
   if(!linked())return;
   dismissReaderTip();map(from,to);
 };
 left.addEventListener('scroll',()=>sync(left,right),{passive:true});
 right.addEventListener('scroll',()=>sync(right,left),{passive:true});
 // These observers do not infer paragraph identity: they preserve fraction of
 // the actual currently scrollable text and work for unequal-length editions.
 if(typeof ResizeObserver==='function'){resize=new ResizeObserver(reschedule);resize.observe(left);resize.observe(right);}
 if(typeof MutationObserver==='function'){mutations=new MutationObserver(reschedule);for(const pane of [left,right])mutations.observe(pane,{attributes:true,attributeFilter:['aria-busy'],childList:true,subtree:true});}
 for(const pane of [left,right])pane.addEventListener('load',reschedule,true);
 document.fonts?.ready?.then(reschedule);
 reschedule();
}
const sourceUrl=w=>hasReadingEdition(w)?(w.reading_source_url||w.source_url):w.source_url;
// Display citations are keyed to the source and text witness they describe. New editorial
// editions cannot accidentally inherit a citation curated for a different witness.
function editionReference(w){
 const source=sourceUrl(w);
 const exact=w.edition_reference_source_url===source&&(!hasReadingEdition(w)||w.edition_reference_reading_sha256===(w.reading_sha256||''));
 if(exact&&w.edition_reference_sr)return t(w.edition_reference_sr,w.edition_reference_en||w.edition_reference_sr);
 // Future ingestion metadata may have no dedicated bibliography. Prefer bibliographic
 // source information and avoid quoting the workflow/status fields as a citation.
 return (w.source_edition||'').replace(/;\s*(?:independent |full )?(?:scholarly |specialist )?(?:review|collation).*$/i,'').trim()||t('Digitalni izvor','Digital source');
}
const distinctUrls=(...items)=>[...new Set(items.flat().filter(x=>safeUrl(x)))];
const revisionList=v=>String(v||'').match(/https?:\/\/[^\s,;]+/g)||[];
function originalIssueLabel(u){
 const month=String(u).match(/worldradiohistory\.com\/Archive-Electrical-Experimenter\/EE-1919-(02|03|04|05|06|10)\.pdf(?:#|$)/i)?.[1];
 const labels={'02':['februar','February'],'03':['mart','March'],'04':['april','April'],'05':['maj','May'],'06':['jun','June'],'10':['oktobar','October']};
 return month?'The Electrical Experimenter · '+t(labels[month][0],labels[month][1])+' 1919'+(en?'':'.'):'';
}
const sourceLinkLabel=u=>originalIssueLabel(u)|| (u.includes('en.wikisource.org')?'Wikisource':u.includes('wikisource.org')?(u.includes('oldid=')?t('Verzija na Vikizvorniku','Wikisource revision'):t('Vikizvornik','Wikisource')):u.includes('digitalna.nb.rs')?t('Digitalna Narodna biblioteka Srbije','Digital National Library of Serbia'):u.includes('digital.bms.rs')?t('Digitalna Biblioteka Matice srpske','Digital Matica Srpska Library'):u.includes('pretraziva.rs')?t('Pretraživa (digitalni snimak)','Pretraživa (digitized scan)'):u.includes('archive.org')?'Internet Archive':u.includes('commons.wikimedia.org')||u.includes('upload.wikimedia.org')?'Wikimedia Commons':u.includes('etno.pmf.ukim.mk')?t('Institut za etnologiju i antropologiju, Skoplje','Institute of Ethnology and Anthropology, Skopje'):u.includes('dositej.unilib.rs')?t('Digitalna zbirka Dositeja Obradovića','Dositej Obradović digital collection'):u.includes('svetlostistine.org')?t('Svetlost istine (digitalno izdanje)','Svetlost istine (digital edition)'):u.includes('numdam.org')?'Numdam':u.includes('marxists.org')?'Marxists Internet Archive':u.includes('sofiografskaskola.com')?t('Sofiografska škola (PDF)','Sofiografska škola (PDF)'):t('Digitalni izvor','Digital source'));
function provenanceLinks(urls){
 return urls.map((u)=>link(u,sourceLinkLabel(u))).filter(Boolean).join(' · ');
}
function conditionsOfUse(w){
 let sr='',english='',links=[];
 const src=sourceUrl(w)||'',rights=String(w.rights||'');
 if(rights.includes('CC BY-SA')||src.includes('wikisource.org')){
  sr='Autorski tekst i doprinosi digitalnom prepisu imaju zaseban pravni status. '+(w.original_language==='en'?'Engleski prepis sa Wikisource-a':hasReadingEdition(w)?'Raniji prepis sa Vikizvornika':'Prepis sa Vikizvornika')+' koristi se prema licenci CC BY-SA; navode se autor, izvor i verzija prepisa.';
  english='The authorial text and contributions to its digital transcription have distinct rights. '+(hasReadingEdition(w)?'The earlier Wikisource transcription':'The Wikisource transcription')+' is governed by CC BY-SA; the author, source and transcription revision are attributed.';
  links.push(link('https://creativecommons.org/licenses/by-sa/4.0/','CC BY-SA 4.0'),link('https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use',t('Uslovi Vikimedije','Wikimedia Terms of Use')));
 }else if(rights.includes('NBS digital-object terms')){
  sr='Digitalni objekat podložan je uslovima Narodne biblioteke Srbije, uključujući ograničenje komercijalne upotrebe. Navesti autora i izvor.';
  english='The digitized object is subject to National Library of Serbia terms, including a restriction on commercial use. Cite the author and source.';
  links.push(link('https://digitalna.nb.rs/Terms.jsp',t('Uslovi Narodne biblioteke Srbije','National Library of Serbia terms')));
 }else if(rights.includes('public domain in Serbia')||rights.includes('first-edition public-domain text')){
  sr='Prikazan je izvorni autorski tekst. Prava na digitalne snimke i urednički materijal zasebnih izdanja određuju uslovi izvora.';
  english='The original authorial text is reproduced. Rights in digitized images and editorial material of separate editions are governed by the source’s terms.';
 }else{
  sr='Autorski tekst, digitalni snimak i urednički materijal kasnijeg izdanja imaju zaseban pravni status. Merodavni su uslovi izvora i propisi zemlje upotrebe; navesti autora i izdanje.';
  english='The authorial text, digital images and editorial material of later editions have separate rights. Source terms and the law of the country of use apply; cite the author and edition.';
 }
 sr+=' Za imovinska prava autora u Srbiji važi opšti rok od 70 godina nakon smrti autora (čl. 102).';
 english+=' The general term for the author’s economic rights in Serbia is 70 years after the author’s death (Art. 102).';
 links.push(link('https://www.wipo.int/wipolex/en/legislation/details/19376',t('Zakon o autorskom i srodnim pravima','Law on Copyright and Related Rights')));
 if(src.includes('numdam.org'))links.push(link('https://www.numdam.org/reuse/',t('Uslovi korišćenja Numdam-a','Numdam reuse terms')));
 if(src.includes('digitalna.nb.rs')&&!rights.includes('NBS digital-object terms'))links.push(link('https://digitalna.nb.rs/Terms.jsp',t('Uslovi Narodne biblioteke Srbije','National Library of Serbia terms')));
 if(['T203','T204','T257','T258','T261'].includes(w.id)){
  sr+=' Status prava za ponovnu upotrebu u SAD nije utvrđen.';
  english+=' Rights for reuse in the United States have not been established.';
 }
 return '<p>'+esc(t(sr,english))+'</p>'+(links.filter(Boolean).length?'<p class="rights-links">'+links.filter(Boolean).join(' · ')+'</p>':'');
}
function workProvenance(w){
 const currentSrc=sourceUrl(w),hasReading=hasReadingEdition(w);
 const rawRevisionSet=new Set(revisionList(w.raw_source_revisions));
 const currentRevisions=revisionList(w.revision_urls).filter(u=>!hasReading||currentSrc.includes('wikisource.org')||!rawRevisionSet.has(u)||!u.includes('wikisource.org'));
 const other=distinctUrls(currentSrc,w.edition_additional_urls||[],currentRevisions);
 const sourceLinks=provenanceLinks(other);
 const rawSrc=w.raw_source_url||w.source_url;
 const rawLinks=distinctUrls(rawSrc,w.raw_source_additional_urls||[],revisionList(w.raw_source_revisions));
 const rawCitation=t(w.raw_edition_reference_sr||'',w.raw_edition_reference_en||w.raw_edition_reference_sr||'')||t('Digitalni izvor','Digital source');
 const archiveKind={wikisource:t('Digitalni prepis sa Vikizvornika','Wikisource digital transcription'),archive:t('Digitalizovano izdanje iz Internet Archive-a','Internet Archive digitized edition'),dositej:t('Digitalna TEI transkripcija','TEI digital transcription'),svetlostistine:t('Prepis digitalnog izdanja','Transcription of digital edition'),marxists:t('Digitalni prepis','Digital transcription'),scan:t('Prepis digitalnog snimka','Transcription of digitized edition')}[w.raw_source_kind]||t('Digitalni prepis','Digital transcription');
 const rawArchive=hasReading?'<details class="raw-input"><summary>'+t('Ranija tekstualna verzija (TXT)','Earlier text version (TXT)')+'</summary><p>'+esc(archiveKind)+'</p><p>'+esc(rawCitation)+'</p>'+((w.raw_source_incomplete||String(w.quality||'').includes('INCOMPLETE SOURCE'))?'<p class="archive-scope">'+t('Raniji prepis sadrži samo deo dela.','The earlier transcription contains only part of the work.')+'</p>':'')+'<p class="source-links">'+provenanceLinks(rawLinks)+'</p><p><a href="'+rawPath(w)+'" download>'+t('Preuzmi raniju tekstualnu verziju (TXT)','Download earlier text version (TXT)')+'</a></p></details>':'';
 const reverse=w.original_language==='en',abridged=hasAbridgedEdition(w),foreignFrench=w.original_language==='fr'&&/^corpus\/original\/T\d+\.fr\.txt$/.test(w.original_path||''),foreignGerman=w.original_language==='de'&&/^corpus\/original\/T\d+\.de\.txt$/.test(w.original_path||''),foreignOriginal=foreignFrench||foreignGerman;
 const textType=foreignGerman?t('Nemački izvornik','German original'):foreignFrench?t('Francuski izvornik','French original'):reverse?(w.historical_translation?t('Istorijski engleski prevod','Historical English translation'):t('Izvorni engleski tekst','English original'))+(abridged?t(' (sa izostavljanjima)',' (abridged)'):''):hasReading?t('Čitalačko izdanje','Reading edition'):t('Digitalni prepis','Digital transcription');
 const colophon=en?(w.source_colophon_en||w.source_colophon_display_en||w.source_colophon_sr||''):displaySr(w.source_colophon_sr||w.source_colophon_en||'');const originalPublication=colophon&&!w.source_colophon_in_edition?'<p class="source-colophon">'+esc(colophon)+'</p>':'';
 const credit=bilingual(w,'translation_credit')||(reverse?t('Theoria; srpski prevod.','Theoria; Serbian translation.'):/AI-assisted/i.test(w.translation_attribution||'')?t('Theoria; digitalni prevod uz pomoć veštačke inteligencije.','Theoria; AI-assisted digital translation.'):t('Theoria; engleski prevod.','Theoria; English translation.'));
 const tx=foreignFrench?'<h3>'+t('Prevodi','Translations')+'</h3><p>'+esc(t(w.translation_attribution_sr||'',w.translation_attribution||''))+'</p><p><a href="'+workPath(w,'sr')+'" download>'+t('Preuzmi srpski prevod (TXT)','Download Serbian translation (TXT)')+'</a> · <a href="'+workPath(w,'en')+'" download>'+t('Preuzmi engleski prevod (TXT)','Download English translation (TXT)')+'</a></p>':hasReaderLanguages(w)?'<h3>'+(reverse?t('Srpski prevod','Serbian translation'):t('Engleski prevod','English translation'))+(abridged?(w.translation_scope==='localized_condensation'?t(' (sa dva sažeta odlomka)',' (two condensed passages)'):t(' (sa izostavljanjima)',' (abridged)')):'')+'</h3><p>'+esc(credit)+' '+link('https://github.com/serbian-literature/theoria/blob/main/corpus/editorial-methodology.md',t('Urednička metodologija','Editorial methodology'))+'</p><p><a href="'+workPath(w,reverse?'sr':'en')+'" download>'+ (abridged?(w.translation_scope==='localized_condensation'?t('Preuzmi prevod (TXT)','Download translation (TXT)'):t('Preuzmi prevod sa izostavljanjima (TXT)','Download abridged translation (TXT)')):t('Preuzmi prevod (TXT)','Download translation (TXT)'))+'</a></p>':'';
 const originalDownload=foreignGerman?t('Preuzmi nemački izvornik (TXT)','Download German original (TXT)'):foreignFrench?t('Preuzmi francuski izvornik (TXT)','Download French original (TXT)'):reverse?(w.historical_translation?t('Preuzmi istorijski engleski prevod (TXT)','Download historical English translation (TXT)'):abridged?t('Preuzmi engleski izvornik sa izostavljanjima (TXT)','Download abridged English original (TXT)'):t('Preuzmi engleski izvornik (TXT)','Download English original (TXT)')):t('Preuzmi srpski tekst (TXT)','Download Serbian text (TXT)');
 return '<section class="provenance"><h2>'+t('Izvor i izdanje','Source and edition')+'</h2><h3>'+textType+'</h3><p class="edition-reference">'+esc(editionReference(w))+'</p>'+originalPublication+(workDate(w)?'<p class="dating-basis">'+t('Datovanje: ','Dating: ')+esc(chronologyLabel(w))+'</p>':'')+'<p class="source-links">'+sourceLinks+'</p><p><a href="'+(foreignOriginal?w.original_path:workPath(w,reverse?'en':'sr'))+'" download>'+originalDownload+'</a></p>'+rawArchive+tx+'<h3>'+t('Uslovi korišćenja','Terms of use')+'</h3>'+conditionsOfUse(w)+(globalThis.TheoriaSearch?globalThis.TheoriaSearch.citationButtons(w,searchOptions()):'')+'</section>';
}

// Content-addressed references are independent of text order, UI script and reader layout.
function appendSourceFigure(target,w,lang,text){for(const item of w.source_figures||[]){const sourceMark=item['match_'+lang];const mark=lang==='sr'&&effectiveReaderScript(w)==='Latn'?translateScript(sourceMark,'Latn'):sourceMark;if(!String(text).trim().startsWith(mark)||!/^art\/source\/T\d+-[a-z0-9-]+\.jpg$/.test(item.path))continue;const figure=document.createElement('figure');figure.className='source-figure';figure.style.cssText='margin:1em auto;text-align:center;max-width:100%'; const img=document.createElement('img');img.src=item.path;img.alt=lang==='en'?item.alt_en:displaySr(item.alt_sr);img.width=item.width;img.height=item.height;img.loading='lazy';img.style.cssText='max-width:100%;height:auto;object-fit:contain';figure.append(img);target.append(figure);}}
function paragraphPassages(raw){return globalThis.TheoriaPassages.paragraphPassages(raw)}
function passageHref(w,lang,id){return globalThis.TheoriaPassages.passageHref(w,lang,id)}
function evidencePassageHref(w,lang,quote,paragraphId=''){
 return globalThis.TheoriaPassages?TheoriaPassages.evidencePassageHref(w,lang,quote,paragraphId):href(w);
}
const citationRecords=new WeakMap();
let textVersions=[],collectionSources=[],authorReferences=[];
const validTextVersion=v=>v&&/^T\d+$/.test(v.work_id||'')&&['sr','en','fr','de'].includes(v.lang)&&/^corpus\/(?:(?:sr|sr_reading|en)\/T\d+\.txt|original\/T\d+\.(?:fr|de)\.txt)$/.test(v.path||'')&&/^[0-9a-f]{40}$/.test(v.commit||'')&&/^[0-9a-f]{64}$/.test(v.sha256||'')&&/^[0-9a-f]{40}$/.test(v.blob_sha||'');
async function verifiedTextVersion(w,lang,raw){
 const candidates=textVersions.filter(v=>validTextVersion(v)&&v.work_id===w.id&&v.lang===lang&&v.path===workPath(w,lang));
 if(!candidates.length||!globalThis.crypto?.subtle)return null;
 try{
  // The decoded response is encoded as UTF-8 and compared to the exact byte
  // hash of the pinned file. Any future BOM/invalid encoding or altered bytes
  // fail verification and the immutable source link is omitted.
  const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))].map(x=>x.toString(16).padStart(2,'0')).join('');
  return candidates.find(v=>sha===v.sha256)||null;
 }catch{return null;}
}
function sourceLineStarts(raw){
 const starts=[0];for(const m of raw.matchAll(/\r\n|\r|\n/g))starts.push(m.index+m[0].length);return starts;
}
function archivedPassage(version,p,raw,starts=sourceLineStarts(raw)){
 if(!version)return null;
 if(Array.isArray(p.archiveLines)&&p.archiveLines.length===2)return {commit:version.commit,path:version.path,startLine:p.archiveLines[0],endLine:p.archiveLines[1],sha256:version.sha256};
 const lineAt=x=>{let lo=0,hi=starts.length;while(lo<hi){const mid=(lo+hi)>>>1;if(starts[mid]<=x)lo=mid+1;else hi=mid;}return lo;};
 const startLine=lineAt(p.start),endLine=lineAt(Math.max(p.start,p.end-1));
 return {commit:version.commit,path:version.path,startLine,endLine,sha256:version.sha256};
}
function archivedHref(v){
 return v?'https://github.com/serbian-literature/theoria/blob/'+v.commit+'/'+v.path+'#L'+v.startLine+'-L'+v.endLine:'';
}
function compactPassageQuote(p){
 const text=p.text.trim();
 if(text.length<=360)return text;
 // An exact excerpt from the center of a longer paragraph helps recover its
 // location after minor changes elsewhere. Do not reconstruct altered text.
 const start=Math.max(0,Math.floor((text.length-260)/2)),end=Math.min(text.length,start+260);
 return text.slice(start,end).replace(/^\S*\s+/u,'').replace(/\s+\S*$/u,'').trim()||text.slice(start,end).trim();
}
function durableParagraphHref(w,lang,p,v){
 let href=evidencePassageHref(w,lang,compactPassageQuote(p),p.id);
 if(v)href+='?rev='+v.commit+'&path='+encodeURIComponent(v.path)+'&lines='+v.startLine+'-'+v.endLine;
 return href;
}
function parseReaderPassage(hash){
 return globalThis.TheoriaPassages?.parsePassageHash(hash)||null;
}
function indexedQuote(w,req){
 if(req.quote)return req.quote;
 function collect(items){return items.flatMap(c=>Array.isArray(c.evidence)?c.evidence:(c.sides||[]).flatMap(s=>s.evidence||[]));}
 const all=[...collect(concepts),...collect(polemics),...collect(intraConflicts),...authorReferences];
 return all.filter(e=>e.work_id===w.id).map(e=>e['quote_'+req.lang]).find(q=>q&&'q-'+TheoriaPassages.digest(q)===req.quoteId)||'';
}
// Inline names are exact spans in already reviewed reference excerpts (corpus/references.json).
// No corpus-wide name matcher: original byte hashes, work/paragraph identity and the exact excerpt are required.
const reviewedReferenceTerms = {"ref-t124-7f4a8917e6e0":{"sr":"Богдана Поповића","en":"Bogdan Popović"},"ref-t031-106fd962604a":{"sr":"Богдан Поповић"},"ref-t031-c27b8b6399cc":{"sr":"Богдан Поповић"},"ref-t112-1d7ed6280702":{"sr":"Богдана Поповића","en":"Bogdan Popović"},"ref-t212-8209923aaa18":{"sr":"Богдан Поповић","en":"Bogdan Popović"},"ref-t216-bea2415a69fb":{"sr":"Богдан Поповић","en":"Bogdan Popović"},"ref-t224-a9f36c05880e":{"sr":"Богдана Поповића","en":"Bogdan Popović"},"ref-t045-ada02bc19b21":{"sr":"Bogdan Popović"},"ref-t129-2794d08c5196":{"sr":"Димитрије Туцовић"},"ref-t031-71ebf8bffec4":{"sr":"Доситеј Обрадовић"},"ref-t031-cdc88083e55c":{"sr":"Доситеј Обрадовић"},"ref-t038-0c5ab46bdf53":{"sr":"Доситеј Обрадовић","en":"Dositej Obradović"},"ref-t061-416eb364cb1a":{"sr":"Доситеј Обрадовић","en":"Dositej Obradović"},"ref-t062-1cf060f9e4c3":{"sr":"Доситеј Обрадовић","en":"Dositej Obradović"},"ref-t180-80eacdaf3533":{"sr":"Доситеј Обрадовић","en":"Dositej Obradović"},"ref-t228-5e2c9fcf115f":{"sr":"Доситије","en":"Dositej"},"ref-t266-6f8445523390":{"sr":"Доситијем"},"ref-t269-ac099902c716":{"sr":"Доситија","en":"Dositej"},"ref-t272-0c2d6ac97407":{"sr":"Доситија","en":"Dositej"},"ref-t143-f252de886324":{"sr":"Доситија Обрадовића","en":"Dositej Obradović"},"ref-t002-cb25beabd462":{"sr":"Доситеј Обрадовић","en":"Dositej Obradović"},"ref-t023-b448c87fb187":{"sr":"Доситије","en":"Dositej"},"ref-t088-d096cab52578":{"sr":"Доситејеве","en":"Dositej"},"ref-t039-da391a209ae3":{"sr":"Драга Дејановић","en":"Draga Dejanović"},"ref-t127-784849c7b5b2":{"sr":"Дучић","en":"Dučić"},"ref-t127-a7f150d05b37":{"sr":"Дучић","en":"Dučić"},"ref-t014-7a259fe2111e":{"sr":"Дучић","en":"Dučić"},"ref-t031-26a3cb0c715b":{"sr":"Јована Дучића"},"ref-t039-498174ada9ec":{"sr":"Јована Дучића","en":"Jovan Dučić"},"ref-t113-a553deb33a1e":{"sr":"Јован Дучић","en":"Jovan Dučić"},"ref-t179-542f0fa7359b":{"sr":"Јован Дучић","en":"Jovan Dučić"},"ref-t221-203f64291233":{"sr":"Јованом Дучићем","en":"Jovan Dučić"},"ref-t045-46c669e8ad9b":{"sr":"Jovan Dučić"},"ref-t052-10cbaf1aa813":{"sr":"Дучића","en":"Dučić"},"ref-t031-2ee5a0944ea4":{"sr":"Јована Хаџића"},"ref-t031-a5685c71e433":{"sr":"Јован Хаџић"},"ref-t038-33361ae76dde":{"sr":"Јовану Хаџићу","en":"Jovan Hadžić"},"ref-t065-28c9fedc320d":{"sr":"Јованом Хаџићем","en":"Jovan Hadžić"},"ref-t045-3f3a6883f012":{"sr":"Jovan Hadžić"},"ref-t269-065ece7aeda0":{"sr":"Светићем","en":"Svetić"},"ref-t272-7fd90ebe35f0":{"sr":"Светић","en":"Svetić"},"ref-t006-8556884b53d9":{"sr":"Светића","en":"Svetić"},"ref-t006-df5974be1937":{"sr":"Јована Хаџића","en":"Jovan Hadžić"},"ref-t045-dff78418e2db":{"sr":"Skerlić"},"ref-t130-501df7745ea6":{"sr":"Скерлић"},"ref-t031-fbae70f106bb":{"sr":"Стеријина"},"ref-t222-c384a2c0f0f6":{"sr":"Стерија"},"ref-t271-920b8dcfe45e":{"sr":"Јована Стерије Поповића","en":"Jovan Sterija Popović"},"ref-t272-e73252eee009":{"sr":"Стерија","en":"Sterija"},"ref-t275-08c4d8e69ca4":{"sr":"Стерија"},"ref-t143-866e4d13d472":{"sr":"Јована Стерије Поповића","en":"Jovan Sterija Popović"},"ref-t031-deb07f000fbe":{"sr":"Лаза Костић"},"ref-t036-ccaa5136a2e8":{"sr":"Лаза Костић","en":"Laza Kostić"},"ref-t063-257ff30ed854":{"sr":"Лазе Костића","en":"Laza Kostić"},"ref-t178-2d0d3cfa8017":{"sr":"Лазе Костића","en":"Laza Kostić"},"ref-t215-d3c076b99fa6":{"sr":"Лазу Костића","en":"Laza Kostić"},"ref-t228-fb52d8404d1f":{"sr":"Лаза Костић","en":"Laza Kostić"},"ref-t107-2ddf254ced3c":{"sr":"Костића","en":"Kostić"},"ref-t265-764a9ae573f6":{"sr":"Костића","en":"Laza Kostić"},"ref-t008-0673ce349b58":{"sr":"Костића","en":"Kostić"},"ref-t120-0c4531964039":{"sr":"Недића","en":"Nedić"},"ref-t031-5f5003cccde6":{"sr":"Љубомиру Недићу"},"ref-t037-f65afbe6cee6":{"sr":"Љубомир Недић","en":"Ljubomir Nedić"},"ref-t038-3a1f113dd157":{"sr":"Љубомир Недић","en":"Ljubomir Nedić"},"ref-t174-3f0c126e3800":{"sr":"Љубомира Недића","en":"Ljubomir Nedić"},"ref-t224-fb7f306ec5c6":{"sr":"Недић","en":"Nedić"},"ref-t225-4a2c8122384f":{"sr":"Недића","en":"Nedić"},"ref-t225-afae1712a6aa":{"sr":"Недић","en":"Nedić"},"ref-t228-26e6cfea1c68":{"sr":"Љубомир Недић","en":"Ljubomir Nedić"},"ref-t045-f58e63a5120c":{"sr":"Ljubomir Nedić"},"ref-t278-29b768bb8dc5":{"sr":"Недића"},"ref-t031-614d40debfa5":{"sr":"Павле Поповић"},"ref-t031-f947f9c4c19c":{"sr":"Павле Поповић"},"ref-t062-3245472a7307":{"sr":"Павле Поповић","en":"Pavle Popović"},"ref-t260-f462f3819396":{"sr":"П. Поповић","en":"P. Popović"},"ref-t262-ff05ae1b2903":{"sr":"Павлом Поповићем","en":"Pavle Popović"},"ref-t143-0ffe0586a84e":{"sr":"Павле Поповић","en":"Pavle Popović"},"ref-t144-710c4e13658f":{"sr":"Павле Поповић"},"ref-t231-0ab2d1f21ac9":{"sr":"Павле Поповић","en":"Pavle Popović"},"ref-t031-d8b455c2131f":{"sr":"Петар Кочић"},"ref-t036-bb7466224406":{"en":"Kočić"},"ref-t038-adb8289e5aef":{"sr":"Петар Кочић","en":"Petar Kočić"},"ref-t060-c8a7cb2ec3e0":{"sr":"Петра Кочића","en":"Petar Kočić"},"ref-t115-60fe3f6ffb5e":{"sr":"Петра Кочића","en":"Petar Kočić"},"ref-t175-e74e36d9b985":{"sr":"Петра Кочића","en":"Petar Kočić"},"ref-t211-39130cb5ade0":{"sr":"Петра Кочића","en":"Petar Kočić"},"ref-t181-a43f25a445d4":{"sr":"Винавер","en":"Vinaver"},"ref-t190-8512e769f013":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t190-c5cb6a5b00fd":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t031-7086f8dd602c":{"sr":"Светозар Марковић"},"ref-t031-f584639f057c":{"sr":"Светозара Марковића"},"ref-t199-f24e0de4f5b1":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t200-ccca8c61b89c":{"sr":"Светозара Марковића","en":"Svetozar Marković"},"ref-t212-c45d5b8c2d70":{"sr":"Светозара Марковића","en":"Svetozar Marković"},"ref-t223-7bd0851ec112":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t225-6b4bd194d0a1":{"sr":"Светозара Марковића","en":"Svetozar Marković"},"ref-t228-4df91fd51d6c":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t118-79f702dee141":{"sr":"Св. Марковића","en":"Svetozar Marković"},"ref-t045-e6825c9a880f":{"sr":"Svetozar Marković"},"ref-t269-a76c6e9bb61a":{"sr":"Светозар Марковић","en":"Svetozar Marković"},"ref-t275-e250908cabc9":{"sr":"Светозар Марковић"},"ref-t033-eb97bd94f3d0":{"sr":"Тихомир\nЂорђевић"},"ref-t263-90ac3d901a68":{"sr":"Тихомир Ђорђевић"},"ref-t033-279a94f545ad":{"sr":"Веселин\nЧајкановић"},"ref-t270-a28b39b232f1":{"sr":"В. Чајкановић","en":"V. Čajkanović"},"ref-t005-a3279445f0a4":{"sr":"В. Ст. Караджића","en":"V. St. Karadžić"},"ref-t007-4a75bf508af2":{"sr":"Вука Стефановића Караџића","en":"Vuk Stefanović Karadžić"},"ref-t031-34b2f827ac37":{"sr":"Вук Караџић"},"ref-t037-ecbd7e2ca1a0":{"sr":"Вука Караџића","en":"Vuk Karadžić"},"ref-t038-43df37125946":{"sr":"Караџић","en":"Karadžić"},"ref-t038-e93ce33890c4":{"sr":"Вука Караџића","en":"Vuk Karadžić"},"ref-t061-48e378d861df":{"sr":"Караџић","en":"Karadžić"},"ref-t065-1e1692f9f711":{"sr":"Вука Караџића","en":"Vuk Karadžić"},"ref-t178-2fc7bbd40d51":{"sr":"Вука Караџића","en":"Vuk Karadžić"},"ref-t214-077d6fe99a06":{"sr":"Вука Караџића","en":"Vuk Karadžić"},"ref-t267-d3fd538e5460":{"sr":"Вукових"},"ref-t268-5a392ab18685":{"sr":"Вуку Караџићу"},"ref-t269-46f5527485ce":{"sr":"Вукова","en":"Vuk"},"ref-t270-8e278989e8c9":{"sr":"Вукова","en":"Vuk"},"ref-t119-6ba6f55ef4ed":{"sr":"Вук Стефановић Караџић","en":"Vuk Stefanović Karadžić"},"ref-t143-366f6cce7a39":{"en":"Vuk"},"ref-t149-79d1722c25e3":{"sr":"Вук Караџић","en":"Vuk Karadžić"},"ref-t158-19b3f17f780a":{"sr":"Вукове","en":"Vuk"},"ref-t161-eab7645e0475":{"sr":"Вук","en":"Vuk"},"ref-t163-ce3300c4f962":{"sr":"Вук","en":"Vuk"},"ref-t164-14d9ba7a27b0":{"sr":"Вук","en":"Vuk"},"ref-t131-868dba5c5264":{"sr":"Vuk St. Karadžić"},"ref-t031-bc62eaca776d":{"sr":"Ђуро Даничић"},"ref-t037-68a6b9132e91":{"sr":"Ђуре Даничића","en":"Đura Daničić"},"ref-t038-67ba96d89eef":{"sr":"Ђуро Даничић","en":"Đuro Daničić"},"ref-t065-380d87689c21":{"sr":"Даничић","en":"Daničić"},"ref-t178-6724512fdd63":{"sr":"Ђуре Даничића","en":"Đura Daničić"},"ref-t109-a1640c705f9e":{"sr":"Даничић","en":"Daničić"},"ref-t265-b3f1ed5f48ce":{"sr":"Даничића","en":"Daničić"},"ref-t274-92928a2386bc":{"sr":"Даничића"},"ref-t119-eab7e7d5e9c3":{"en":"Daničić"},"ref-t138-444249ecbe9c":{"sr":"Даничић","en":"Daničić"},"ref-t148-9d97a9585a27":{"sr":"Ђура\nДаничић","en":"Đura Daničić"},"ref-t149-6d397ca8388e":{"sr":"Ђура Даничић","en":"Đura Daničić"},"ref-t161-1901bccb89fd":{"sr":"Даничић","en":"Daničić"},"ref-t281-41f554f02db4":{"sr":"Даничић","en":"Daničić"},"ref-t281-13e469bf7c66":{"sr":"Вук","en":"Vuk"},"ref-t281-409430605a21":{"sr":"Вук","en":"Vuk"},"ref-t269-ad734d089fa3":{"sr":"Стојан Новаковић","en":"Stojan Novaković"},"ref-t287-9e40f7b8fe94":{"sr":"Доситије","en":"Dositej"},"ref-t269-977c99977f4d":{"sr":"Кујунџић","en":"Kujundžić"},"ref-t311-0dde2c127be5":{"en":"Dučić"},"ref-t463-dejanovic":{"sr":"Д. Дејановића","en":"D. Dejanović"},"ref-t127-42b9a737a72b":{"sr":"Дучић","en":"Dučić"},"ref-t127-da0b177de0f7":{"sr":"Дучић","en":"Dučić"},"ref-t127-aabe560373ca":{"sr":"Дучићева","en":"Dučić"},"ref-t127-6bf4e190e820":{"sr":"Дучићева","en":"Dučić"},"ref-t127-43aa7926cf9f":{"sr":"Дучић","en":"Dučić"}};
const T127NamedPassages={
 sr:{hash:'147be3ae5b0a9ad1a22d0352c94fe92b21752a86100d4782bfa76600cf013953',du:'p-339f1a345568332e-1 p-4c7d286ad70e8c81-1 p-90675c2c609be467-1 p-67e430d0c993372b-1 p-e176204e173d2a4b-1 p-e39b59924de63f69-1 p-3771dc1a9b1bd160-1'.split(' '),dante:'p-e176204e173d2a4b-1',keats:'p-3771dc1a9b1bd160-1'},
 en:{hash:'da12c9fafe33c886c74f5430b4f3204af942398ea1ab0fc3050138c2926b98b9',du:'p-3d5f5c6e46975f94-1 p-ac8cfdfe26596902-1 p-8351ca3fc1b158cf-1 p-1dd13cd108c5d0b7-1 p-cfe152c404dde350-1 p-d3211d132487dee3-1 p-e1318802f970c158-1'.split(' '),dante:'p-cfe152c404dde350-1',keats:'p-e1318802f970c158-1'}
};
function inlineReferenceLabel(name,external=false){return (external?t('Identifikovana ličnost: ','Identified person: '):t('Provereno pominjanje: ','Verified reference: '))+name;}
function wrapInlineReference(span,start,end,ref){
 const walker=document.createTreeWalker(span,NodeFilter.SHOW_TEXT);let offset=0,node;
 while(node=walker.nextNode()){
  const a=offset,b=offset+node.length;offset=b;
  if(start<a||end>b)continue;
  // Avoid nesting links or interacting with source/translator notes and hidden apparatus.
  if(node.parentElement.closest('a,button,.word,.source-footnote-trigger,[hidden],.source-apparatus-hidden,.math-display,.katex'))return false;
  const r=document.createRange();r.setStart(node,start-a);r.setEnd(node,end-a);
  const link=document.createElement('a');link.className='verified-inline-reference';link.href=ref.href;link.title=inlineReferenceLabel(ref.name,ref.external);link.dataset.referenceId=ref.id;
  link.setAttribute('aria-label',link.title+' · '+r.toString());
  if(ref.external){link.target='_blank';link.rel='noopener noreferrer';}
  r.surroundContents(link);return true;
 }return false;
}
function linkVerifiedMentions(span,w,lang,p,version,rows){
 if(!version||!['sr','en'].includes(lang)||w._rawEdition||(!rows.length&&w.id!=='T127'))return;
 const display=span.textContent, raw=p.text, matches=[];
 const transform=v=>lang==='sr'?sourceDisplayText(w,v):v;
 const push=(start,end,ref)=>{if(start>=0&&end>start&&!matches.some(m=>m.start<end&&m.end>start))matches.push({start,end,ref});};
 const refmatch=(r,term)=>{
  const quote=r['quote_'+lang];if(!quote||!term||version.sha256!==(lang==='sr'?r.source_sha256:r.en_sha256)||!(raw.includes(quote)))return;
  const q=transform(quote),m=transform(term),at=display.indexOf(q),idx=q.indexOf(m);
  if(at<0||idx<0||display.indexOf(q,at+q.length)>=0||q.indexOf(m,idx+m.length)>=0)return;
  push(at+idx,at+idx+m.length,{id:r.id,href:writerHref(r.target_author),name:authorLabelByName(r.target_author),external:false});
 };
 for(const r of rows){const term=reviewedReferenceTerms[r.id]?.[lang];if(term)refmatch(r,term);}
 // Additional individually inspected T127 contexts. Hash and paragraph IDs are
 // for the exact Serbian transcription and English translation; external poets
 // are linked to verified Library of Congress / Getty authority records.
 if(w.id==='T127'&&version.sha256===T127NamedPassages[lang].hash){
  const c=T127NamedPassages[lang], add=(terms,ref)=>{
   for(const term of terms){const m=transform(term),pattern=new RegExp('(?<![\\p{L}\\p{M}])'+m.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{M}])','gu');
    for(const it of display.matchAll(pattern))push(it.index,it.index+m.length,ref);}
  };
  if(c.du.includes(p.id)){
   const r=rows.find(r=>r.target_author==='Jovan Dučić');
   if(r)add(lang==='sr'?['Дучић','Дучића','Дучићева']:['Dučić'],{id:(authorReferences.find(q=>q.work_id==='T127'&&q.target_author==='Jovan Dučić'&&q['paragraph_id_'+lang]===p.id)||r).id,href:writerHref(r.target_author),name:authorLabelByName(r.target_author),external:false});
  }
  if(c.dante===p.id)add(lang==='sr'?['Дантеову','Данте']:['Dante'],{id:'T127-Dante',href:'https://www.getty.edu/vow/ULANFullDisplay?find=&nation=&role=&subjectid=500265888',name:t('Dante Aligijeri','Dante Alighieri'),external:true});
  if(c.keats===p.id)add(lang==='sr'?['Китса']:['Keats'],{id:'T127-Keats',href:'https://authorities.loc.gov/authority/n80035884?searchFields=lccn',name:t('Džon Kits','John Keats'),external:true});
 }
 // Work from right to left, preserving all canonical content and offsets.
 for(const m of matches.sort((a,b)=>b.start-a.start))wrapInlineReference(span,m.start,m.end,m.ref);
}
function paragraphCitation(w,lang,p,href,archive,quotedText,sourceNote=false){
 const source=editionReference(w).replace(/\.+$/,'');
 const identity=t('digitalni pasus','digital paragraph')+' '+p.id;
 const canonicalAuthor=lang==='en'?(w.author_latn||w.author_sr):(w.author_sr||w.author_latn);
 const nativeTitle=w.title_sr||w.title_latn;
 const citedTitle=lang==='en'&&w.title_en?w.title_en+' ['+nativeTitle+']':nativeTitle;
 const editionType=w._rawEdition?t('Raniji prepis','Earlier transcription'):hasReadingEdition(w)?t('Čitalačko izdanje','Reading edition'):t('Digitalni prepis','Digital transcription');
 const translated=globalThis.TheoriaPhilology?.role(w._baseWork||w,lang)==='translation';
 const languageNote=translated?(lang==='en'?t('Engleski prevod','English translation'):t('Srpski prevod','Serbian translation')):'';
 const translator=translated?(bilingual(w,'translation_credit')||t(w.translation_attribution_sr||w.translation_attribution||'',w.translation_attribution||w.translation_attribution_sr||'')):' ';
 const status=ocrUncertain(w)?' ('+t('OCR – moguće greške','OCR – possible errors')+')':'';
 const notes=[languageNote,translator.trim(),sourceNote?t('Izvorna napomena','Source note'):''].filter(Boolean).join('; ');
 const reference=canonicalAuthor+', '+citedTitle+'. '+source+'. '+editionType+status+'. '+(notes?notes+'. ':'')+identity+(archive?' ('+t('verzija','version')+' '+archive.commit.slice(0,12)+')':'')+'. Theoria.'+(href?' '+href:'');
 const sourceLink=sourceUrl(w);
 return '“'+String(quotedText).trim()+'”\n\n'+reference+(safeUrl(sourceLink)?'\n'+t('Izvor izdanja','Edition source')+': '+sourceLink:'')+(archive?'\n'+t('Arhivirana verzija teksta (digitalni redovi)','Archived text version (digital lines)')+': '+archivedHref(archive):'');
}
function passageControls(w,lang,p,archive,copyText=p.text,sourceNote=false){
 const wrap=document.createElement('span');wrap.className='passage-tools';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',t('Citiranje pasusa','Cite paragraph'));
 const sign=document.createElement('span');sign.className='paragraph-sign';sign.setAttribute('aria-hidden','true');
 const button=document.createElement('button');button.type='button';button.className='passage-copy';button.dataset.cite='true';button.title=t('Kopiraj ili citiraj pasus','Copy or cite paragraph');button.setAttribute('aria-label',button.title);button.setAttribute('aria-haspopup','menu');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','passage-copy-menu');
 const href=['sr','en'].includes(lang)?'https://serbian-literature.github.io/theoria/?lang='+encodeURIComponent(uiLang())+passageHref(w,lang,p.id)+(w._rawEdition?'?edition=raw':''):archivedHref(archive);
 citationRecords.set(button,{copyText:String(copyText).trim(),href,citation:()=>paragraphCitation(w,lang,p,href,archive,copyText,sourceNote)});wrap.append(sign,button);return wrap;
}
let activePassageMenu=null,copyAnnouncementTimer=0;
function announcePassageCopy(){
 let message=$('#passage-copy-confirm');if(!message){message=document.createElement('div');message.id='passage-copy-confirm';message.setAttribute('role','status');document.body.append(message);}
 message.textContent=t('Kopirano.','Copied.');clearTimeout(copyAnnouncementTimer);copyAnnouncementTimer=setTimeout(()=>message.remove(),1800);
}
function dismissPassageMenu(restore=false){
 const current=activePassageMenu;if(!current)return;activePassageMenu=null;current.menu.remove();current.button.setAttribute('aria-expanded','false');if(restore&&current.button.isConnected)current.button.focus({preventScroll:true});
}
function openPassageMenu(button){
 const record=citationRecords.get(button);if(!record)return;
 if(activePassageMenu?.button===button){dismissPassageMenu(true);return;}
 dismissPassageMenu();
 const menu=document.createElement('div');menu.id='passage-copy-menu';menu.className='passage-copy-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',t('Kopiranje i citiranje','Copy and cite'));
 const options=[['copyText',t('Kopiraj tekst','Copy text')],['href',t('Kopiraj direktan link','Copy direct link')],['citation',t('Kopiraj akademski citat','Copy scholarly citation')]];
 for(const [action,label] of options){
  const option=document.createElement('button');option.type='button';option.setAttribute('role','menuitem');option.textContent=label;option.disabled=!record[action];
  option.addEventListener('click',()=>{dismissPassageMenu(true);copyPassageCitation(button,action);});menu.append(option);
 }
 document.body.append(menu);activePassageMenu={menu,button};button.setAttribute('aria-expanded','true');
 const r=button.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
 menu.style.top=(r.bottom+h+8<=innerHeight?r.bottom+4:Math.max(8,r.top-h-4))+'px';
 const enabled=[...menu.querySelectorAll('button:not(:disabled)')];
 menu.addEventListener('keydown',e=>{const i=enabled.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismissPassageMenu(true);}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();enabled[(e.key==='Home'?0:e.key==='End'?enabled.length-1:(i+(e.key==='ArrowDown'?1:-1)+enabled.length)%enabled.length)]?.focus();}else if(e.key==='Tab')dismissPassageMenu(true);});
 enabled[0]?.focus({preventScroll:true});
}
document.addEventListener('click',e=>{if(activePassageMenu&&!activePassageMenu.menu.contains(e.target)&&!activePassageMenu.button.contains(e.target))dismissPassageMenu();},true);
window.addEventListener('resize',()=>dismissPassageMenu());window.addEventListener('scroll',e=>{if(activePassageMenu&&!activePassageMenu.menu.contains(e.target))dismissPassageMenu();},true);
function showCitationStatus(message,copyText='',archive=null){
 let status=$('#citation-status');if(!status){const host=$('.reader');if(!host)return;status=document.createElement('div');status.id='citation-status';status.className='citation-status';status.setAttribute('role','status');host.prepend(status);}
 status.replaceChildren(document.createTextNode(message));status.hidden=false;
 if(archive){const a=document.createElement('a');a.href=archivedHref(archive);a.target='_blank';a.rel='noopener noreferrer';a.textContent=t('Arhivirana verzija citiranog pasusa','Archived version of the cited paragraph');status.append(document.createTextNode(' '),a);}
 if(copyText){const field=document.createElement('textarea');field.value=copyText;field.readOnly=true;field.setAttribute('aria-label',t('Citat','Quotation'));status.append(field);field.focus();field.select();}
}
async function copyPassageCitation(button,action='copyText'){
 const record=citationRecords.get(button);if(!record)return;
 const value=record[action],text=typeof value==='function'?value():value;if(!text)return;
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);button.classList.add('copied');announcePassageCopy();setTimeout(()=>button.classList.remove('copied'),1800);return;}}catch{}
 try{
  const field=document.createElement('textarea');field.value=text;field.setAttribute('readonly','');field.style.position='fixed';field.style.opacity='0';document.body.append(field);field.select();
  const copied=document.execCommand('copy');field.remove();
  if(copied){button.classList.add('copied');announcePassageCopy();setTimeout(()=>button.classList.remove('copied'),1800);return;}
 }catch{}
 showCitationStatus(t('Označite i kopirajte pasus.','Select and copy the paragraph.'),text);
}
// Source apparatus is rendered without changing the underlying text or the exact
// digital passage IDs. Hidden markers/definitions retain their raw display text
// in the DOM so selection and archival citation offsets remain meaningful.
function sourceFootnoteContext(w,lang,raw,display,original,version,lineStarts,segment=null){
 const api=globalThis.TheoriaFootnotes;
 if(!api)return null;
 const rawPlan=segment?(segment.notePlan?api.finalise(raw,segment.notePlan):null):api.parse(raw,w.id,lang),plan=api.displayPlan(raw,display,rawPlan);
 if(!plan)return null; // Never suppress a note if exact display mapping fails.
 const context={w,lang,raw,rawPlan,plan,original,version,lineStarts,triggers:new Map(),notes:new Map(plan.notes.map(n=>[n.key,n]))};
 return context;
}
function sourceNoteTitle(context){const english=context.lang==='en'||(context.lang==='fr'&&en),head=(context.rawPlan?.hidden||[]).map(h=>context.raw.slice(h.start,h.start+100) .split(/\r?\n/)[0]).join(' ');if(/(?:napomen[ea]|beleške|fusnote) autora|(?:напомен[еа]|белешке|фусноте) аутора|author[’']s (?:notes?|footnotes?)|notes de l[’']auteur/iu.test(head))return english?'Author’s note':displaySr('Napomena autora');if(/(?:uredničk[ae]|priređivačk[ae]) napomen|(?:уредничк[ае]|приређивачк[ае]) напомен|editor[’']s note/iu.test(head))return english?'Edition editor’s note':displaySr('Napomena priređivača');return english?'Note from the text':displaySr('Napomena iz teksta');}
function sourceNoteContextualEntries(text,prepared){
 const result=new Map();
 if(prepared?.pattern)for(const m of text.matchAll(prepared.pattern)){const n=prepared.notesByTerm.get(m[0]);if(n)result.set(n.term,n);}
 return [...result.values()];
}
function dismissReaderTip(){
 const tip=document.querySelector('#tip');if(tip?._sourceTrigger){tip._sourceTrigger.setAttribute('aria-expanded','false');tip._sourceTrigger.removeAttribute?.('aria-controls');}tip?.remove();
}
function closeSourceFootnote(trigger){
 const tip=document.querySelector('#tip');
 if(tip?.dataset.sourceFootnote&&tip._sourceTrigger===trigger)dismissReaderTip();
}
function focusAfterNoteClose(trigger){
 if(document.activeElement===trigger)return;
 trigger._sourceSuppressFocus=true;trigger.focus?.();
 setTimeout(()=>{trigger._sourceSuppressFocus=false;},0);
}
function openSourceFootnote(trigger,context,key,extra=[],focus=false,selectedParagraph=null){
 const note=context.notes.get(key);if(!note)return;
 dismissReaderTip();
 const tip=document.createElement('div');tip.id='tip';tip.className='source-footnote-tip';tip.dataset.sourceFootnote=key;tip._sourceTrigger=trigger;tip.setAttribute('role','dialog');tip.setAttribute('aria-label',sourceNoteTitle(context));tip.tabIndex=0;
 trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls','tip');
 const title=document.createElement('b');title.textContent=sourceNoteTitle(context);tip.append(title);
 const body=document.createElement('div');body.className='source-footnote-body';body.textContent=note.body;tip.append(body);
 const noteByTerm=new Map();
 const prepared=annotationPattern(readerAnnotations(context.w,context.lang));
 for(const n of [...extra,...sourceNoteContextualEntries(note.body,prepared)])noteByTerm.set(n.term,n);
 if(noteByTerm.size){
  const section=document.createElement('div');section.className='source-footnote-context';const label=document.createElement('b');label.textContent=context.lang==='en'?'Translator’s note':displaySr('Napomena prevodioca');section.append(label);
  for(const n of noteByTerm.values()){const p=document.createElement('p');p.textContent=n.term+': '+n.note;section.append(p);}
  tip.append(section);
 }
 const rawNote=context.rawPlan.notes.find(n=>n.key===key);
 const para=selectedParagraph||context.original.find(p=>p.start<=rawNote.bodyStart&&p.end>rawNote.bodyStart);
 if(para){
  const controls=passageControls(context.w,context.lang,para,archivedPassage(context.version,para,context.raw,context.lineStarts),note.body,true);
  controls.classList.add('source-footnote-citation');tip.append(controls);
 }
 const dismiss=document.createElement('button');dismiss.className='source-footnote-close';dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label',t('Zatvori napomenu','Close note'));dismiss.addEventListener('click',()=>{closeSourceFootnote(trigger);focusAfterNoteClose(trigger)});tip.append(dismiss);
 const schedule=()=>setTimeout(()=>{if(matchMedia('(pointer:coarse)').matches)return;if(document.querySelector('#tip')===tip&&!tip.matches?.(':hover')&&!trigger.matches?.(':hover')&&!tip.contains?.(document.activeElement)&&document.activeElement!==trigger)closeSourceFootnote(trigger);},180);
 tip.addEventListener('mouseleave',schedule);tip.addEventListener('focusout',schedule);
 tip.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSourceFootnote(trigger);focusAfterNoteClose(trigger);}});
 document.body.append(tip);
 const rect=trigger.getBoundingClientRect(),width=tip.offsetWidth,height=tip.offsetHeight;
 tip.style.left=Math.max(8,Math.min(rect.left,window.innerWidth-width-8))+'px';
 tip.style.top=(rect.bottom+height+16<=window.innerHeight?rect.bottom+8:Math.max(8,rect.top-height-8))+'px';
 if(focus)tip.focus?.();
}
function createSourceFootnoteTrigger(context,key,text,extra=[],title=false){
 const span=document.createElement('span');span.className='word source-footnote'+(title?' title-footnote':'');span.tabIndex=0;span.textContent=text;
 span.setAttribute('role','button');span.setAttribute('aria-haspopup','dialog');span.setAttribute('aria-expanded','false');span.setAttribute('aria-label',text+': '+sourceNoteTitle(context));
 const show=focus=>openSourceFootnote(span,context,key,extra,focus);
 const schedule=()=>setTimeout(()=>{if(matchMedia('(pointer:coarse)').matches)return;const tip=document.querySelector('#tip');if(tip?._sourceTrigger===span&&!tip.matches?.(':hover')&&!span.matches?.(':hover')&&!tip.contains?.(document.activeElement)&&document.activeElement!==span)closeSourceFootnote(span);},160);
 span.addEventListener('mouseenter',()=>show(false));span.addEventListener('mouseleave',schedule);
 span.addEventListener('focus',()=>{if(span._sourceSuppressFocus){span._sourceSuppressFocus=false;return;}show(false);});span.addEventListener('blur',schedule);
 // A touch click opens the note even when no hover event exists. A second click
 // is not dependent on a previous synthetic mouseenter; × and Escape dismiss.
 span.addEventListener('click',()=>show(false));
 span.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSourceFootnote(span);}else if(e.key==='Enter'||e.key===' '){e.preventDefault();show(true);}});
 if(!context.triggers.has(key))context.triggers.set(key,[]);context.triggers.get(key).push(span);
 return span;
}
function hiddenSourceSpan(text){const span=document.createElement('span');span.className='source-apparatus-hidden';span.hidden=true;span.setAttribute('aria-hidden','true');span.textContent=text;return span;}
function appendSourceNoteText(target,txt,start,context,prepared=null){
 if(!context){if(prepared)renderAnnotatedText(target,txt,[],prepared);else target.append(document.createTextNode(txt));return;}
 const end=start+txt.length,hidden=context.plan.hidden.slice(),refs=context.plan.refs;
 for(const r of refs){
  if(r.end<=r.start)continue;
  // Preserve the original whitespace in the DOM but suppress a space immediately
  // before the reference itself, so prose punctuation remains correctly joined.
  let a=r.start;
  while(a>r.anchorEnd&&/[ \t]/.test(context.display[a-1]||''))a--;
  hidden.push({start:a,end:r.end});
 }
 const clipped=hidden.filter(h=>h.start<end&&h.end>start).map(h=>({start:Math.max(h.start,start),end:Math.min(h.end,end),kind:'hide'}));
 const sourceRefs=refs.filter(r=>!r.title&&r.anchorStart>=start&&r.anchorEnd<=end).map(r=>({...r,kind:'source',start:r.anchorStart,end:r.anchorEnd,extra:[]}));
 const contextual=[];
 if(prepared?.pattern)for(const m of txt.matchAll(prepared.pattern)){
  const n=prepared.notesByTerm.get(m[0]);if(!n)continue;
  const a=start+m.index,b=a+m[0].length;
  const related=sourceRefs.find(r=>(a<r.end&&b>r.start)||(a<r.end+Math.max(0,context.plan.refs.find(x=>x.key===r.key&&x.anchorStart===r.anchorStart)?.end-r.end||0)&&b>r.end));
  if(related){
   related.extra.push(n);
   // If a contextual phrase overlaps the preceding word, place the entire
   // phrase under one source trigger rather than nesting two interactive spans.
   const lo=Math.min(a,related.start),hi=Math.max(b,related.end);
   if(!clipped.some(h=>h.start<hi&&h.end>lo)){related.start=lo;related.end=hi;}
  }else if(!clipped.some(h=>h.start<b&&h.end>a))contextual.push({start:a,end:b,kind:'context',note:n});
 }
 const events=[...clipped,...sourceRefs,...contextual].sort((a,b)=>a.start-b.start||(a.kind==='hide'?-1:b.kind==='hide'?1:b.end-a.end));
 let cursor=start;
 for(const e of events){
  if(e.end<=cursor)continue;
  const a=Math.max(cursor,e.start);if(a>cursor)target.append(document.createTextNode(txt.slice(cursor-start,a-start)));
  const value=txt.slice(a-start,e.end-start);
  if(e.kind==='hide')target.append(hiddenSourceSpan(value));
  else if(e.kind==='source')target.append(createSourceFootnoteTrigger(context,e.key,value,e.extra));
  else{
   const inline=document.createElement('span');renderAnnotatedText(inline,value,[e.note]);target.append(inline);
  }
  cursor=e.end;
 }
 if(cursor<end)target.append(document.createTextNode(txt.slice(cursor-start)));
}
function appendTitleSourceNotes(target,context){
 if(!context)return;
 const label=target.closest?.('.text-pane')?.querySelector?.('.pane-title-notes');
 if(!label)return;
 for(const r of context.plan.refs.filter(r=>r.title)){
  label.append(createSourceFootnoteTrigger(context,r.key,t('Napomena uz naslov','Title note'),[],true));
 }
}
function revealSourceNote(result,req,rawMatches,selected){
 const context=result.sourceNotes;if(!context)return false;
 let notes=context.rawPlan.notes.filter(n=>rawMatches.some(m=>m.start<n.definitionEnd&&m.end>n.definitionStart)||
  (!rawMatches.length&&selected&&selected.p.start>=n.definitionStart&&selected.p.end<=n.definitionEnd));
 // A raw paragraph containing only apparatus must remain addressable via its
 // original ID. A search result inside an inline/hidden note opens its tooltip.
 if(!notes.length&&selected?.span.hidden){const h=context.rawPlan.hidden.find(h=>h.start<selected.p.end&&h.end>selected.p.start);if(h)notes=context.rawPlan.notes.filter(n=>n.definitionStart>=h.start&&n.definitionEnd<=h.end);}
 if(!notes.length)return false;
 const note=notes[0],trigger=context.triggers.get(note.key)?.[0];if(!trigger)return false;
 const para=selected?.p||context.original.find(p=>p.start<=note.bodyStart&&p.end>note.bodyStart);
 trigger.classList.add('passage-target');scrollToPassage(result.target,trigger,null);
 openSourceFootnote(trigger,context,note.key,[],false,para);return true;
}

// Source colophons are kept in downloaded TXT and the canonical paragraph index,
 // but moved to the separate Source and edition panel in the reading display.
function isSourceColophon(w,lang,p){const value=w['source_colophon_'+lang];return typeof value==='string'&&p.text.trim()===value.trim();}
function technicalFrontmatterEnd(w,lang,raw){
 if(lang!=='sr'||!/^Google\s*\n\s*This is a digital copy of a book/i.test(raw))return 0;
 const markers={T045:'REČ U NAPRED',T131:'JVako sam prošlijeli godina pretraživao akcente'};
 const marker=markers[w.id];if(!marker)return 0;
 const i=raw.indexOf(marker);return i>0&&i<10000?i:0;
}
function isSourceApparatus(w,lang,p,end=0){return isSourceColophon(w,lang,p)||(end>0&&p.end<=end);}

function visibleCopyParagraph(text,start,context){
 if(!context)return text;
 const end=start+text.length,hidden=context.plan.hidden.slice();
 for(const r of context.plan.refs){
  if(r.end<=r.start)continue;
  let a=r.start;while(a>r.anchorEnd&&/[ \t]/.test(context.display[a-1]||''))a--;
  hidden.push({start:a,end:r.end});
 }
 let out='',cursor=start;
 for(const h of hidden.filter(h=>h.start<end&&h.end>start).sort((a,b)=>a.start-b.start)){
  if(h.start>cursor)out+=context.display.slice(cursor,Math.min(h.start,end));
  cursor=Math.max(cursor,h.end);
 }
 if(cursor<end)out+=context.display.slice(cursor,end);
 return out;
}
// The original TXT determines IDs, while the independent display stream retains
// historical typography, reflow, verse lineation and source-script conversion.
// Formatting only: source characters, passage identity and copy text are unchanged.
function isChapterHeading(text,previous='',work={}){
 const x=String(text||'').trim(),prev=String(previous||'').trim();
 if(!x||x.length>155||x.split(/\s+/).length>20)return false;
 const explicit=/^(?:глава|glava|поглавље|poglavlje|chapter|part|део|dio|deo)\s+(?:[\p{L}\p{N}]+)(?:[ .:—–-]+[\p{L}\p{N}][\s\S]{0,110})?\.?$/iu;
 const shortHeading=explicit.test(x)&&x.split(/\s+/).length<=12&&!/[!?;]$/.test(x);
 const numberHeading=/^(?:[IVXLCDM]{1,8}\.?|\d{1,2}\.)\s*(?:[\p{Lu}][\s\S]{0,100})?$/u.test(x)&&!/[!?;]$/.test(x);
 const labelledTitle=/^(?:предговор|предисловије|predgovor|predislovije|увод|uvod|preface|introduction)\.?$/iu.test(x);
 const chapterTitle=explicit.test(prev)&&prev.length<65&&x.length<100&&!/[.!?;]$/.test(x)&&!x.includes('\n');
 return shortHeading||numberHeading||labelledTitle||chapterTitle;
}
function renderReaderPassages(target,w,lang,raw,version=null,segment=null){
 const inlineReferences=version&&!w._rawEdition?authorReferences.filter(r=>r.work_id===w.id&&validReference(r)):[];
 const display=lang==='sr'?sourceDisplayText(w,raw):raw;
 const original=paragraphPassages(raw).map((p,i)=>segment?({...p,id:segment.ids[i],archiveLines:segment.lines[i]}):p),blocks=paragraphPassages(display),lineStarts=version?sourceLineStarts(raw):[],frontmatterEnd=technicalFrontmatterEnd(w,lang,raw);
 const rendered=[];
 const sourceNotes=original.length===blocks.length?sourceFootnoteContext(w,lang,raw,display,original,version,lineStarts,segment):null;
 if(sourceNotes)sourceNotes.display=display;
 if(original.length!==blocks.length){
  // Never assign the wrong raw identity if a formatter changes the block
  // structure. In this uncommon case preserve the canonical raw block structure.
  target.replaceChildren();let cursor=0;
  const notes=readerAnnotations(w,lang).filter(n=>!segment||[n.term,...(n.aliases||[])].some(term=>typeof term==='string'&&display.includes(term))),prepared=notes.length?annotationPattern(notes):null;
  for(const p of original){
   if(p.start>cursor){const gap=raw.slice(cursor,p.start);target.append(frontmatterEnd&&p.start<=frontmatterEnd?hiddenSourceSpan(gap):document.createTextNode(gap));}
   const span=document.createElement('span');span.className='passage';span.id=lang+'-'+p.id;span.dataset.passageId=p.id;
   const text=lang==='sr'?sourceDisplayText(w,p.text):p.text;
   if(isChapterHeading(text,original[original.indexOf(p)-1]?.text,w))span.classList.add('chapter-heading');
   if(isSourceApparatus(w,lang,p,frontmatterEnd)){span.hidden=true;span.setAttribute('aria-hidden','true');span.classList.add('source-apparatus-hidden');span.textContent=text;}else{if(prepared)renderAnnotatedText(span,text,notes,prepared);else span.textContent=text;globalThis.TheoriaMath?.renderParagraph(span,w.id,lang,p.id,text);linkVerifiedMentions(span,w,lang,p,version,inlineReferences);span.append(passageControls(w,lang,p,archivedPassage(version,p,raw,lineStarts),text));}target.append(span);if(!span.hidden)appendSourceFigure(target,w,lang,text);rendered.push({p,displayText:text,span,start:p.start,end:p.end});cursor=p.end;
  }
  if(cursor<raw.length)target.append(document.createTextNode(raw.slice(cursor)));
  return {target,raw,display:target.textContent,rendered,offsetsComparable:false};
 }
 target.replaceChildren();let cursor=0;
 const notes=readerAnnotations(w,lang).filter(n=>!segment||[n.term,...(n.aliases||[])].some(term=>typeof term==='string'&&display.includes(term))),prepared=notes.length?annotationPattern(notes):null;
 for(let i=0;i<blocks.length;i++){
  const b=blocks[i],p=original[i];if(b.start>cursor){const gap=display.slice(cursor,b.start);if(frontmatterEnd&&p.start<=frontmatterEnd)target.append(hiddenSourceSpan(gap));else if(sourceNotes)appendSourceNoteText(target,gap,cursor,sourceNotes);else target.append(document.createTextNode(gap));}
  const span=document.createElement('span');span.className='passage';span.id=lang+'-'+p.id;span.dataset.passageId=p.id;
  if(isChapterHeading(b.text,blocks[i-1]?.text,w)||(segment&&i===0&&b.text.trim().length<150))span.classList.add('chapter-heading');
  const entirelyHidden=isSourceApparatus(w,lang,p,frontmatterEnd)||sourceNotes?.plan.hidden.some(h=>h.start<=b.start&&h.end>=b.end);
  if(entirelyHidden){span.hidden=true;span.setAttribute('aria-hidden','true');span.classList.add('source-apparatus-hidden');span.textContent=b.text;}
  else if(sourceNotes)appendSourceNoteText(span,b.text,b.start,sourceNotes,prepared);
  else if(prepared)renderAnnotatedText(span,b.text,notes,prepared);else span.textContent=b.text;
  const markerOnly=sourceNotes?.plan.refs.some(r=>r.title&&r.marker&&r.start<=b.start&&r.end>=b.end);
  if(markerOnly){span.hidden=true;span.setAttribute('aria-hidden','true');span.classList.add('source-apparatus-hidden');}
  if(!entirelyHidden&&!markerOnly){globalThis.TheoriaMath?.renderParagraph(span,w.id,lang,p.id,b.text);linkVerifiedMentions(span,w,lang,p,version,inlineReferences);span.append(passageControls(w,lang,p,archivedPassage(version,p,raw,lineStarts),visibleCopyParagraph(b.text,b.start,sourceNotes)));}target.append(span);if(!span.hidden)appendSourceFigure(target,w,lang,b.text);rendered.push({p,displayText:b.text,span,start:b.start,end:b.end});cursor=b.end;
 }
 if(cursor<display.length){const gap=display.slice(cursor);if(sourceNotes)appendSourceNoteText(target,gap,cursor,sourceNotes);else target.append(document.createTextNode(gap));}
 appendTitleSourceNotes(target,sourceNotes);
 return {target,raw,display,rendered,offsetsComparable:true,sourceNotes};
}
function localTextRange(span,start,end){
 if(start<0||end<=start)return null;
 const walker=document.createTreeWalker(span,NodeFilter.SHOW_TEXT);
 let node,offset=0,first=null,last=null;
 while((node=walker.nextNode())){
  if(globalThis.TheoriaMath?.isVisualNode(node))continue;
  const length=node.textContent.length;
  if(globalThis.TheoriaMath?.isLinearMathNode(node)&&start<offset+length&&end>offset)return null;
  if(!first&&start<offset+length)first=[node,Math.max(0,start-offset)];
  if(first&&end<=offset+length){last=[node,Math.max(0,end-offset)];break;}
  offset+=length;
 }
 if(!first||!last)return null;
 const r=document.createRange();r.setStart(...first);r.setEnd(...last);return r;
}
function scrollToPassage(target,span,range){
 const r=range?.getBoundingClientRect?.()||span.getBoundingClientRect();
 if(target.closest('.parallel')){
  const pane=target.getBoundingClientRect();target.scrollTop+=r.top-pane.top-20;
  target.scrollIntoView?.({block:'nearest',behavior:'auto'});
 }else{
  const top=window.scrollY+r.top-110;
  window.scrollTo({top:Math.max(0,top),behavior:'auto'});
 }
}
function revealReaderPassage(w,req,result){
 if(!req||!result||(!req.paragraphId&&!req.quoteId))return;
 const {target,raw,display,rendered}=result;
 const selected=rendered.find(x=>x.p.id===req.paragraphId);
 let matches=[],targets=[],quote=req.quoteId?indexedQuote(w,req):'',ranges=[];
 if(quote){
  matches=TheoriaPassages.findQuoteRanges(raw,quote);
  if(selected){
   const scoped=matches.filter(m=>m.start<selected.p.end&&m.end>selected.p.start);
   matches=scoped;
  }
  targets=rendered.filter(x=>matches.some(m=>m.start<x.p.end&&m.end>x.p.start));
 }
 if(revealSourceNote(result,req,matches,selected))return;
 if(!targets.length&&selected)targets=[selected];
 if(!targets.length){
  showCitationStatus(t('Ovaj pasus ili citat nije pronađen u sadašnjem izdanju. Pogledajte izvor i ranije izdanje ispod.','This paragraph or quotation was not found in the current edition. Consult the archived version or source below.'),'',req.archived);
  return;
 }
 for(const x of targets)x.span.classList.add('passage-target');
 if(quote&&matches.length&&result.offsetsComparable){
  const displayQuote=req.lang==='sr'?sourceDisplayText(w,quote):quote;
  let shown=TheoriaPassages.findQuoteRanges(display,displayQuote);
  if(!shown.length&&displayQuote!==quote)shown=TheoriaPassages.findQuoteRanges(display,quote);
  for(const x of targets)for(const m of shown){
   const begin=Math.max(m.start,x.start),end=Math.min(m.end,x.end);
   if(end>begin){const r=localTextRange(x.span,begin-x.start,end-x.start);if(r)ranges.push(r);}
  }
 }
 if(ranges.length&&globalThis.CSS?.highlights&&globalThis.Highlight){
  CSS.highlights.set('theoria-quotation',new Highlight(...ranges));
 }
 if(selected&&isSourceApparatus(w,req.lang,selected.p,technicalFrontmatterEnd(w,req.lang,result.raw))){$('.provenance')?.scrollIntoView?.({block:'start'});return;}
 if(req.paragraphId&&!selected&&matches.length)showCitationStatus(t('Izdanje je promenjeno; citat je pronađen u sadašnjem tekstu.','The edition has changed; the quotation was found in the current text.'),'',req.archived);
 else if(req.quoteId&&!matches.length)showCitationStatus(t('Citat nije pronađen u sadašnjem izdanju; prikazan je sačuvani pasus.','The quotation was not found in the current edition; the surviving paragraph is shown.'),'',req.archived);
 else if(matches.length>1&&!selected)showCitationStatus(t('Citat se pojavljuje više puta; označena su mesta na kojima se nalazi.','This quotation occurs more than once; matching passages are highlighted.'));
 scrollToPassage(target,targets[0].span,ranges[0]);
}
// Facsimile recognition is deliberately conservative. A transcription, TEI page
// or unspecified modern PDF is not presented as a scan of a printed witness.
function facsimileKind(url){
 try{
  const u=new URL(url),host=u.hostname,path=decodeURIComponent(u.pathname);
  if(host==='digital.bms.rs'&&/^\/ebiblioteka\/publications\/view\//.test(path))return 'scan';
  if(host==='digitalna.nb.rs'&&/^\/view\//.test(path))return 'scan';
  if(host==='pretraziva.rs'&&/^\/(?:browse|show)\//.test(path))return 'scan';
  if(host==='archive.org'&&/^\/details\//.test(path))return 'scan';
  if((host==='commons.wikimedia.org'||host==='upload.wikimedia.org')&&/\.(?:pdf|djvu)$/i.test(path))return 'scan';
  if(/\.pdf$/i.test(path))return 'pdf';
 }catch{}
 return '';
}
function facsimileToolbar(w){
 const current=sourceUrl(w),candidates=distinctUrls(w.facsimile_urls||[],current,w.edition_additional_urls||[],revisionList(w.revision_urls),w.raw_source_url||w.source_url,w.raw_source_additional_urls||[]);
 const scan=candidates.filter(u=>facsimileKind(u)==='scan'),pdf=candidates.filter(u=>facsimileKind(u)==='pdf');
 const items=scan.map(u=>link(u,(u===current?t('Faksimil izvora','Source facsimile'):t('Faksimil dostupnog izdanja','Facsimile of available edition'))+' · '+sourceLinkLabel(u)));
 const extra=pdf.map(u=>link(u,t('Digitalno izdanje (PDF)','Digital edition (PDF)')+' · '+sourceLinkLabel(u)));
 const transcription=current&&!facsimileKind(current)?link(current,t('Digitalni izvor (prepis)','Digital source (transcription)')):'';
 const links=[transcription,...items,...extra].filter(Boolean);
 return links.length?'<div class="reader-facsimile">'+links.join(' · ')+'</div>':'';
}

function readerMarginControls(w){
 if(!hasReaderLanguages(w))return '';
 const glyphs={sr:'<span aria-hidden="true">SR</span>',en:'<span aria-hidden="true">EN</span>',split:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M6 9h3m-3 3h3m-3 3h3m6-6h3m-3 3h3m-3 3h3"/></svg>'};
 return '<aside class="reader-margin-controls" aria-label="'+esc(t('Način čitanja','Reading mode'))+'"><div role="group">'+[['sr',t('Srpski','Serbian')],['en',t('Engleski','English')],['split',t('Uporedno čitanje','Side-by-side reading')]].map(([m,l])=>'<button type="button" data-mode="'+m+'" aria-pressed="'+(readerMode===m)+'" class="'+(readerMode===m?'active':'')+'" aria-label="'+esc(l)+'" title="'+esc(l)+'">'+glyphs[m]+'</button>').join('')+'</div></aside>';
}
function captureReaderAnchor(){
 if(route!=='delo'||!key)return null;
 const lang=readerMode==='en'?'en':'sr',pane=$('[data-pane="'+lang+'"]');if(!pane)return null;
 const visible=Array.from(pane.querySelectorAll('.passage[data-passage-id]')).filter(x=>!x.hidden);if(!visible.length)return null;
 const pr=pane.getBoundingClientRect(),cut=readerMode==='split'?Math.max(106,pr.top+10):110;
 const top=visible.find(x=>{const r=x.getBoundingClientRect();return r.bottom>cut&&r.top<Math.min(window.innerHeight,readerMode==='split'?pr.bottom:window.innerHeight);});
 if(!top)return null;const index=visible.indexOf(top);
 return {workId:key,lang,id:top.dataset.passageId,index,count:visible.length,ratio:visible.length<=1?0:index/(visible.length-1)};
}
function restoreReaderAnchor(w,loaded,anchor){
 if(!anchor||anchor.workId!==w.id)return false;
 const lang=loaded.has(anchor.lang)?anchor.lang:(loaded.has('sr')?'sr':'en'),result=loaded.get(lang);if(!result)return false;
 const entries=result.rendered.filter(x=>!x.span.hidden);if(!entries.length)return false;
 const x=lang===anchor.lang?entries.find(x=>x.p.id===anchor.id):null;
 const selected=x||entries[Math.min(entries.length-1,Math.max(0,entries.length===anchor.count?anchor.index:Math.round(anchor.ratio*(entries.length-1))))];if(!selected)return false;
 scrollToPassage(result.target,selected.span,null);return true;
}
async function reader(w,version){
 if(!hasReaderLanguages(w))readerMode='sr';
 const restoreAnchor=pendingReaderAnchor;pendingReaderAnchor=null;
 const reverse=w.original_language==='en';
 const modes=[['sr',reverse||['fr','de'].includes(w.original_language)?t('Srpski prevod','Serbian translation'):t('Izvornik','Original')],['en',reverse?(w.historical_translation?t('Istorijski engleski prevod','Historical English translation'):t('Engleski izvornik','English original')):t('Engleski','English')],['split',t('Uporedo','Side by side')]];
 const warn=isCurrentDraft(w);
 const notice=isIncomplete(w)?t('Izvor nije potpun. Ne citirajte ovaj tekst kao celovito delo.','The source is incomplete. Do not cite this text as the complete work.'):severeOCR(w)?t('Teško oštećen OCR. Za doslovno citiranje koristite digitalni snimak.','Severely corrupted OCR. Use the digitized scan for exact quotation.'):t('Moguće greške u prepisu; za doslovno citiranje pogledajte izvor.','Possible transcription errors; consult the source for exact quotation.');
 const readerNotice=esc(notice)+' '+link(sourceUrl(w),t('Izvor','Source'));
 main.innerHTML='<section class="wrap sub reader"><div class="line"><a href="#dela">'+t('Zbirka dela','Collection')+'</a>'+bookmark(w,'outline')+'</div><span class="label"><a href="'+categoryHref(w.category)+'">'+esc(cat(w.category))+'</a>'+(workMeta(w)?' · '+esc(workMeta(w)):'')+'</span><h1>'+esc(title(w))+'</h1>'+(en&&title(w)!==w.title_sr?'<p class="native-title" lang="sr-Cyrl">'+esc(w.title_sr)+'</p>':'')+'<p><a href="'+writerHref(authorKey(w))+'">'+esc(authorLabel(w))+'</a></p>'+philEditionChooser(w._baseWork||w,Boolean(w._rawEdition))+philDossierSlots(readerMode==='split'?['sr','en']:[readerMode])+chapterParent(w,true)+'<div class="reader-metadata">'+(w.words?'<span class="muted word-count">'+wordCount(w.reading_words||w.words)+' '+t('(približno)','(approx.)')+'</span>':'')+uncertaintyTag(w)+translationTag(w)+'</div>'+facsimileToolbar(w)+'<div id="citation-status" class="citation-status" role="status" hidden></div>'+(warn?'<div class="source-note'+(severeOCR(w)?' severe':ocrUncertain(w)?' warn':'')+'">'+readerNotice+'</div>':'')+'<div class="tabs" role="group" aria-label="'+t('Način čitanja','Reading mode')+'">'+modes.map(([m,label])=>'<button type="button" data-mode="'+m+'"'+(m!=='sr'&&!hasReaderLanguages(w)?' disabled title="'+t('Nema engleskog prevoda','No English translation')+'"':'')+' aria-pressed="'+(m===readerMode)+'" class="'+(m===readerMode?'active':'')+'">'+label+'</button>').join('')+'</div>'+(readerMode==='split'?'<div class="normal-reader-view"><button type="button" class="normal-view" data-mode="sr">'+t('Vrati se na normalni prikaz','Return to normal view')+'</button></div>':'')+(readerMode==='en'?'':readerScriptControls(w))+readerAbridgedNotice(w)+readerTranslationNotice(w,readerMode)+(w.chapter_manifest?'<div class="reader-chapter-nav" id="reader-chapter-nav"><p role="status">'+t('Učitavanje sadržaja…','Loading contents…')+'</p></div>':'')+readerMarginControls(w)+'<div class="spread '+(readerMode==='split'?'parallel':'single')+'">'+(readerMode!=='en'?pane('sr',w):'')+(readerMode!=='sr'?pane('en',w):'')+'</div>'+(w.chapter_manifest?'<div class="reader-chapter-bottom" id="reader-chapter-bottom"></div>':'')+workProvenance(w)+'</section>';
 const langs=readerMode==='split'?['sr','en']:[readerMode];
 philMountReader(w,readerMode,w._baseWork||w);
 const parallelController=readerMode==='split'?globalThis.TheoriaParallel?.mount($('[data-pane="sr"]'),$('[data-pane="en"]'),w,t,dismissReaderTip):null;
 if(readerMode==='split'&&!parallelController)synchronizeReaderPanes($('[data-pane="sr"]'),$('[data-pane="en"]'));
 const request=parseReaderPassage(globalThis.location?.hash||''),loaded=new Map();
 let chapters=null,chapter=null;
 if(w.chapter_manifest){try{chapters=await readChapterManifest(w);if(!chapters)throw Error('Chapter index unavailable');chapter=await resolveReaderChapter(w,chapters,request);if(version!==renderVersion)return;chapterSelection.set(w.id,chapter.id);renderChapterNavigation(w,chapters,chapter);}catch(e){if(version!==renderVersion)return;for(const lang of langs){const target=$('[data-pane="'+lang+'"]');if(target){target.textContent=t('Odeljak nije moguće učitati. Osvežite stranicu ili preuzmite ceo TXT iz izvora.','The section could not be loaded. Refresh or download the complete TXT below.');target.setAttribute('aria-busy','false');target.classList.add('load-error')}}return;}}
 Promise.all(langs.map(async lang=>{
 try{
  const segment=chapter?await readChapterFile(w,chapter,lang):null;
  const txt=segment?segment.text:await getText(w,lang);
  if(version!==renderVersion)return;
  const target=$('[data-pane="'+lang+'"]');if(!target)return;
  const textVersion=segment?verifiedChapterVersion(w,lang,chapters):await verifiedTextVersion(w,lang,txt);
  if(version!==renderVersion)return;
  loaded.set(lang,renderReaderPassages(target,w,lang,txt,textVersion,segment));if(!segment&&globalThis.crypto?.subtle){const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt)))].map(x=>x.toString(16).padStart(2,'0')).join('');if(version!==renderVersion)return;const src=w._baseWork||w;const slot=$('#phil-dossier-'+lang);if(slot&&!document.querySelector('.ph-dossier[open]'))philMount(src,w._rawEdition?'raw':lang,slot,{verifiedHash:sha,text:txt})}target.setAttribute('aria-busy','false');
 }catch(e){
  if(version!==renderVersion)return;
  const target=$('[data-pane="'+lang+'"]');if(!target)return;
  target.textContent=t('Tekst nije moguće učitati. Proverite vezu ili preuzmite TXT iz izvora.','The text could not be loaded. Check your connection or use the TXT download below.');target.setAttribute('aria-busy','false');target.classList.add('load-error');
 }
 })).then(async()=>{if(version!==renderVersion)return;await parallelController?.setSources(loaded);if(version===renderVersion)requestAnimationFrame(()=>{if(version!==renderVersion)return;if(!restoreReaderAnchor(w,loaded,restoreAnchor)&&request&&loaded.has(request.lang))revealReaderPassage(w,request,loaded.get(request.lang));});});
}
function searchOptions(){return {main,works,lang:uiLang(),t,title,author:authorLabel,href,workPath,workDate,workType,workStatusTags,philFiltersHTML,philMatch}}
function draw(){
 dismissPassageMenu();
 dismissReaderTip();
 globalThis.CSS?.highlights?.delete('theoria-quotation');
 const version=++renderVersion;
 const hash=location.hash;
 let raw=hash.slice(1).split('?')[0].split('/');
 route=raw[0]||'dela';if(route==='sukobi')route='polemike';try{key=decodeURIComponent(raw.slice(1).join('/'))}catch{key=''}
 if(route==='spoljna-dela'&&key==='Nikola Tesla'&&byId('T295')){route='delo';key='T295';}
 else if(route==='spoljna-dela'&&!key){route='dela';key='ostalo';workView='other';}
 else if(route==='spoljna-dela'&&key&&authors().includes(key)){route='pisac';}
 // A shareable reader/timeline link sets its requested view once. Subsequent clicks
 // on the reader controls or view buttons are not overwritten by redraws.
 if(route==='delo'&&raw.length>=3&&['sr','en','split'].includes(raw[2])){
  key=decodeURIComponent(raw[1]);
  if(hash!==lastDrawHash&&(raw[2]==='sr'||hasReaderLanguages(works.find(w=>w.id===key)||{})))readerMode=raw[2];
 }
 if(route==='dela'&&!key&&hash!==lastDrawHash)workView='grid';
 if(route==='dela'&&key==='chronology'&&hash!==lastDrawHash)workView='timeline';
 if(route==='dela'&&key==='ostalo'&&hash!==lastDrawHash)workView='other';
 lastDrawHash=hash;
 renderHeader();
 if(route==='delo'){
  let w=works.find(x=>x.id===key||x.external_id===key);if(w&&key!==w.id){key=w.id;history.replaceState(history.state,'',location.pathname+location.search+'#delo/'+w.id);lastDrawHash=location.hash;}if(!w&&raw[2]==='original'){try{w=byId(decodeURIComponent(raw[1]))}catch{}}
  document.title=(w?title(w)+' · ':'')+'Theoria';
  if(w&&raw[2]==='original'&&w.original_path&&/^(fr|de)$/.test(w.original_language||''))return philForeignReader(w,version);
  if(w){if(new URLSearchParams(hash.split('?')[1]||'').get('edition')==='raw'&&hasReadingEdition(w)){readerMode='sr';readerScript='original';return reader(philRawWork(w),version)}return reader(w,version)}
  const ext=externalWorks.find(x=>x.id===key);if(ext)return philExternalReader(ext);
  main.innerHTML='<section class="wrap sub"><h1>'+t('Delo nije pronađeno','Work not found')+'</h1><a href="#dela">'+t('Zbirka dela','Collection')+'</a></section>';
  return;
 }
 document.title='Theoria — '+t('Teorijska, kritička i naučna proza','theoretical, critical and scientific prose');
 if(route==='pretraga'&&globalThis.TheoriaSearch){document.title=t('Pretraživanje','Search')+' · Theoria';return globalThis.TheoriaSearch.render(searchOptions());}
 if(['pisci','pisac','spoljna-dela','publikacija','kategorije','kategorija','pojmovi','pojam','polemike','polemika','pominjanja','o'].includes(route)){indexPage();if(route==='o'&&['design','katalog'].includes(key))requestAnimationFrame(()=>$(key==='design'?'#design':'#catalogue')?.scrollIntoView?.({block:'start',behavior:'auto'}));return;}
 home();
}
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;listing()}});
document.addEventListener('change',e=>{if(e.target.matches('[data-phil-filter]')){philFilters[e.target.dataset.philFilter]=e.target.value;listing()}else if(e.target.id==='category'){category=e.target.value;listing()}else if(e.target.id==='translation-filter'){translationFilter=e.target.value;listing()}else if(e.target.id==='ocr-filter'){ocrFilter=e.target.value;listing()}else if(e.target.id==='reader-chapter-select'&&route==='delo'){const w=byId(key);if(w)goReaderChapter(w,e.target.value)}});
document.addEventListener('click',e=>{
 const passageCard=e.target.closest('[data-passage-card]');
 if(passageCard&&!e.target.closest('a,button,input,select,textarea')&&!e.defaultPrevented){
  const selection=window.getSelection?.();
  if(!selection||selection.isCollapsed){
   const target=passageCard.querySelector('.reference-passage,.passage-click-target');
   if(target){prepareRecordLink(target);if(e.ctrlKey||e.metaKey||e.shiftKey)window.open(target.href,'_blank','noopener');else target.click();return}
  }
 }
 const jump=e.target.closest('[data-debate-jump]');if(jump){e.preventDefault();const id=jump.dataset.debateJump;history.replaceState(history.state,'',location.pathname+location.search+'#polemike/'+id);key=id;debateJump(id);return}
 const button=e.target.closest('button');
 if(button?.hasAttribute('data-debate-top')){window.scrollTo({top:0,behavior:'smooth'});return}
 if(button?.hasAttribute('data-clear-filters')){query=category=translationFilter=ocrFilter='';philFilters={};reversedWorks=false;categoryOrder=0;workSort='importance';workView='grid';if(route==='polemike'){key='';history.replaceState(history.state,'',location.pathname+location.search+'#polemike')}draw();return}
 if(button?.dataset.readerChapter&&!button.disabled&&route==='delo'){const w=byId(key);if(w)goReaderChapter(w,button.dataset.readerChapter);return}
 if(button?.dataset.cite){openPassageMenu(button);return}
 if(button?.dataset.projectSplit){aboutSplit=button.dataset.projectSplit==='true';draw();$('.project-description')?.scrollIntoView?.({block:'start',behavior:'smooth'});return}
 if(['sr-Cyrl','sr-Latn','en','sr'].includes(button?.dataset.lang)){const next=button.dataset.lang;en=next==='en';if(!en)srScript=next==='sr-Latn'?'Latn':'Cyrl';readerScript='auto';store('theoria-language',uiLang());if(new URLSearchParams(location.search).has('lang')){const u=new URL(location.href);u.searchParams.set('lang',uiLang());history.replaceState(null,'',u.href)}draw()}
 if(button?.dataset.workReverse==='true'){reversedWorks=!reversedWorks;draw();$('.work-sort-quick')?.focus({preventScroll:true});return}
 if(button?.dataset.workDirection&&['default','reverse'].includes(button.dataset.workDirection)){reversedWorks=button.dataset.workDirection==='reverse';draw();$('.work-order-dropdown summary')?.focus({preventScroll:true});return}
 if(button?.dataset.categoryOrder!==undefined&&['0','1','-1'].includes(button.dataset.categoryOrder)){categoryOrder=Number(button.dataset.categoryOrder);listing();$('.category-sort summary')?.focus({preventScroll:true});return}
 if(button?.dataset.workView&&['grid','timeline','other'].includes(button.dataset.workView)){workView=button.dataset.workView;draw();return}
 if(button?.dataset.workSort&&workSortOptions().some(x=>x[0]===button.dataset.workSort)){workSort=button.dataset.workSort;draw();document.querySelector('.work-sort summary')?.focus();return}
 if(!e.target.closest('.work-sort'))document.querySelectorAll('.work-sort[open]').forEach(d=>d.open=false);
 if(button?.dataset.save){const id=button.dataset.save;marks.has(id)?marks.delete(id):marks.add(id);store('theoria-bookmarks',[...marks]);draw()}
 if(button?.dataset.mode&&!button.disabled&&readerMode!==button.dataset.mode){pendingReaderAnchor=captureReaderAnchor();readerMode=button.dataset.mode;draw()}
 if(['original','Cyrl','Latn'].includes(button?.dataset.readingScript)&&!button.disabled){readerScript=button.dataset.readingScript;draw()}
 if(button?.classList.contains('mobile')){const expanded=$('nav').classList.toggle('open');button.setAttribute('aria-expanded',expanded)}
 if(e.target.closest('nav a,.brand'))$('nav').classList.remove('open');
 if(!e.target.closest('.word,#tip'))dismissReaderTip();
});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-passage-card]')){const link=e.target.querySelector('.reference-passage,.passage-click-target');if(link){e.preventDefault();prepareRecordLink(link);link.click();return}}if(e.key==='Escape'){const open=document.querySelector('.work-sort[open]');if(open){open.open=false;open.querySelector('summary')?.focus();return}}if(e.key==='Escape'){$('nav')?.classList.remove('open');$('.mobile')?.setAttribute('aria-expanded','false')}});
window.addEventListener('hashchange',()=>{query=category=translationFilter=ocrFilter='';philFilters={};readerMode='sr';readerScript='auto';aboutSplit=false;draw();scrollTo(0,0)});
async function start(){
 renderHeader();
 main.innerHTML='<section class="wrap sub"><p role="status">'+t('Učitavanje kataloga…','Loading catalogue…')+'</p></section>';
 try {
  const r=await fetch('corpus/catalogue.json?v=20261226-t506',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.json();if(!Array.isArray(data))throw Error('invalid catalogue');
  works=data.map(w=>({...w,category:aliases[w.category]||w.category})).filter(w=>/^T\d+$/.test(w.id)&&w.filename&&w.title_sr&&w.author_sr);
  if(!works.length)throw Error('empty catalogue');
  const optional=async(path,validator)=>{
    try{const response=await fetch(path,{cache:"no-cache"});if(!response.ok)return [];const d=await response.json();return Array.isArray(d)?d.filter(validator):[]}catch{return []}
  };
  [concepts,polemics,authorProfiles,historicalEvents,publications,designArt,textVersions,collectionSources,authorReferences,externalWorks,corpusStatistics,intraConflicts]=await Promise.all([
    optional('corpus/concepts.json?v=20261228-multiworks1',c=>c&&typeof c.id==='string'&&c.label_sr&&c.label_en&&conceptEvidence(c).length>0),
    optional('corpus/polemics.json?v=20261227-polemics9',p=>p&&typeof p.id==='string'&&p.title_sr&&p.title_en&&validDebate(p)),
    optional('corpus/authors.json?v=20261225-2112',p=>p&&typeof p.author==='string'),
    optional('corpus/historical-events.json?v=20261225-0800',e=>e&&Number.isInteger(e.year)&&e.event_sr&&e.event_en&&safeUrl(e.source_url)),
    optional('corpus/publications.json?v=20261225-0800',validPublication),
    optional('art/design/gallery.json',validArt),
    optional('corpus/text-versions.json?v=20261226-t506',validTextVersion),
    optional('corpus/collection-sources.json',s=>s&&s.name_sr&&s.name_en&&safeUrl(s.url)),
    optional('corpus/references.json?v=20261229-citation1',validReference),
    optional('corpus/external-works.json?v=20261226-t506',validExternalWork),
    optional('corpus/statistics.json?v='+globalThis.TheoriaPassages.digest(works.map(w=>w.id+':'+activeTextHash(w)).join('|')),validCorpusStat),
    optional('corpus/intra-author-conflicts.json?v=1',validIntraConflict)
  ]);
  try{const q=await fetch('corpus/philology-evidence.json?v=1',{cache:'no-cache'});if(q.ok){const data=await q.json();if(data?.results)philEvidence=data.results}}catch{}
  chosenArt=designArt.find(a=>a.id==='resnik')||fallbackArt;pageArt.clear();
  draw();
 }catch(e){main.innerHTML='<section class="wrap sub"><h1>'+t('Katalog nije dostupan','Catalogue unavailable')+'</h1><p>'+t('Pokušajte da osvežite stranicu.','Try refreshing the page.')+'</p></section>';console.error(e)}
}

// Shared dossier integration. Keep existing OCR/translation indicators and old URLs.
let philFilters={}, philEvidence={}, philMetaCache=new WeakMap();
const philOptions=()=>({lang:uiLang(),t,severeOCR});
const philStatus=w=>{if(!philMetaCache.has(w))philMetaCache.set(w,TheoriaPhilology.filterStatus(w,textVersions,philOptions()));return philMetaCache.get(w)};
const philValues=()=>[
 ['level',t('Stepen provere','Verification level'),[['I','I — '+t('Digitalizovan tekst','Digitized text')],['II','II — '+t('Automatski proveren tekst','Automatically checked')],['III','III — '+t('Filološki pregledan tekst','Philologically reviewed')],['IV','IV — '+t('Naučno izdanje','Scholarly edition')],['unknown',t('Status nije utvrđen','Status not established')],['external',t('Samo spoljni izvor','External source only')],['bibliographic',t('Samo bibliografski zapis','Bibliographic record only')]]],
 ['completeness',t('Potpunost teksta','Completeness'),[['complete',t('Celovit tekst prema izdanju','Complete in cited edition')],['incomplete',t('Nepotpun tekst','Incomplete text')],['fragment',t('Odlomak ili fragment','Excerpt or fragment')],['unchecked',t('Potpunost nije proverena','Completeness not checked')]]],
 ['facsimile',t('Snimak','Facsimile'),[['yes',t('Veza do snimka','Facsimile link')],['unknown',t('Nije utvrđen','Not established')]]],
 ['orthography',t('Pravopis','Orthography'),[['original',t('Izvorni','Original')],['modernized',t('Modernizovani','Modernized')],['unknown',t('Nije utvrđen','Not established')]]],
 ['translationOrigin',t('Poreklo prevoda','Translation origin'),[['machine',t('Mašinski','Machine')],['human',t('Ljudski','Human')],['mixed',t('Kombinovani','Mixed')],['unknown',t('Nije utvrđeno','Not established')],['none',t('Bez prevoda','No translation')]]]
];
function philFiltersHTML(f=philFilters,search=false){
 return '<div class="theoria-phil-filters" role="group" aria-label="'+esc(t('Tekstološki filteri','Philological filters'))+'">'+philValues().map(([key,label,opts])=>'<label class="filter"><span class="phil-filter-label">'+esc(label)+'</span><select '+(search?'name':'data-phil-filter')+'="'+key+'" aria-label="'+esc(label)+'"><option value="">'+esc(t('Sve','All'))+'</option>'+opts.map(([x,l])=>'<option value="'+x+'"'+(f[key]===x?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>').join('')+'</div>';
}
function philMatch(w,f=philFilters){
 const s=philStatus(w);
 return Object.entries(f||{}).every(([k,x])=>!x||(Array.isArray(s[k])?s[k].includes(x):s[k]===x));
}
function philTag(w){
 const s=philStatus(w), labels=philValues(), level=labels[0][2].find(x=>x[0]===s.level)?.[1]||t('Status nije utvrđen','Status not established');
 const c=labels[1][2].find(x=>x[0]===s.completeness)?.[1]||t('Potpunost nije proverena','Completeness not checked');
 return '<span class="phil-status-tag">'+esc(level)+'</span>'+(s.level==='external'||s.level==='bibliographic'?'':'<span class="phil-status-tag phil-complete-tag">'+esc(c)+'</span>');
}
function philEditionChooser(w,raw=false){
 let choices=[];
 if(w.sr_reading_path||raw){choices.push('<a '+(raw?'':'aria-current="page" ')+'href="#delo/'+encodeURIComponent(w.id)+'/sr">'+t('Čitalačko izdanje','Reading edition')+'</a>');choices.push('<a '+(raw?'aria-current="page" ':'')+'href="#delo/'+encodeURIComponent(w.id)+'/sr?edition=raw">'+t('Raniji prepis','Earlier transcription')+'</a>')}
 if(w.original_path&&/^(fr|de)$/.test(w.original_language||''))choices.push('<a href="#delo/'+encodeURIComponent(w.id)+'/original">'+t('Izvornik ('+(w.original_language==='fr'?'francuski':'nemački')+')','Original ('+(w.original_language==='fr'?'French':'German')+')')+'</a>');
 return choices.length?'<div class="phil-edition-chooser"><strong>'+t('Verzija teksta','Text version')+'</strong>'+choices.join('')+'</div>':'';
}
const philDossierSlots=(langs)=>'<div class="phil-reader-slots'+(langs.length>1?' phil-reader-split':'')+'">'+langs.map(l=>'<div id="phil-dossier-'+l+'" class="phil-dossier-slot"></div>').join('')+'</div>';
function philMount(w,l,host,extras={}){
 if(!host||!globalThis.Philology)return;
 const rec=TheoriaPhilology.record(w,textVersions,l,{...philOptions(),...extras});
 if(extras.text!==undefined)rec.text=extras.text;
 const selected=TheoriaPhilology.role(w,l)==='translation',view=selected?'translation':'original';if(selected)rec.translations=[];const passage=node=>node?.closest?.('.passage[data-passage-id]')?.dataset?.passageId||'';
 const readerLang=l==='raw'?'sr':l;
 const permalink=(node)=>{let id=passage(node);return id&&['sr','en'].includes(readerLang)?'https://serbian-literature.github.io/theoria/#delo/'+encodeURIComponent(w.id)+'/'+readerLang+'/'+id+(l==='raw'?'?edition=raw':''):rec.permalink};
 Philology.mount(host,rec,{lang:uiLang(),section:'Theoria',view,anchor:node=>passage(node)||parseReaderPassage(location.hash)?.paragraphId||'',permalink});
}
function philMountReader(w,mode,original=w){
 const langs=mode==='split'?['sr','en']:[mode];for(const l of langs)philMount(original,w._rawEdition?'raw':l,document.querySelector('#phil-dossier-'+l));
}
async function philForeignReader(w,version){
 const english=t('Vratite se na delo','Return to work');
 main.innerHTML='<section class="wrap sub reader"><div class="line"><a href="'+href(w)+'">'+english+'</a></div><h1>'+esc(title(w))+'</h1><p><a href="'+writerHref(authorKey(w))+'">'+esc(authorLabel(w))+'</a></p>'+philDossierSlots(['foreign'])+'<p class="muted">'+t('Izvornik: ','Original: ')+esc(w.original_language==='fr'?t('francuski','French'):t('nemački','German'))+'</p><div class="spread single"><article class="text-pane"><pre class="phil-original-text" id="phil-original-text" aria-busy="true"></pre></article></div><p><a href="'+esc(w.original_path)+'" download>'+t('Preuzmi izvornik (TXT)','Download original (TXT)')+'</a></p></section>';
 philMount(w,'foreign',$('#phil-dossier-foreign'));
 try{const r=await fetch(w.original_path,{cache:'no-cache'});if(!r.ok)throw Error(r.status);const txt=await r.text();if(version!==renderVersion)return;const target=$('#phil-original-text');if(w.id==='T506'&&globalThis.TheoriaFootnotes?.parse(txt,w.id,w.original_language)?.notes?.length===22){const pinned=await verifiedTextVersion(w,w.original_language,txt);if(version!==renderVersion)return;renderReaderPassages(target,w,w.original_language,txt,pinned);}else target.textContent=txt;target.setAttribute('aria-busy','false');if(globalThis.crypto?.subtle){const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt)))].map(x=>x.toString(16).padStart(2,'0')).join('');if(version===renderVersion)philMount(w,'foreign',$('#phil-dossier-foreign'),{verifiedHash:sha,text:txt})}}catch(e){if(version===renderVersion){const target=$('#phil-original-text');target.textContent=t('Tekst nije moguće učitati.','Text could not be loaded.');target.setAttribute('aria-busy','false')}}
}
function philExternalReader(w){
 main.innerHTML='<section class="wrap sub reader"><div class="line"><a href="#dela/ostalo">'+t('Ostala dela','Other works')+'</a></div><h1>'+esc(bilingual(w,'title'))+'</h1><p>'+esc(authorLabel(w))+'</p>'+philDossierSlots(['sr'])+'<p class="desc">'+t('Dostupan je spoljni bibliografski izvor, bez lokalnog prepisa.','An external bibliographic source is available; no local transcription is hosted.')+'</p>'+externalWorkCards([w])+'</section>';
 philMount(w,'sr',$('#phil-dossier-sr'));
}
function philRawWork(w){
 return {...w,_rawEdition:true,_baseWork:w,sr_reading_path:null,chapter_manifest:null,reading_source_url:null,reading_sha256:null,edition_reference_sr:w.raw_edition_reference_sr||w.source_edition,edition_reference_en:w.raw_edition_reference_en||w.raw_edition_reference_sr||w.source_edition,edition_reference_reading_sha256:null,edition_reference_source_url:w.raw_source_url||w.source_url,source_url:w.raw_source_url||w.source_url,revision_urls:w.raw_source_revisions||w.revision_urls,editorial_status:w.raw_source_incomplete?'incomplete_source':'initial_formatting_pass',en_path:null,translation_status:'not_started',translation:null,source_figures:[],notes_sr:[],notes_en:[]};
}
function exactEvidenceVersion(e,l){
 if(l!=='sr'||!e?.source_sha256||!validEvidence(e))return null;
 const pinned=/^[a-f0-9]{40}$/.test(e.source_commit||'')&&Number.isSafeInteger(e.source_start_line)&&Number.isSafeInteger(e.source_end_line)&&e.source_start_line>=1&&e.source_end_line>=e.source_start_line;
 return {sha:e.source_sha256,path:e.source_path,paragraph:e.paragraph_id_sr,pinned,commit:e.source_commit,start:e.source_start_line,end:e.source_end_line};
}
function philEvidenceHref(w,l,q,paragraphId,e=null){
 const version=exactEvidenceVersion(e,l);
 if(version?.pinned)return TheoriaPassages.evidencePassageHref(w,l,q,version.paragraph)+'?rev='+version.commit+'&path='+encodeURIComponent(version.path)+'&lines='+version.start+'-'+version.end;
 const r=philEvidence[w.id+':'+l+':'+TheoriaPassages.digest(q)];
 if(r?.status==='matched'){
  const base=TheoriaPassages.evidencePassageHref(w,l,q,r.paragraph_id);
  return base+'?rev='+r.commit+'&path='+encodeURIComponent(r.path)+'&lines='+r.startLine+'-'+r.endLine;
 }
 return evidencePassageHref(w,l,q,paragraphId);
}
function philEvidenceBadge(w,l,q,e=null){
 const version=exactEvidenceVersion(e,l);
 if(version){
  const label=t('Tačna verzija teksta','Exact text version')+' · '+version.sha.slice(0,12)+'…',tip=esc(t('Proveren kontrolni zbir digitalnog prepisa; nije nezavisna filološka provera.','Verified checksum of the digital transcription; not independent philological review.')+' SHA-256 '+version.sha);
  return version.pinned?'<a class="phil-evidence-version" href="https://github.com/serbian-literature/theoria/blob/'+version.commit+'/'+version.path+'#L'+version.start+'-L'+version.end+'" target="_blank" rel="noopener noreferrer" title="'+tip+'">'+esc(label)+'</a>':'<span class="phil-evidence-version" title="'+tip+'">'+esc(label)+'</span>';
 }
 const r=philEvidence[w.id+':'+l+':'+TheoriaPassages.digest(q)];
 if(r?.status==='matched')return '<a class="phil-evidence-version" href="https://github.com/serbian-literature/theoria/blob/'+r.commit+'/'+r.path+'#L'+r.startLine+'-L'+r.endLine+'" target="_blank" rel="noopener noreferrer" title="'+esc('SHA-256 '+r.sha256)+'">'+t('Verzija odlomka','Passage version')+' · '+r.sha256.slice(0,12)+'…</a>';
 return '<span class="phil-evidence-version">'+t('Verzija navoda nije utvrđena','Quotation version not established')+'</span>';
}

start();

document.addEventListener('click',event=>{
 const note=event.target.closest('.project-footnote');
 document.querySelectorAll('.project-footnote.open').forEach(el=>{if(el!==note)el.classList.remove('open')});
 if(note)note.classList.toggle('open');
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){dismissReaderTip();document.querySelector('.project-footnote.open')?.classList.remove('open')}
 if(e.target.matches('.project-footnote')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}
});
