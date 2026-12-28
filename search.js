/* Dedicated, accessible full-text search and bibliography controls for Theoria. */
(function(root){
'use strict';
const Core=root.TheoriaSearchCore;
if(!Core)throw Error('TheoriaSearchCore must be loaded before search.js');
const esc=Core.esc, pathRoot='art/design/jaksic-devojka-u-plavom.jpg';
const art={id:'jaksic-devojka-u-plavom',path:pathRoot,artist:'Đura Jakšić',title_sr:'Devojka u plavom',title_en:'Girl in Blue',year:'1856',width:2685,height:3281,source_url:'https://commons.wikimedia.org/wiki/File:%C4%90ura_Jak%C5%A1i%C4%87_-_Devojka_u_plavom,_1856,_Narodni_muzej_u_Beogradu,_Zbirka_Joce_Vuji%C4%87a.jpg',license_url:'https://creativecommons.org/publicdomain/mark/1.0/',collection_sr:'Narodni muzej Srbije, Zbirka Joce Vujića',collection_en:'National Museum of Serbia, Joca Vujić Collection'};
let cfg=null, worker=null, serial=0, job=null;
const citations=new Map();
const state={query:'',scope:'both',author:'',searched:false,results:new Map(),selected:new Set(),done:0,total:0,errors:0,running:false,cancelled:false,visibleCount:40,philFilters:{}};
const getEl=s=>document.querySelector(s);
const loc=(s,e)=>cfg?.t?cfg.t(s,e):cfg?.lang==='en'?e:s;
const lang=()=>cfg?.lang==='en'?'en':'sr';
const anyText=w=>[w.title_sr,w.title_latn,w.title_en,w.author_sr,w.author_latn,w.category,w.topic].filter(Boolean).join(' ');
const metadataMatches=(w,q)=>Core.normalize(anyText(w)).includes(q);
const name=w=>cfg?.title?cfg.title(w):lang()==='en'?(w.title_en||w.title_latn||w.title_sr):(w.title_sr||w.title_latn);
const author=w=>cfg?.author?cfg.author(w):w.author_latn||w.author_sr;
const workHref=w=>cfg?.href?cfg.href(w):'#delo/'+encodeURIComponent(w.id);
const path=(w,l)=>cfg?.workPath?cfg.workPath(w,l):(l==='en'?w.en_path:w.sr_reading_path||w.sr_path);
const resultHref=(w,l,h)=>{
 const p=root.TheoriaPassages;
 return p?.evidencePassageHref?p.evidencePassageHref(w,l,h.match,h.paragraphId||''):workHref(w)+'/'+l;
};
function configure(options){
 cfg=Object.assign({},cfg||{},options||{});
 if(Array.isArray(cfg.works))for(const w of cfg.works)citations.set(w.id,w);
}
function option(value,text,selected){return '<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(text)+'</option>'}
function scopeWorks(){
 const all=Array.isArray(cfg?.works)?cfg.works:[];
 return all.filter(w=>(!state.author||(w.author_latn||w.author_sr)===state.author)&&(state.scope!=='en'||Core.englishAvailable(w))&&(!cfg.philMatch||cfg.philMatch(w,state.philFilters)));
}
function render(options){
 configure(options);
 const authors=[...new Map((cfg.works||[]).map(w=>[w.author_latn||w.author_sr,author(w)])).entries()].sort((a,b)=>a[1].localeCompare(b[1],lang()==='en'?'en':'sr'));
 const main=cfg.main||getEl('main');if(!main)return;
 main.innerHTML='<section class="wrap sub theoria-search"><div class="search-intro"><div><p class="search-eyebrow">'+esc(loc('ARHIV · ISTRAŽIVANJE','ARCHIVE · RESEARCH'))+'</p><h1>'+esc(loc('Pretraživanje tekstova','Full-text search'))+'</h1><form id="theoria-full-search" class="full-search-form"><label for="theoria-search-query">'+esc(loc('Reč ili izraz','Word or phrase'))+'</label><div class="full-search-input"><input id="theoria-search-query" name="query" type="search" required minlength="2" maxlength="180" autofocus placeholder="'+esc(loc('npr. književnost, sloboda, lepota','e.g. literature, freedom, beauty'))+'" value="'+esc(state.query)+'"><button type="submit" class="search-primary">'+esc(loc('Pretraži','Search'))+'</button><button type="button" id="theoria-search-reset" class="search-secondary">'+esc(loc('Poništi','Reset'))+'</button></div><div class="search-filters"><label>'+esc(loc('Jezik teksta','Text language'))+'<select name="scope">'+option('both',loc('Oba jezika','Both languages'),state.scope==='both')+option('sr',loc('Srpski','Serbian'),state.scope==='sr')+option('en',loc('Engleski','English'),state.scope==='en')+'</select></label><label>'+esc(loc('Pisac','Writer'))+'<select name="author">'+option('',loc('Svi pisci','All writers'),!state.author)+authors.map(([v,n])=>option(v,n,state.author===v)).join('')+'</select></label></div>'+(cfg.philFiltersHTML?cfg.philFiltersHTML(state.philFilters,true):'')+'<p class="search-hint">'+esc(loc('Ćirilica i latinica, velika i mala slova i dijakritički znaci upoređuju se bez razlike. Odlomci su prikazani iz izvornog digitalnog teksta.','Cyrillic and Latin, letter case and diacritics are matched equivalently. Excerpts show the unchanged digital source text.'))+'</p></form></div><figure class="search-art"><img src="'+pathRoot+'" alt="'+esc(loc('Devojka u plavom, slika Đure Jakšića','Girl in Blue, painting by Đura Jakšić'))+'" width="'+art.width+'" height="'+art.height+'" decoding="async"><figcaption><span class="painting-name">'+esc(loc('Devojka u plavom','Girl in Blue'))+'</span><span class="painting-byline">'+esc(loc('Đura Jakšić · 1856.','Đura Jakšić · 1856'))+'</span><a href="'+esc(art.source_url)+'" target="_blank" rel="noopener noreferrer">'+esc(loc('Saznajte više','Learn more'))+'</a></figcaption></figure></div><section class="search-status-panel" aria-label="'+esc(loc('Rezultati pretrage','Search results'))+'"><div class="search-progress-line"><p id="theoria-search-status" role="status" aria-live="polite"></p><button type="button" id="theoria-search-cancel" class="search-secondary" hidden>'+esc(loc('Zaustavi','Cancel'))+'</button></div><progress id="theoria-search-progress" hidden value="0" max="1"></progress><div class="search-export-panel"><h2>'+esc(loc('Izvoz bibliografskih podataka','Export bibliographic records'))+'</h2><div class="search-export-controls"><label>'+esc(loc('Obuhvat','Scope'))+'<select id="theoria-export-scope">'+option('results',loc('Svi rezultati','All results'),true)+option('selected',loc('Označena dela','Selected works'),false)+option('catalogue',loc('Ceo katalog','Entire catalogue'),false)+'</select></label><div class="search-export-buttons">'+exportButton('ris','RIS')+exportButton('bib','BibTeX')+exportButton('txt',loc('Citati (TXT)','Citations (TXT)'))+'</div></div><p id="theoria-export-count" aria-live="polite"></p><p class="search-export-help">'+esc(loc('Podaci uključuju izvor, datovanje i datum pristupa. Ako prva objava nije potvrđena, datovanje je označeno kao takvo.','Records include source, dating basis and date accessed. Where first publication is unverified, the dating basis is identified.'))+'</p></div><div id="theoria-search-selectbar" class="search-selectbar" hidden><label><input type="checkbox" id="theoria-select-all"> '+esc(loc('Označi sve rezultate','Select all results'))+'</label></div><div id="theoria-search-results" aria-busy="false"></div><button type="button" id="theoria-search-more" class="search-secondary" hidden>'+esc(loc('Prikaži još rezultata','Show more results'))+'</button></section></section>';
 if(!state.searched)getEl('#theoria-export-scope').value='catalogue';
 bindPage();paint();
}
function exportButton(format,label){return '<button type="button" class="search-secondary" data-search-export="'+format+'">'+esc(label)+'</button>'}
function bindPage(){
 const form=getEl('#theoria-full-search');if(!form)return;
 form.addEventListener('submit',ev=>{
  ev.preventDefault();const data=new FormData(form),q=String(data.get('query')||'').trim();
  if(Core.normalize(q).length<2){getEl('#theoria-search-status').textContent=loc('Unesite najmanje dva znaka.','Enter at least two characters.');return}
  state.query=q;state.scope=String(data.get('scope')||'both');state.author=String(data.get('author')||'');state.philFilters=Object.fromEntries(['level','completeness','facsimile','orthography','translationOrigin'].map(k=>[k,String(data.get(k)||'')]));search();
 });
 getEl('#theoria-search-reset')?.addEventListener('click',()=>{cancel(false);Object.assign(state,{query:'',scope:'both',author:'',searched:false,results:new Map(),selected:new Set(),done:0,total:0,errors:0,running:false,cancelled:false,visibleCount:40,philFilters:{}});render(cfg);getEl('#theoria-search-query')?.focus()});
 getEl('#theoria-search-cancel')?.addEventListener('click',()=>cancel(true));
 getEl('#theoria-search-more')?.addEventListener('click',()=>{state.visibleCount+=40;paintResults()});
 getEl('#theoria-export-scope')?.addEventListener('change',paintExport);
 getEl('#theoria-select-all')?.addEventListener('change',ev=>{if(ev.target.checked)for(const id of state.results.keys())state.selected.add(id);else state.selected.clear();paintResults();paintExport()});
 getEl('#theoria-search-results')?.addEventListener('change',ev=>{
  if(ev.target.matches('input[data-select-work]')){const id=ev.target.dataset.selectWork;if(ev.target.checked)state.selected.add(id);else state.selected.delete(id);paintExport();paintSelection()}
 });
}
function cancel(notify=false){
 if(job){job.cancelled=true;job.controller?.abort();worker?.postMessage({type:'cancel'});job=null}
 if(state.running){state.running=false;state.cancelled=notify;paint()}
}
function search(){
 cancel(false);state.searched=true;state.results=new Map();state.selected=new Set();state.done=0;state.errors=0;state.cancelled=false;state.visibleCount=40;
 const q=Core.normalize(state.query),ws=scopeWorks(),tasks=[];
 for(const w of ws){
  if(metadataMatches(w,q))state.results.set(w.id,{w,metadata:true,texts:new Map()});
  if(state.scope!=='en'&&path(w,'sr'))tasks.push({id:w.id,lang:'sr',path:path(w,'sr')});
  if(state.scope!=='sr'&&Core.englishAvailable(w)&&path(w,'en'))tasks.push({id:w.id,lang:'en',path:path(w,'en')});
 }
 tasks.sort((a,b)=>Number(state.results.has(b.id))-Number(state.results.has(a.id)));
 state.total=tasks.length;state.running=tasks.length>0;
 if(getEl('#theoria-export-scope'))getEl('#theoria-export-scope').value='results';
 const id=++serial;job={id,cancelled:false,tasks,controller:new AbortController()};
 paint();
 if(!tasks.length){state.running=false;job=null;paint();return}
 try{
  if(!worker){worker=new Worker('search-worker.js');worker.onmessage=e=>receive(e.data);worker.onerror=()=>{worker.terminate();worker=null;if(job&&!job.cancelled){const taskList=job.tasks;const already=state.done;fallback(job.id,taskList,already)}}}
  worker.postMessage({type:'search',id,tasks,query:state.query});
 }catch(e){fallback(id,tasks)}
}
async function fallback(id,tasks,already=0){
 // Workers are allowed by GitHub Pages; fallback is bounded and asynchronous.
 // Restarting on worker failure deduplicates results. No background fetches before search.
 if(already){state.done=0;state.errors=0}
 let i=0,done=0,errors=0;
 async function run(){
  for(;;){
   if(!job||job.id!==id||job.cancelled)return;const task=tasks[i++];if(!task)return;
   try{
    const res=await fetch(task.path,{cache:'no-cache',signal:job.controller.signal});if(!res.ok)throw Error('HTTP '+res.status);
    const text=await res.text();if(!text.trim()||res.headers.get('content-type')?.includes('text/html'))throw Error('not text');
    if(job?.id!==id)return;
    const found=Core.findHits(text,state.query,{paragraphPassages:root.TheoriaPassages?.paragraphPassages});
    if(found.count)receive({id,type:'result',task,...found});
   }catch(e){errors++}
   if(job?.id!==id)return;receive({id,type:'progress',done:++done,total:tasks.length,errors});
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 await Promise.all(Array.from({length:Math.min(4,tasks.length)},run));
 receive({id,type:'complete',done,total:tasks.length,errors});
}
let scheduled=false;
function schedulePaint(){
 if(scheduled)return;scheduled=true;
 const defer=root.requestAnimationFrame||((cb)=>setTimeout(cb,16));
 defer(()=>{scheduled=false;paint()});
}
function receive(msg){
 if(!job||msg.id!==job.id||job.cancelled)return;
 if(msg.type==='result'){
  const w=citations.get(msg.task.id);if(!w)return;
  const item=state.results.get(w.id)||{w,metadata:false,texts:new Map()};
  item.texts.set(msg.task.lang,{count:msg.count,hits:msg.hits});state.results.set(w.id,item);
 }
 if(msg.type==='progress'||msg.type==='complete'){
  state.done=msg.done;state.total=msg.total;state.errors=msg.errors||0;
  if(msg.type==='complete'){state.running=false;job=null}
 }
 schedulePaint();
}
function paint(){
 const rootEl=getEl('.theoria-search');if(!rootEl)return;
 const status=getEl('#theoria-search-status'),progress=getEl('#theoria-search-progress'),cancelBtn=getEl('#theoria-search-cancel');
 if(!status)return;
 const docs=state.results.size,files=state.done+' / '+state.total;
 if(!state.searched)status.textContent=loc('Unesite upit za pretragu ili izvezite bibliografske podatke celog kataloga.','Enter a query to search, or export bibliographic records for the entire catalogue.');
 else{
  const num=loc('Broj pronađenih dela: ','Matching works: ')+docs;
  const scanned=loc('Pretraženi tekstovi: ','Texts searched: ')+files;
  const label=state.running?loc('Pretraživanje u toku. ','Searching. '):state.cancelled?loc('Pretraga zaustavljena; prikazani su delimični rezultati. ','Search cancelled; partial results are shown. '):loc('Pretraga završena. ','Search complete. ');
  const err=state.errors?loc(' · Neučitani tekstovi: ',' · Texts not loaded: ')+state.errors:'';
  status.textContent=label+num+' · '+scanned+err;
 }
 progress.hidden=!state.running;progress.max=Math.max(1,state.total);progress.value=state.done;
 cancelBtn.hidden=!state.running;
 getEl('#theoria-search-results')?.setAttribute('aria-busy',String(state.running));
 paintResults();paintExport();
}
function sortedResults(){
 return [...state.results.values()].sort((a,b)=>(Number(b.metadata)-Number(a.metadata))||(author(a.w).localeCompare(author(b.w),lang()==='en'?'en':'sr'))||name(a.w).localeCompare(name(b.w),lang()==='en'?'en':'sr'));
}
function paintResults(){
 const box=getEl('#theoria-search-results');if(!box)return;
 const rows=sortedResults(),bar=getEl('#theoria-search-selectbar');
 bar.hidden=!rows.length;
 if(!rows.length){
  box._theoriaRendered='';box.innerHTML=!state.running&&state.searched?'<p class="search-empty">'+esc(loc('Nije pronađen traženi izraz. Pokušajte s kraćim ili drugačijim izrazom.','No matching phrase was found. Try a shorter or different phrase.'))+'</p>':'';
 }else {const html=rows.slice(0,state.visibleCount).map(resultCard).join('');if(box._theoriaRendered!==html){const focused=document.activeElement?.dataset?.selectWork;box.innerHTML=html;box._theoriaRendered=html;if(focused)box.querySelector('input[data-select-work="'+focused+'"]')?.focus({preventScroll:true});}}
 const more=getEl('#theoria-search-more');more.hidden=rows.length<=state.visibleCount;
 if(!more.hidden)more.textContent=loc('Prikaži još rezultata','Show more results')+' ('+(rows.length-state.visibleCount)+')';
 paintSelection();
}
function paintSelection(){
 const all=getEl('#theoria-select-all');if(!all)return;
 all.checked=state.results.size>0&&state.selected.size===state.results.size;
 all.indeterminate=state.selected.size>0&&state.selected.size<state.results.size;
}
function resultCard(item){
 const w=item.w,title=esc(name(w)),url=esc(workHref(w));
 const date=cfg?.workDate?cfg.workDate(w):w.chronology_year||'';
 let hits='';
 for(const [l,v] of item.texts){
  const label=l==='sr'?(w.original_language==='en'?loc('Srpski prevod','Serbian translation'):loc('Srpski tekst','Serbian text')):(w.original_language==='en'?loc('Engleski izvornik','English original'):loc('Engleski prevod','English translation'));
  hits+='<section class="search-hit-language"><h4>'+esc(label)+' · '+esc(loc('broj pogodaka: ','matches: '))+v.count+'</h4>'+v.hits.map(h=>'<a class="search-hit" href="'+esc(resultHref(w,l,h))+'" lang="'+(l==='en'?'en':/[\u0400-\u04ff]/.test(h.match+h.before+h.after)?'sr-Cyrl':'sr-Latn')+'"><span>'+esc(h.before)+'</span><mark>'+esc(h.match)+'</mark><span>'+esc(h.after)+'</span><span class="search-hit-arrow" aria-hidden="true"> ↗</span></a>').join('')+'</section>';
 }
 return '<article class="search-result"><div class="search-result-heading"><label class="search-check"><input type="checkbox" data-select-work="'+esc(w.id)+'"'+(state.selected.has(w.id)?' checked':'')+' aria-label="'+esc(loc('Označi delo: ','Select work: ')+name(w))+'"></label><div><h3><a href="'+url+'">'+title+'</a></h3><p>'+esc(author(w))+(cfg?.workType&&cfg.workType(w)?' · '+esc(cfg.workType(w)):'')+(date?' · '+esc(date):'')+'</p>'+(cfg?.workStatusTags?cfg.workStatusTags(w):'')+'</div></div>'+(item.metadata?'<p class="search-match-type">'+esc(loc('Pogodak u bibliografskim podacima','Bibliographic match'))+'</p>':'')+hits+'</article>';
}
function listForExport(){
 const select=getEl('#theoria-export-scope'),scope=select?.value||'catalogue';
 if(scope==='catalogue')return Array.isArray(cfg?.works)?cfg.works:[];
 const rows=sortedResults();return (scope==='selected'?rows.filter(r=>state.selected.has(r.w.id)):rows).map(r=>r.w);
}
function paintExport(){
 const n=listForExport().length,box=getEl('#theoria-export-count');
 if(box)box.textContent=loc('Broj dela za izvoz: ','Works to export: ')+n+(state.running&&getEl('#theoria-export-scope')?.value!=='catalogue'?loc(' · delimični rezultati pretrage',' · partial search results'):'');
 document.querySelectorAll('[data-search-export]').forEach(b=>{b.disabled=n===0});
}
function download(text,format,filename){
 const ext=format==='bib'?'bib':format==='ris'?'ris':'txt';
 const type=ext==='ris'?'application/x-research-info-systems':ext==='bib'?'application/x-bibtex':'text/plain';
 const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=filename+'.'+ext;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function citationButtons(w,options={}){
 configure(options);citations.set(w.id,w);
 const button=(type,text)=>'<button type="button" class="search-secondary" data-work-cite="'+type+'" data-cite-id="'+esc(w.id)+'">'+esc(text)+'</button>';
 return '<section class="work-citation"><h3>'+esc(loc('Citiranje i izvoz','Citation and export'))+'</h3><div class="search-export-buttons">'+button('copy',loc('Kopiraj citat','Copy citation'))+button('ris','RIS')+button('bib','BibTeX')+button('txt',loc('Citiranje (TXT)','Citation (TXT)'))+'</div><p class="citation-message" id="citation-message-'+esc(w.id)+'" role="status" aria-live="polite"></p></section>';
}
async function copyCitation(w,button){
 const text=Core.citation(w,{lang:lang()});
 let ok=false;try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true}}catch{}
 if(!ok){
  const ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{ok=document.execCommand('copy')}catch{}ta.remove();button?.focus();
 }
 const indicator=getEl('#citation-message-'+w.id);
 if(indicator)indicator.textContent=ok?loc('Citat je kopiran.','Citation copied.'):loc('Kopiranje nije uspelo; citat je dostupan kao TXT.','Could not copy; download the citation as TXT.');
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 if(b.dataset.searchExport){
  const format=b.dataset.searchExport,items=listForExport();if(items.length)download(Core.serialize(items,format,{lang:lang()}),format,'theoria-bibliography');
 }
 if(b.dataset.workCite){
  const w=citations.get(b.dataset.citeId);if(!w)return;const format=b.dataset.workCite;
  if(format==='copy')copyCitation(w,b);else download(Core.serialize([w],format,{lang:lang()}),format,'theoria-'+w.id);
 }
});
root.addEventListener('hashchange',()=>{if(!location.hash.startsWith('#pretraga'))cancel(false)});
root.TheoriaSearch={configure,render,citationButtons,cancel,art,core:Core};
})(typeof globalThis!=='undefined'?globalThis:this);
