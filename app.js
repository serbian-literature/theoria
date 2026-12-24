'use strict';

const $ = s => document.querySelector(s);
const main = $('main');
const readStored = (k,fallback) => {try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}};
const store = (k,v) => {try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let en = readStored('theoria-language','sr') === 'en';
let marks = new Set(readStored('theoria-bookmarks',[]));
let works=[], route='dela', key='', query='', category='', renderVersion=0, readerMode='sr';
const textCache=new Map();
const t=(sr,english)=>en?english:sr;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=url=>{try {const u=new URL(url);return /^https?:$/.test(u.protocol)?esc(u.href):''} catch{return ''}};
const categorySr={
 'Applied literary criticism':'Primenjena književna kritika',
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
};
const cat=c=>en?c:(categorySr[c]||c);
const biographies={
 'Dositej Obradović':['1739–1811','Prosvetitelj i filozof koji je obrazovanje povezivao s pisanjem na jeziku šire publike.','Enlightenment writer and philosopher who linked education to writing in a language accessible to a broad public.'],
 'Vuk Stefanović Karadžić':['1787–1864','Reformator pravopisa, leksikograf i sakupljač usmene književnosti.','Spelling reformer, lexicographer and collector of oral literature.'],
 'Petar Kočić':['1877–1916','Pisac i satiričar iz Bosanske Krajine koji je pisao o jeziku uprave i svakodnevnom govoru.','Writer and satirist from Bosanska Krajina who examined the language of officials and everyday speech.'],
 'Jovan Hadžić':['1799–1869','Pravnik i filolog; pod imenom Miloš Svetić učestvovao je u raspravi o reformi pravopisa.','Lawyer and philologist who debated spelling reform under the name Miloš Svetić.'],
 'Svetozar Marković':['1846–1875','Društveni mislilac i književni kritičar.','Social thinker and literary critic.'],
 'Ljubomir Nedić':['1858–1902','Filozof i književni kritičar.','Philosopher and literary critic.']
};
const icons={
 book:'<path d="M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/>',
 filter:'<path d="M2 6H5M10 6H22M2 17H14M19 17H22"/><circle cx="7.5" cy="6" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/>',
 menu:'<path d="M2 5H22M2 12H22M2 19H22"/>'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[k]+'</svg>';
const authorKey=w=>w.author_latn || w.author_sr;
const title=w=>en&&w.title_en?w.title_en:(w.title_latn||w.title_sr);
const href=w=>'#delo/'+encodeURIComponent(w.id);
const writerHref=a=>'#pisac/'+encodeURIComponent(a);
const conceptsHref=a=>'#pojam/'+encodeURIComponent(a);
const hasTranslation=w=>['complete','reviewed','published'].includes(String(w.translation_status||'').toLowerCase())||w.translation?.status==='complete'||w.translation?.status==='reviewed'||w.translation?.status==='published';
const englishDraft=w=>String(w.translation_status||w.translation?.status||'').toLowerCase()!=='reviewed';
const isOCR=w=>w.acquisition_status==='ocr_draft';
const rawPath=w=>'corpus/sr/'+encodeURIComponent(w.id)+'.txt';
const hasReadingEdition=w=>w.sr_reading_path==='corpus/sr_reading/'+w.id+'.txt';
const workPath=(w,lang)=>lang==='sr'&&hasReadingEdition(w)?'corpus/sr_reading/'+encodeURIComponent(w.id)+'.txt':'corpus/'+lang+'/'+encodeURIComponent(w.id)+'.txt';
const authors=()=>[...new Set(works.map(authorKey))].sort((a,b)=>a.localeCompare(b,'sr',{sensitivity:'base'}));
const categories=()=>[...new Set(works.map(w=>w.category).filter(Boolean))].sort((a,b)=>cat(a).localeCompare(cat(b),en?'en':'sr'));
const isIncomplete=w=>w.editorial_status==='incomplete_source';
const isCurrentDraft=w=>isIncomplete(w)||w.editorial_status==='manual_transcription_pending_second_collation'||w.editorial_status==='new_ocr_reading_draft'||(!hasReadingEdition(w)&&isOCR(w));
const status=w=>isIncomplete(w)?t('Nepotpun izvor','Incomplete source'):w.editorial_status==='new_ocr_reading_draft'?t('Novi OCR · čeka proveru','New OCR · awaiting review'):w.editorial_status==='manual_transcription_pending_second_collation'?t('Čitalačko izdanje · čeka stručnu redakturu','Reading edition · awaiting specialist review'):hasReadingEdition(w)?t('Čitljivo digitalno izdanje','Readable digital edition'):w.ocr_review_priority==='severe'?t('OCR · ozbiljne greške','OCR · severe errors'):w.editorial_status==='source_edition_collated'?t('Upoređeno sa izdanjem','Collated against edition'):isOCR(w)?t('OCR · nerevidirano','OCR · unreviewed'):t('Transkripcija izvora','Source transcription');
function norm(s){return String(s??'').toLowerCase().replace(/[абвгдђежзијклљмнњопрстћуфхцчџш]/g,c=>'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')['абвгдђежзијклљмнњопрстћуфхцчџш'.indexOf(c)]).replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function match(s){return norm(s).includes(norm(query.trim()))}
function workMatch(w){return match([w.title_sr,w.title_latn,w.title_en,w.author_sr,w.author_latn,w.topic,w.category,cat(w.category),w.date_or_collection].join(' '))}
function link(url,label){url=safeUrl(url);return url?'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':''}
function renderHeader(){
 document.documentElement.lang=en?'en':'sr-Latn';
 const nav=[['dela','Dela','Works'],['pisci','Pisci','Writers'],['pojmovi','Pojmovi','Concepts'],['polemike','Polemike','Debates'],['o','O projektu','About']];
 let current=route==='delo'?'dela':route==='pisac'?'pisci':route==='pojam'?'pojmovi':route;
 $('header').innerHTML='<div class="wrap row"><a class="brand" href="#dela">THEORIA</a><nav aria-label="'+t('Glavni meni','Main navigation')+'">'+nav.map(([r,s,e])=>'<a href="#'+r+'"'+(current===r?' class="current" aria-current="page"':'')+'>'+t(s,e)+'</a>').join('')+'</nav><div class="tools"><a class="'+(marks.size?'saved':'')+'" href="#sacuvano" aria-label="'+t('Sačuvana dela','Saved works')+'">'+icon('book')+'</a><div class="lang" aria-label="'+t('Jezik menija','Interface language')+'"><button data-lang="sr" class="'+(!en?'active':'')+'" aria-pressed="'+!en+'">SR</button><button data-lang="en" class="'+(en?'active':'')+'" aria-pressed="'+en+'">EN</button></div><button class="mobile" aria-label="'+t('Meni','Menu')+'" aria-expanded="false">'+icon('menu')+'</button></div></div>';
 $('footer').innerHTML='<div class="wrap line"><span>Theoria &nbsp; · &nbsp; '+t('Srpska književnost','Serbian literature')+'</span><a href="#o">'+t('Izvori i prevodi','Sources and translations')+'</a></div>';
}
function searchBox(placeholder){return '<label class="field">'+icon('search')+'<input type="search" id="q" placeholder="'+esc(placeholder)+'" aria-label="'+esc(placeholder)+'" value="'+esc(query)+'"></label>'}
function bookmark(w,cls='mark'){let yes=marks.has(w.id);return '<button type="button" aria-pressed="'+yes+'" aria-label="'+esc(t(yes?'Ukloni iz sačuvanih':'Sačuvaj delo',yes?'Remove bookmark':'Save work')+' · '+title(w))+'" class="'+cls+' '+(yes?'saved':'')+'" data-save="'+esc(w.id)+'">'+icon('book')+'</button>'}
function workCard(w){return '<div class="card"><a href="'+href(w)+'"><div class="inner"><div class="meta">'+esc(cat(w.category))+(w.date_or_collection?'<i></i>'+esc(w.date_or_collection):'')+'</div><h3>'+esc(title(w))+'</h3><p>'+esc(authorKey(w))+'</p><div class="card-status"><span class="badge '+(isCurrentDraft(w)?'ocr':'')+'">'+esc(status(w))+'</span>'+(hasTranslation(w)?'<span class="badge">EN</span>':'')+'</div></div></a>'+bookmark(w)+'</div>'}
function workRow(w){return '<a class="item" href="'+href(w)+'"><span class="label">'+esc(cat(w.category))+(w.date_or_collection?' · '+esc(w.date_or_collection):'')+'</span><h3>'+esc(title(w))+'</h3><p>'+esc(authorKey(w))+' · '+esc(status(w))+'</p></a>'}
const none=()=>'<p class="empty">'+t('Nema rezultata.','No results.')+'</p>';
function listing(){
 if(route==='pisci'){
 const names=authors().filter(a=>match(a+' '+works.find(w=>authorKey(w)===a).author_sr));
 $('.list').innerHTML=names.map(a=>{let ws=works.filter(w=>authorKey(w)===a),b=biographies[a];return '<a class="item writer" href="'+writerHref(a)+'"><h3>'+esc(a)+'</h3><span>'+esc(b?b[0]:t('Umro/la','Died')+' '+ws[0].death)+' · '+ws.length+' '+t('dela','works')+'</span></a>'}).join('')||none();
 $('.count').textContent='('+names.length+')';return;
 }
 if(route==='pojmovi'){
 const cats=categories().filter(c=>match(c+' '+cat(c)));
 $('.list').innerHTML=cats.map(c=>'<a class="item" href="'+conceptsHref(c)+'"><h3>'+esc(cat(c))+'</h3><span>'+works.filter(w=>w.category===c).length+' '+t('dela','works')+'</span></a>').join('')||none();
 $('.count').textContent='('+cats.length+')';return;
 }
 if(!$('.grid'))return;
 const arr=works.filter(w=>(route!=='sacuvano'||marks.has(w.id))&&(!category||w.category===category)&&workMatch(w));
 $('.count').textContent='('+arr.length+')';
 $('.grid').innerHTML=arr.map(workCard).join('')||(route==='sacuvano'&&!marks.size?'<p>'+t('Obeležite delo da biste ga ovde sačuvali.','Bookmark a work to save it here.')+'</p>':none());
}
function home(){
 let saved=route==='sacuvano';
 main.innerHTML=(saved?'':'<section class="hero"><h1>THEORIA</h1><p>'+t('Otkrijte teorijska dela srpskih pisaca...','Discover the theoretical works of Serbian writers...')+'</p><div class="hero-stat">'+works.length+' '+t('dela','works')+' &nbsp; · &nbsp; '+authors().length+' '+t('pisaca','writers')+'</div></section>')+'<section class="wrap section"><div class="line"><h2>'+(saved?t('Sačuvana dela','Saved works'):t('Zbirka dela','Collection'))+'<span class="count"></span></h2><div class="controls">'+searchBox(t('Pretraži dela i pisce...','Search works and writers...'))+'<label class="filter">'+icon('filter')+'<select id="category" aria-label="'+t('Oblast','Subject')+'"><option value="">'+t('Sve oblasti','All subjects')+'</option>'+categories().map(c=>'<option value="'+esc(c)+'">'+esc(cat(c))+'</option>').join('')+'</select></label></div></div><div class="grid"></div></section>';
 $('#category').value=category;listing();
}
function indexPage(){
 let content;
 if(route==='pisci'||route==='pojmovi'){
 content='<h1>'+ (route==='pisci'?t('Pisci','Writers'):t('Pojmovi i oblasti','Concepts and subjects'))+'<span class="count"></span></h1>'+(route==='pojmovi'?'<p class="desc">'+t('Pregled dela prema predmetnim oblastima navedenim u katalogu. Zasebne definicije i citati biće dodavani nakon kritičke obrade tekstova.','Browse the subject categories recorded in the source catalogue. Separate definitions and quotations will be added when texts are critically studied.')+'</p>':'')+searchBox(t('Pretraži...','Search...'))+'<div class="list"></div>';
 } else if(route==='pisac'){
 const arr=works.filter(w=>authorKey(w)===key),b=biographies[key];
 if(!arr.length)content='<h1>'+t('Pisac nije pronađen','Writer not found')+'</h1><a href="#pisci">'+t('Svi pisci','All writers')+'</a>';
 else content='<a href="#pisci">'+t('Svi pisci','All writers')+'</a><h1>'+esc(key)+'</h1><p lang="sr-Cyrl" class="native-title">'+esc(arr[0].author_sr)+'</p><p>'+esc(b?b[0]:t('Godina smrti: ','Year of death: ')+arr[0].death)+'</p>'+(b?'<p class="desc">'+esc(b[en?2:1])+'</p>':'')+'<h2>'+t('Oblasti','Subjects')+'</h2><div class="subject-links">'+[...new Set(arr.map(w=>w.category))].map(c=>'<a href="'+conceptsHref(c)+'">'+esc(cat(c))+'</a>').join('')+'</div><h2>'+t('Dela','Works')+' ('+arr.length+')</h2>'+arr.map(workRow).join('');
 } else if(route==='pojam'){
 const arr=works.filter(w=>w.category===key);
 content='<a href="#pojmovi">'+t('Pojmovi i oblasti','Concepts and subjects')+'</a><h1>'+esc(cat(key))+'</h1>'+arr.map(workRow).join('');
 } else if(route==='polemike'){
 let arr=works.filter(w=>/polemics/i.test(w.category));
 content='<h1>'+t('Polemike','Debates')+'</h1><p class="desc">'+t('Odgovori, rasprave i jezičke polemike u zbirci.','Replies, arguments and language debates in the collection.')+'</p>'+arr.map(workRow).join('');
 } else {
 const sr=works.filter(w=>!isOCR(w)).length,ocr=works.length-sr;
 const translated=works.filter(hasTranslation).length, incomplete=works.filter(isIncomplete).length, reading=works.filter(hasReadingEdition).length;
 content='<h1>'+t('O projektu','About Theoria')+'</h1><p class="desc">'+t('Theoria je digitalna čitaonica teorijskih dela srpskih pisaca. Cilj je objavljivanje celovitih dela iz javnog domena; tekstovi sa nepotpunim izvorom ili nedovršenom redakturom jasno su označeni.','Theoria is a digital reading room for Serbian theoretical writing. Its goal is to publish complete works in the public domain; incomplete sources and texts still awaiting editing are explicitly marked.')+'</p><h2>'+t('Izvori i status tekstova','Sources and text status')+'</h2><p class="desc">'+t('Katalog sadrži '+works.length+' tekstova ('+sr+' prvobitnih transkripcija izvora i '+ocr+' prvobitnih OCR nacrta). Objavljeno je '+reading+' zasebnih čitalačkih izdanja; '+incomplete+' izvora i dalje su nepotpuna. Svako delo ima podatke o izvoru i statusu redakture.','The catalogue contains '+works.length+' texts ('+sr+' initial source transcriptions and '+ocr+' initial OCR drafts). There are '+reading+' separate reading editions; '+incomplete+' sources remain incomplete. Source information and editorial status accompany each work.')+'</p><p class="desc">'+t('Engleski prevodi objavljuju se tek po završetku celog dela. Kada prevod postoji, čitalac može odabrati izvornik, prevod ili čitanje uporedo. Završeni prevodi: '+translated+'.','English translations appear only after a complete work is translated. Where an English translation is available, the reader can choose the original, translation or side-by-side reading. Completed translations: '+translated+'.')+'</p><p><a href="corpus/catalogue.json">'+t('Katalog (JSON)','Catalogue (JSON)')+'</a> · '+t('Sačuvana dela ostaju u ovom pregledaču.','Bookmarks are stored in this browser.')+'</p>';
 }
 main.innerHTML='<section class="wrap sub">'+content+'</section>';
 if($('#q'))listing();
}
function getText(w,lang){
 const path=workPath(w,lang);
 if(!textCache.has(path))textCache.set(path,fetch(path).then(r=>{if(!r.ok||r.headers.get('content-type')?.includes('text/html'))throw Error('HTTP '+r.status);return r.text()}).then(s=>{if(!s.trim())throw Error('empty text');return s}).catch(e=>{textCache.delete(path);throw e}));
 return textCache.get(path);
}
function pane(lang){const label=lang==='sr'?t('Srpski · tekst za čitanje','Serbian · reading text'):t('Engleski · prevod','English · translation');return '<article class="text-pane" lang="'+(lang==='sr'?'sr':'en')+'"><div class="label">'+label+'</div><div class="reading-text" data-pane="'+lang+'" role="region" aria-label="'+label+'" tabindex="0" aria-busy="true">'+t('Učitavanje teksta…','Loading text…')+'</div></article>'}
function renderAnnotatedText(target,txt,notes){
 target.replaceChildren();
 const entries=(Array.isArray(notes)?notes:[]).filter(n=>n.term&&n.note);
 if(!entries.length){target.textContent=txt;return;}
 const notesByTerm=new Map(entries.map(n=>[n.term,n]));
 for(const n of entries)for(const alias of Array.isArray(n.aliases)?n.aliases:[]){if(typeof alias==='string'&&alias&&!notesByTerm.has(alias))notesByTerm.set(alias,n);}
 const terms=[...notesByTerm.keys()].sort((a,b)=>b.length-a.length);
 const escapeRegExp=s=>s.replace(/[.*+?^${}()|\[\]\\]/g,'\\$&');
 // Match complete words, including Unicode letters and combining marks.
 const wordEdge=/[\p{L}\p{M}\p{N}_]/u;
 const bounded=s=>(wordEdge.test([...s][0])?'(?<![\\p{L}\\p{M}\\p{N}_])':'')+escapeRegExp(s)+(wordEdge.test([...s].at(-1))?'(?![\\p{L}\\p{M}\\p{N}_])':'');
 const pattern=new RegExp(terms.map(bounded).join('|'),'gu');
 let cursor=0;
 for(const m of txt.matchAll(pattern)){
  target.append(document.createTextNode(txt.slice(cursor,m.index)));
  const n=notesByTerm.get(m[0]),span=document.createElement('span');
  span.className='word';span.tabIndex=0;span.textContent=m[0];span.title=n.note;
  span.setAttribute('aria-label',m[0]+': '+n.note);
  const hide=()=>document.querySelector('#tip')?.remove();
  const show=()=>{hide();const tip=document.createElement('div');tip.id='tip';tip.setAttribute('role','tooltip');
    const title=document.createElement('b');title.textContent=m[0];tip.append(title,document.createTextNode(n.note));document.body.append(tip);
    const r=span.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
    tip.style.left=Math.max(8,Math.min(r.left,window.innerWidth-w-8))+'px';
    tip.style.top=(r.bottom+h+16<=window.innerHeight?r.bottom+8:Math.max(8,r.top-h-8))+'px';};
  span.addEventListener('mouseenter',show);span.addEventListener('mouseleave',hide);span.addEventListener('focus',show);span.addEventListener('blur',hide);span.addEventListener('click',show);span.addEventListener('keydown',e=>{if(e.key==='Escape')hide();if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}});
  target.append(span);cursor=m.index+m[0].length;
 }
 target.append(document.createTextNode(txt.slice(cursor)));
}
function reader(w,version){
 if(!hasTranslation(w))readerMode='sr';
 const modes=[['sr',t('Izvornik','Original')],['en','English'],['split',t('Uporedo','Side by side')]];
 const source=link(w.source_url,hasReadingEdition(w)?t('Izvor prvobitnog prepisa','Source of initial transcription'):t('Izvor teksta','Text source'));
 const readingSource=link(w.reading_source_url,t('Izvor čitalačkog izdanja','Reading edition source'));
 const warn=isCurrentDraft(w)||(!hasReadingEdition(w)&&w.ocr_review_priority==='severe');
 const readerNotice=isIncomplete(w)?t('Upozorenje: izvor nije potpun. Dostupan je samo deo dela; nedostajući tekst još nije obnovljen. Ne citirajte ovu verziju kao celovito delo.','Warning: the source is incomplete. Only part of the work is available; missing text has not yet been recovered. Do not cite this as the complete work.')+' '+source:hasReadingEdition(w)?esc(t(w.reading_scope_sr||w.reading_scope,w.reading_scope))+' '+readingSource:w.ocr_review_priority==='severe'?t('Upozorenje: teško oštećen OCR; za čitanje i citiranje koristi faksimil sve dok prepis ne bude proveren.','Warning: severely corrupted OCR; consult the facsimile until the transcription is verified.')+' '+source:w.editorial_status==='source_edition_collated'?t('Tekst je upoređen sa navedenim izdanjem i uređen za čitanje.','This text has been collated with the cited edition and formatted for reading.'):isOCR(w)?t('OCR nacrt: automatizovani prvi prolaz kroz prelom; poređenje sa izdanjem i redaktura još nisu završeni.','OCR draft: initial mechanical layout cleanup; collation and editing against the edition are still pending.'):t('Transkripcija izvora nije nezavisno upoređena sa štampanim izdanjem.','Source transcription has not been independently collated against the printed edition.');
 const rawQuality=hasReadingEdition(w)?'<details class="raw-input"><summary>'+t('Napomena o prvobitnom prepisu (ne o čitalačkom izdanju)','Initial transcription warning (not the reading edition)')+'</summary><p>'+t('Ova napomena odnosi se samo na sačuvani raniji prepis. Aktuelno čitalačko izdanje ima zaseban izvor i opis iznad teksta.','This note refers only to the archived earlier transcription. The current reading edition has its own source and scope above the text.')+'</p><p lang="en">'+esc(w.quality||'')+'</p><div class="links">'+source+'<a href="'+rawPath(w)+'" download>'+t('Preuzmi prvobitni prepis (TXT)','Download initial transcription (TXT)')+'</a></div></details>':'<p lang="en">'+esc(w.quality||'')+'</p>';
 const revision=(w.revision_urls||'').split(/[\s,;]+/).filter(Boolean).map((u,i)=>link(u,t('Revizija','Revision')+' '+(i+1))).filter(Boolean).join(' · ');
 main.innerHTML='<section class="wrap sub reader"><div class="line"><a href="#dela">'+t('Zbirka dela','Collection')+'</a>'+bookmark(w,'outline')+'</div><span class="label">'+esc(cat(w.category))+(w.date_or_collection?' · '+esc(w.date_or_collection):'')+'</span><h1>'+esc(title(w))+'</h1>'+(title(w)!==w.title_sr?'<p class="native-title" lang="sr-Cyrl">'+esc(w.title_sr)+'</p>':'')+'<p><a href="'+writerHref(authorKey(w))+'">'+esc(authorKey(w))+'</a></p><div class="reader-metadata">'+(w.words?'<span class="badge">'+Number(w.reading_words||w.words).toLocaleString(en?'en':'sr')+' '+t('reči (približno)','words (approx.)')+'</span>':'')+'<span class="badge '+(isCurrentDraft(w)?'ocr':'')+'">'+esc(status(w))+'</span></div><div class="source-note '+(warn?'warn':'')+'">'+readerNotice+'</div><div class="tabs" role="group" aria-label="'+t('Način čitanja','Reading mode')+'">'+modes.map(([m,label])=>'<button type="button" data-mode="'+m+'"'+(m!=='sr'&&!hasTranslation(w)?' disabled title="'+t('Kompletan prevod još nije dostupan','A complete translation is not yet available')+'"':'')+' aria-pressed="'+(m===readerMode)+'" class="'+(m===readerMode?'active':'')+'">'+label+'</button>').join('')+'</div>'+(!hasTranslation(w)?'<p class="translation-status">'+t('Engleski prevod još nije dostupan. Uporedno čitanje biće omogućeno nakon objave kompletnog prevoda.','The English translation is not yet available. Side-by-side reading will be enabled once a complete translation has been published.')+'</p>':readerMode!=='sr'&&englishDraft(w)?'<p class="translation-status">'+t('Kompletan engleski prevod; čeka stručnu redakturu.','Complete English translation; awaiting scholarly review.')+'</p>':'')+'<div class="spread '+(readerMode==='split'?'parallel':'single')+'">'+(readerMode!=='en'?pane('sr'):'')+(readerMode!=='sr'?pane('en'):'')+'</div><section class="provenance"><h2>'+t('Izvor i izdanje','Source and edition')+'</h2><p>'+esc(w.source_edition||'')+'</p><p lang="en">'+esc(w.rights||'')+'</p><div class="links">'+(hasReadingEdition(w)?readingSource:source)+((hasReadingEdition(w)?readingSource:source)&&revision?' · ':'')+revision+'<a href="'+workPath(w,'sr')+'" download>'+(hasReadingEdition(w)?t('Preuzmi čitljivu verziju (TXT)','Download reading edition (TXT)'):t('Preuzmi izvorni TXT','Download original TXT'))+'</a>'+(hasTranslation(w)?'<a href="'+workPath(w,'en')+'" download>'+t('Preuzmi engleski TXT','Download English TXT')+'</a>':'')+'</div>'+rawQuality+'</section></section>';
 const langs=readerMode==='split'?['sr','en']:[readerMode];
 langs.forEach(async lang=>{
 try{
  const txt=await getText(w,lang);
  if(version!==renderVersion)return;
  const target=$('[data-pane="'+lang+'"]');if(!target)return;
  if(lang==='en')renderAnnotatedText(target,txt,w.notes_en);else target.textContent=txt;target.setAttribute('aria-busy','false');
 }catch(e){
  if(version!==renderVersion)return;
  const target=$('[data-pane="'+lang+'"]');if(!target)return;
  target.textContent=t('Tekst nije moguće učitati. Proverite vezu ili preuzmite TXT iz izvora.','The text could not be loaded. Check your connection or use the TXT download below.');target.setAttribute('aria-busy','false');target.classList.add('load-error');
 }
 });
}
function draw(){
 document.querySelector('#tip')?.remove();
 const version=++renderVersion;
 let raw=location.hash.slice(1).split('/');
 route=raw[0]||'dela';try{key=decodeURIComponent(raw.slice(1).join('/'))}catch{key=''}
 renderHeader();
 if(route==='delo'){
  const w=works.find(x=>x.id===key);
  document.title=(w?title(w)+' · ':'')+'Theoria';
  if(w)return reader(w,version);
  main.innerHTML='<section class="wrap sub"><h1>'+t('Delo nije pronađeno','Work not found')+'</h1><a href="#dela">'+t('Zbirka dela','Collection')+'</a></section>';
  return;
 }
 document.title='Theoria — '+t('Srpska književnost','Serbian literature');
 if(['pisci','pisac','pojmovi','pojam','polemike','o'].includes(route))return indexPage();
 home();
}
document.addEventListener('input',e=>{if(e.target.id==='q'){query=e.target.value;listing()}});
document.addEventListener('change',e=>{if(e.target.id==='category'){category=e.target.value;listing()}});
document.addEventListener('click',e=>{
 const button=e.target.closest('button');
 if(button?.dataset.lang){en=button.dataset.lang==='en';store('theoria-language',en?'en':'sr');draw()}
 if(button?.dataset.save){const id=button.dataset.save;marks.has(id)?marks.delete(id):marks.add(id);store('theoria-bookmarks',[...marks]);draw()}
 if(button?.dataset.mode&&!button.disabled){readerMode=button.dataset.mode;draw()}
 if(button?.classList.contains('mobile')){const expanded=$('nav').classList.toggle('open');button.setAttribute('aria-expanded',expanded)}
 if(e.target.closest('nav a,.brand'))$('nav').classList.remove('open');
 if(!e.target.closest('.word,#tip'))document.querySelector('#tip')?.remove();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('nav')?.classList.remove('open');$('.mobile')?.setAttribute('aria-expanded','false')}});
window.addEventListener('hashchange',()=>{query=category='';readerMode='sr';draw();scrollTo(0,0)});
async function start(){
 renderHeader();
 main.innerHTML='<section class="wrap sub"><p role="status">'+t('Učitavanje kataloga…','Loading catalogue…')+'</p></section>';
 try {
  const r=await fetch('corpus/catalogue.json');if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.json();if(!Array.isArray(data))throw Error('invalid catalogue');
  works=data.filter(w=>/^T\d+$/.test(w.id)&&w.filename&&w.title_sr&&w.author_sr);
  if(!works.length)throw Error('empty catalogue');
  draw();
 }catch(e){main.innerHTML='<section class="wrap sub"><h1>'+t('Katalog nije dostupan','Catalogue unavailable')+'</h1><p>'+t('Pokušajte da osvežite stranicu.','Try refreshing the page.')+'</p></section>';console.error(e)}
}
start();
