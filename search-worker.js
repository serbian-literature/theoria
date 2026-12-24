/* Lazy, cancellable full-corpus search. Never downloads texts before a submitted query. */
'use strict';
importScripts('search-core.js');
try{importScripts('passages.js')}catch(e){/* fallback quote link remains available */ }
const Core=TheoriaSearchCore, CONCURRENCY=6;
let active=null;
function stop(){if(active){active.cancelled=true;active.controller.abort();active=null}}
self.onmessage=event=>{
 const msg=event.data||{};
 if(msg.type==='cancel'){stop();return}
 if(msg.type!=='search')return;
 stop();
 const job={id:msg.id,cancelled:false,controller:new AbortController(),done:0,errors:0,index:0};
 active=job;
 const tasks=Array.isArray(msg.tasks)?msg.tasks.filter(t=>t&&/^T\d+$/.test(t.id)&&['sr','en'].includes(t.lang)&&new RegExp('^corpus/(?:sr|sr_reading|en)/'+t.id+'\\.txt$').test(t.path)):[];
 const total=tasks.length;
 const send=(type,payload={})=>{if(!job.cancelled&&active===job)self.postMessage({id:job.id,type,...payload})};
 send('progress',{done:0,total,errors:0});
 async function run(){
  while(!job.cancelled&&active===job){
   const task=tasks[job.index++];if(!task)return;
   try{
    const res=await fetch(task.path,{signal:job.controller.signal,cache:'no-cache'});
    if(!res.ok||res.headers.get('content-type')?.includes('text/html'))throw Error('HTTP '+res.status);
    const text=await res.text();if(!text.trim())throw Error('empty text');
    if(job.cancelled||active!==job)return;
    const result=Core.findHits(text,msg.query,{maxHits:3,paragraphPassages:self.TheoriaPassages?.paragraphPassages||self.paragraphPassages});
    if(result.count)send('result',{task:{id:task.id,lang:task.lang},...result});
   }catch(e){if(job.cancelled||active!==job)return;job.errors++}
   job.done++;send('progress',{done:job.done,total,errors:job.errors});
   // Yield between documents so cancellation can interrupt large repeat queries.
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }
 Promise.all(Array.from({length:Math.min(CONCURRENCY,total)},run)).then(()=>{send('complete',{done:job.done,total,errors:job.errors});if(active===job)active=null});
};
