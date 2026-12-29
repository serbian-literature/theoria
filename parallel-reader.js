/* Theoria parallel-reader enhancement. Existing reader, controls and source
 * rendering remain authoritative. Paragraph links are explicit, hash-gated
 * pairs from corpus/paragraph-alignments.json, never inferred by ordinal. */
(function(root){
'use strict';
let indexPromise;
const loadIndex=()=>indexPromise??=fetch('corpus/paragraph-alignments.json?v=20261229-pairs1').then(r=>{if(!r.ok)throw Error('Alignment index unavailable');return r.json()}).then(d=>d?.version===1?d.works:{}).catch(()=>({}));
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('');
const safeRead=(key,fallback)=>{try{return localStorage.getItem(key)||fallback}catch{return fallback}};
const safeWrite=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
const range=p=>Math.max(0,p.scrollHeight-p.clientHeight),clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const bounds=(pane,span)=>{const r=span.getBoundingClientRect(),b=pane.getBoundingClientRect();return {top:r.top-b.top-pane.clientTop+pane.scrollTop,height:r.height}};
const visible=e=>e&&!e.hidden&&e.getClientRects().length&&!e.closest('[hidden]');
const reference=12;
// Reference a visible line in a specific block, not a guessed document offset.
function position(pane,spans){
 const y=pane.scrollTop+reference;
 for(const e of spans){if(!visible(e))continue;const b=bounds(pane,e);if(b.height>0&&y>=b.top-2&&y<=b.top+b.height+2)return {id:e.dataset.passageId,ratio:clamp((y-b.top)/b.height,0,1)}}
 return null;
}
function targetPosition(pane,span,ratio){const b=bounds(pane,span);return clamp(b.top+b.height*ratio-reference,0,range(pane));}
function mount(left,right,w,t,dismiss){
 if(!left||!right)return null;const spread=left.closest('.spread.parallel');if(!spread||spread!==right.closest('.spread.parallel'))return null;
 const panes={sr:left,en:right},links={sr:new Map(),en:new Map()},byId={sr:new Map(),en:new Map()};
 const choiceKey='theoria-parallel-mode-'+w.id, widthKey='theoria-parallel-width-v1';
 let preference=safeRead(choiceKey,'auto'),active='sr',confirmed=0,mode='independent',disposed=false,frame=0,hold=false;
 if(!['auto','independent','proportional','paragraph'].includes(preference))preference='auto';
 const expected=new WeakMap(),panel=document.createElement('div');panel.className='parallel-reader-options';panel.setAttribute('role','group');panel.setAttribute('aria-label',t('Podešavanja uporednog čitanja','Parallel reading settings'));
 const modeLabel=document.createElement('label'),modeSelect=document.createElement('select');modeLabel.textContent=t('Skrolovanje','Scrolling');modeSelect.className='parallel-mode';modeSelect.setAttribute('aria-label',modeLabel.textContent);
 const options=[['paragraph',t('Zaključano po potvrđenim pasusima','Locked by verified paragraphs')],['independent',t('Odvojeno','Independent')],['proportional',t('Zaključano proporcionalno','Locked proportionally')]];
 for(const [value,label] of options){const o=document.createElement('option');o.value=value;o.textContent=label;modeSelect.append(o)}
 modeSelect.options[0].disabled=true;modeSelect.value='independent';modeLabel.append(modeSelect);
 const widthLabel=document.createElement('label'),width=document.createElement('input'),widthText=document.createElement('span');width.type='range';width.min='30';width.max='70';width.step='5';width.className='parallel-width';width.setAttribute('aria-label',t('Širina srpskog panela','Serbian pane width'));widthLabel.append(widthText,width);
 const reset=document.createElement('button');reset.type='button';reset.className='parallel-width-reset';reset.textContent=t('50 : 50','50 : 50');reset.setAttribute('aria-label',t('Jednake širine panela','Equal pane widths'));
 const status=document.createElement('p');status.className='parallel-status';status.setAttribute('aria-live','polite');
 panel.append(modeLabel,widthLabel,reset,status);spread.before(panel);
 const narrow=()=>window.matchMedia('(max-width: 540px)').matches;
 const setWidthBounds=()=>{width.min=narrow()?'40':'30';width.max=narrow()?'60':'70'};
 setWidthBounds();width.value=clamp(Number(safeRead(widthKey,'50'))||50,Number(width.min),Number(width.max));
 const refreshWidthText=()=>{widthText.textContent=t('Širina srpskog panela: ','Serbian pane width: ')+width.value+'%';width.setAttribute('aria-valuetext',width.value+'%')};
 const applyWidth=()=>{spread.style.setProperty('--parallel-left-share',width.value+'fr');spread.style.setProperty('--parallel-right-share',(100-Number(width.value))+'fr');spread.classList.add('parallel-adjustable');refreshWidthText()};applyWidth();
 const ready=()=>Object.values(panes).every(p=>p.getAttribute('aria-busy')==='false'&&!p.classList.contains('load-error'));
 function announce(){
  if(confirmed){status.textContent=t('Potvrđeni parovi pasusa: ','Verified paragraph pairs: ')+confirmed+'. '+(mode==='proportional'?t('Ovaj režim prati samo relativni položaj.','This mode follows relative position only.'):mode==='paragraph'?t('Nepovezani delovi ne pomeraju drugi panel.','Unlinked passages do not move the other pane.'):'');}
  else status.textContent=t('Veze pasusa za ovo izdanje nisu potvrđene. Proporcionalni režim prati samo položaj.','Paragraph correspondence is not verified for these witnesses. Proportional mode follows position only.');
 }
 function choose(next){if(next==='paragraph'&&!confirmed)next='independent';mode=next;modeSelect.value=mode;expected.delete(left);expected.delete(right);announce();reschedule();}
 function setScroll(p,n){n=clamp(n,0,range(p));if(Math.abs(p.scrollTop-n)<1)return;p.scrollTop=n;expected.set(p,p.scrollTop)}
 function map(from){
  if(disposed||hold||!ready()||mode==='independent')return;const to=from==='sr'?'en':'sr',a=panes[from],b=panes[to];if(!range(a))return;
  if(mode==='paragraph'){
   const p=position(a,byId[from].values());if(!p)return;
   const target=links[from].get(p.id);if(!visible(target))return;
   setScroll(b,targetPosition(b,target,p.ratio));
  }else setScroll(b,a.scrollTop/range(a)*range(b));
 }
 function reschedule(){if(disposed||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!spread.isConnected){disconnect();return}map(active)});}
 const scrollers={};for(const lng of ['sr','en']){const p=panes[lng];scrollers[lng]=()=>{const n=expected.get(p);if(n!==undefined){expected.delete(p);if(Math.abs(p.scrollTop-n)<=1.5)return;}active=lng;if(hold||mode==='independent')return;dismiss?.();map(lng)};p.addEventListener('scroll',scrollers[lng],{passive:true});p.addEventListener('load',reschedule,true);}
 // Independent positions survive resizing too; both are restored to the same
 // stable blocks if visible, otherwise to their own original reading fraction.
 let resizeFrame=0;function changeWidth(value,store=true){
  const saved=Object.fromEntries(Object.entries(panes).map(([lng,p])=>[lng,{p:position(p,p.querySelectorAll('.passage[data-passage-id]')),ratio:range(p)?p.scrollTop/range(p):0}]));
  hold=true;setWidthBounds();width.value=String(clamp(Number(value)||50,Number(width.min),Number(width.max)));applyWidth();if(store)safeWrite(widthKey,width.value);
  cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{for(const [lng,p] of Object.entries(panes)){const a=saved[lng],span=a.p?Array.from(p.querySelectorAll('.passage[data-passage-id]')).find(e=>e.dataset.passageId===a.p.id):null;setScroll(p,visible(span)?targetPosition(p,span,a.p.ratio):a.ratio*range(p));}hold=false;reschedule()});
 }
 width.addEventListener('input',()=>changeWidth(width.value));reset.addEventListener('click',()=>changeWidth(50));
 modeSelect.addEventListener('change',()=>{preference=modeSelect.value;safeWrite(choiceKey,preference);choose(preference)});
 const media=window.matchMedia('(max-width: 540px)');const onMedia=()=>changeWidth(safeRead(widthKey,'50'),false);media.addEventListener?.('change',onMedia);
 const resize=typeof ResizeObserver==='function'?new ResizeObserver(reschedule):null;resize?.observe(left);resize?.observe(right);
 const mutations=new MutationObserver(reschedule);for(const p of [left,right])mutations.observe(p,{attributes:true,attributeFilter:['aria-busy'],childList:true,subtree:true});
 const owner=new MutationObserver(()=>{if(!spread.isConnected)disconnect()});owner.observe(spread.closest('main')||document.body,{childList:true});
 function disconnect(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);resize?.disconnect();mutations.disconnect();owner.disconnect();media.removeEventListener?.('change',onMedia);for(const lng of ['sr','en']){panes[lng].removeEventListener('scroll',scrollers[lng]);panes[lng].removeEventListener('load',reschedule,true)}}
 document.fonts?.ready?.then(reschedule);announce();
 return {async setSources(loaded){
  try{
   const row=(await loadIndex())[w.id],sr=loaded.get('sr'),en=loaded.get('en');if(disposed||!spread.isConnected)return;
   if(row&&sr&&en&&Array.isArray(row.pairs)&&crypto.subtle){
    const [hs,he]=await Promise.all([sha(sr.raw),sha(en.raw)]);
    if(disposed||!spread.isConnected)return;
    if(hs===row.sr.sha256&&he===row.en.sha256&&row.sr.path===(w.sr_reading_path||w.sr_path)&&row.en.path===w.en_path){
     const ids={sr:new Map(sr.rendered.map(x=>[x.p.id,x.span])),en:new Map(en.rendered.map(x=>[x.p.id,x.span]))};
     for(const [s,e] of row.pairs){const a=ids.sr.get(s),b=ids.en.get(e);if(!visible(a)||!visible(b)||links.sr.has(s)||links.en.has(e))continue;links.sr.set(s,b);links.en.set(e,a);byId.sr.set(s,a);byId.en.set(e,b);confirmed++;}
    }
   }
  }catch{/* No data, no guessed pairs. */}
  if(disposed||!spread.isConnected)return;modeSelect.options[0].disabled=!confirmed;choose(preference==='auto'?(confirmed?'paragraph':'independent'):preference);
 }};
}
root.TheoriaParallel={mount};
})(globalThis);
