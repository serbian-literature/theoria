/* Theoria: optional scan view, restricted to verified witness/page mappings.
 * Images served directly by their public-domain Internet Archive source, never copied.
 * Index contains exact transcription and source-image digests from editorial review.
 */
(()=>{
'use strict';
const script=document.currentScript, indexURL=new URL('facsimile-index.json?v=1',script.src);
let index=null, request=null, scheduled=false, state=null;
const verified=new Map(),lang=()=>document.documentElement.lang||'sr-Cyrl';
const L=(lat,cy,en)=>lang()==='en'?en:lang().includes('Latn')?lat:cy;
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt)x.textContent=txt;return x};
const button=(txt,cls,fn)=>{const b=el('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b};
const pageURL=(s,p)=>'https://archive.org/details/'+s.item+'/page/'+p+'/mode/1up';
const imageURL=(s,p)=>'https://archive.org/download/'+s.item+'/page/'+p+'.jpg';
const hrefFor=(id,p)=>'#delo/'+id+'/sr/'+p;
const textSource=(id)=>new URL('corpus/sr/'+id+'.txt',script.src);
const loadIndex=()=>request||(request=fetch(indexURL).then(r=>r.ok?r.json():{}).then(data=>{index=data;schedule()}).catch(()=>{index={}}));
function getContext(){
 const m=location.hash.match(/^#delo\/(T\d+)(?:\/(sr|en|split))?(?:\/([^/?]+))?/);
 const spread=document.querySelector('.reader .spread');
 const pane=spread?.querySelector('.reading-text[data-pane="sr"]');
 if(!m||!spread||!pane||!spread.classList.contains('single')||m[2]==='en'||m[2]==='split'||location.hash.includes('rev=')||location.hash.includes('edition='))return null;
 const toolbar=document.querySelector('.reader-facsimile');
 if(!toolbar||pane.getAttribute('aria-busy')!=='false')return null;
 return {id:m[1],anchor:m[3],spread,pane,toolbar};
}
async function check(id,s){
 if(!crypto.subtle)return false;
 if(!verified.has(id)){
  verified.set(id,fetch(textSource(id),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(buf=>crypto.subtle.digest('SHA-256',buf)).then(buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')===s.sha).catch(()=>false));
 }
 return verified.get(id);
}
function sameWitness(ctx,s){
 const ids=[...ctx.pane.querySelectorAll('.passage[data-passage-id]')].map(e=>e.dataset.passageId);
 return ids.length===s.ids.length&&ids.every((x,i)=>x===s.ids[i]);
}
function close(ctx,restore=true){
 if(state)state.open=false;
 ctx.spread.classList.remove('facsimile-open');ctx.spread.querySelector('.facsimile-panel')?.remove();
 const b=ctx.toolbar.querySelector('.facsimile-toggle');if(b){b.setAttribute('aria-expanded','false');if(restore)b.focus()}
}
function show(ctx,s){
 if(ctx.spread.querySelector('.facsimile-panel'))return;
 const f=state;
 ctx.spread.classList.add('facsimile-open');
 const panel=el('aside','facsimile-panel');panel.id='facsimile-panel';panel.setAttribute('aria-label',L('Faksimil','Факсимил','Facsimile'));
 const title=el('div','facsimile-panel-title');title.append(el('strong','',L('Faksimil','Факсимил','Facsimile')),button(L('Zatvori','Затвори','Close'),'facsimile-close',()=>close(ctx)));
 const edition=el('p','facsimile-edition',s.edition+' · Robarts Library / Internet Archive');
 const controls=el('div','facsimile-controls');
 const prev=button('‹','facsimile-prev',()=>{f.page=Math.max(0,f.page-1);draw()});
 prev.setAttribute('aria-label',L('Prethodna strana','Претходна страна','Previous page'));
 const next=button('›','facsimile-next',()=>{f.page=Math.min(s.pages.length-1,f.page+1);draw()});
 next.setAttribute('aria-label',L('Sledeća strana','Следећа страна','Next page'));
 const sel=el('select','facsimile-page-select');sel.setAttribute('aria-label',L('Strana izdanja','Страна издања','Printed page'));
 s.pages.forEach((n,i)=>{const o=el('option','',L('Str. ','Стр. ','p. ')+n);o.value=String(i);sel.append(o)});
 sel.addEventListener('change',()=>{f.page=Number(sel.value);draw()});
 const down=button('−','facsimile-zoom-out',()=>zoom(f.zoom-.25));down.setAttribute('aria-label',L('Umanji','Умањи','Zoom out'));
 const reset=button('100%','facsimile-zoom-reset',()=>zoom(1));reset.setAttribute('aria-label',L('Vrati veličinu','Врати величину','Reset zoom'));
 const up=button('+','facsimile-zoom-in',()=>zoom(f.zoom+.25));up.setAttribute('aria-label',L('Uvećaj','Увећај','Zoom in'));
 controls.append(prev,sel,next,down,reset,up);
 const src=el('a','facsimile-source',L('Strana u digitalnom izvoru ↗','Страна у дигиталном извору ↗','Page in digital source ↗'));src.target='_blank';src.rel='noopener noreferrer';
 const iiif=el('a','facsimile-iiif','IIIF ↗');iiif.target='_blank';iiif.rel='noopener noreferrer';iiif.title=L('IIIF slika strane','IIIF слика стране','IIIF page image');
 const links=el('div','facsimile-links');
 const scroller=el('div','facsimile-image-scroll');scroller.tabIndex=0;scroller.setAttribute('aria-label',L('Slika strane','Слика стране','Page image'));
 const pic=el('img','facsimile-image');pic.decoding='async';pic.referrerPolicy='no-referrer';
 const status=el('p','facsimile-status');status.role='status';status.hidden=true;
 pic.addEventListener('load',()=>{status.hidden=true;pic.hidden=false});
 pic.addEventListener('error',()=>{status.textContent=L('Slika nije dostupna. Otvorite digitalni izvor.','Слика није доступна. Отворите дигитални извор.','Image unavailable. Open the digital source.');status.hidden=false;pic.hidden=true});
 scroller.append(pic,status);
 panel.append(title,edition,controls,src,iiif,links,scroller);
 ctx.spread.append(panel);
 ctx.toolbar.querySelector('.facsimile-toggle')?.setAttribute('aria-expanded','true');
 function zoom(n){f.zoom=Math.max(.75,Math.min(3,n));pic.style.setProperty('--scan-zoom',f.zoom);reset.textContent=Math.round(100*f.zoom)+'%';up.disabled=f.zoom>=3;down.disabled=f.zoom<=.75}
 function draw(){
  const p=s.pages[f.page];sel.value=String(f.page);prev.disabled=f.page===0;next.disabled=f.page===s.pages.length-1;src.href=pageURL(s,p);const leaf=s.iiif_leaf?.[p];iiif.hidden=!Number.isInteger(leaf);if(!iiif.hidden)iiif.href='https://iiif.archive.org/iiif/'+s.item+'$'+leaf+'/full/1000,/0/default.jpg';
  pic.alt=L('Štampana strana ','Штампана страна ','Printed page ')+p;
  status.hidden=true;pic.hidden=false;pic.src=imageURL(s,p);
  scroller.scrollTop=0;scroller.scrollLeft=0;links.replaceChildren();
  const visible=[...ctx.pane.querySelectorAll('.passage[data-passage-id]:not([hidden])')];
  for(const para of visible){
   const id=para.dataset.passageId,range=s.loc[id];if(!range||range[0]>f.page||range[1]<f.page)continue;
   // Labels are the reader's first words, not invented summaries. The page mapping is inclusive.
   const clone=para.cloneNode(true);clone.querySelectorAll('.passage-tools,.facsimile-anchor,.footnote-popup,[aria-hidden="true"]').forEach(n=>n.remove());
   const excerpt=clone.textContent.trim().replace(/\s+/g,' ').split(' ').slice(0,6).join(' ');
   if(!excerpt)continue;
   const a=el('a','facsimile-passage',excerpt+'…');a.href=hrefFor(ctx.id,id);
   a.title=L('Odlomak na ovoj strani','Одломак на овој страни','Passage on this page');links.append(a);
  }
  if(links.childElementCount){const label=el('span','facsimile-passage-label',L('Odlomci:','Одломци:','Passages:'));links.prepend(label)}
  zoom(f.zoom);
 }
 draw();
}
function addPageLinks(ctx,s){
 for(const para of ctx.pane.querySelectorAll('.passage[data-passage-id]:not([hidden])')){
  const id=para.dataset.passageId, r=s.loc[id];if(!r||para.querySelector('.facsimile-anchor'))continue;
  const tool=para;
  const p=s.pages[r[0]],end=s.pages[r[1]];
  const btn=button(L('str. ','стр. ','p. ')+p+(p!==end?'–'+end:''),'facsimile-anchor',e=>{
   e.stopPropagation();
   state={id:ctx.id,page:r[0],zoom:state?.id===ctx.id?state.zoom:1,open:true};
   const old=ctx.spread.querySelector('.facsimile-panel');old?.remove();show(ctx,s);
  });
  btn.title=L('Prikaži stranu izvornika','Прикажи страну изворника','Show source page');tool.append(btn);
 }
}
async function refresh(){
 scheduled=false;
 if(!/^#delo\/(T280|T570|T580)(?:\/|$)/.test(location.hash)) {state=null;return;}
 if(!index){loadIndex();return}
 const ctx=getContext();if(!ctx)return;
 const s=index[ctx.id];if(!s||!sameWitness(ctx,s)||!await check(ctx.id,s)||!ctx.spread.isConnected||!sameWitness(ctx,s))return;
 if(!ctx.toolbar.querySelector('.facsimile-toggle')){
  const b=button(L('Uporedni faksimil','Упоредни факсимил','Compare facsimile'),'facsimile-toggle',()=>{
   if(!state||state.id!==ctx.id)state={id:ctx.id,page:s.loc[ctx.anchor]?.[0]||0,zoom:1,open:false};
   if(state.open){close(ctx);return}
   state.open=true;show(ctx,s);
  });
  b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','facsimile-panel');ctx.toolbar.append(b);
 }
 addPageLinks(ctx,s);
 if(state?.id===ctx.id&&state.open)show(ctx,s);
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(refresh)}}
function init(){const main=document.querySelector('main');if(!main)return;new MutationObserver(schedule).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-busy']});window.addEventListener('hashchange',schedule);schedule()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
