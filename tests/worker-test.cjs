'use strict';
const fs=require('fs'),assert=require('assert').strict,vm=require('vm');
const posted=[],requests=[];
let active=0,peak=0,aborted=0;
const ctx={console,AbortController,setTimeout,clearTimeout,URL,postMessage:x=>posted.push(x)};
ctx.self=ctx;
ctx.importScripts=(...names)=>{for(const f of names){const p=require('path').resolve(__dirname,'..',f);vm.runInContext(fs.readFileSync(p,'utf8'),context,{filename:f})}};
ctx.fetch=(path,options)=>{
 assert.equal(options.cache,'no-cache');requests.push(path);active++;peak=Math.max(peak,active);
 return new Promise((resolve,reject)=>{
  let finished=false;const settle=fn=>{if(finished)return;finished=true;active--;fn()};
  const timer=setTimeout(()=>settle(()=>resolve({ok:!path.includes('T009'),headers:new Map([['content-type','text/plain']]),text:async()=>path.includes('/en/')?'Love and virtue.':'Љубав и врлина.\n\nLjubav.'})),15);
  options.signal.addEventListener('abort',()=>{clearTimeout(timer);settle(()=>{aborted++;reject(Error('aborted'))})},{once:true});
 });
};
const context=vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').resolve(__dirname,'../search-worker.js'),'utf8'),context);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const tasks=Array.from({length:20},(_,i)=>({id:'T'+String(i+1).padStart(3,'0'),lang:'sr',path:'corpus/sr/T'+String(i+1).padStart(3,'0')+'.txt'}));
(async()=>{
 assert.equal(requests.length,0);
 ctx.self.onmessage({data:{type:'search',id:1,tasks,query:'ljubav'}});
 await wait(2);ctx.self.onmessage({data:{type:'cancel'}});
 const count=posted.length;await wait(30);assert.equal(posted.length,count);assert.ok(aborted>0);
 ctx.self.onmessage({data:{type:'search',id:2,tasks,query:'ljubav'}});
 for(let i=0;i<60&&!posted.some(m=>m.id===2&&m.type==='complete');i++)await wait(10);
 const done=posted.find(m=>m.id===2&&m.type==='complete');assert.ok(done);assert.equal(done.done,20);assert.equal(done.errors,1);assert.equal(peak,6);
 const results=posted.filter(m=>m.id===2&&m.type==='result');assert.equal(results.length,19);assert.ok(results.every(r=>r.count===2&&r.hits[0].paragraphId.startsWith('p-')&&r.hits[0].match==='Љубав'));
 console.log('Worker: no eager fetching, bounded concurrency 6, cancellation aborted requests, no late results, 19 successes and one source error, exact passage IDs, no-cache revalidation.');
})().catch(e=>{console.error(e);process.exitCode=1});
