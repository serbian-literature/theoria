'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{webcrypto}=require('crypto');
const P=require('../passages.js'),F=require('../footnotes.js');
const app=fs.readFileSync('app.js','utf8'),cat=JSON.parse(fs.readFileSync('corpus/catalogue.json','utf8')),versions=JSON.parse(fs.readFileSync('corpus/text-versions.json','utf8'));
const source=(w,lang)=>fs.readFileSync(lang==='en'?w.en_path:w.sr_reading_path||w.sr_path,'utf8');
const count=(s,p)=>[...s.matchAll(p)].length;
const example='Narrative word [1].\n\nNext passage.\n\nAuthor’s notes\n\n[1] A substantive note.\n';
const ex=F.parse(example);assert(ex);assert.equal(ex.notes[0].body,'A substantive note.');assert.equal(example.slice(ex.refs[0].anchorStart,ex.refs[0].anchorEnd),'word');
assert(!F.parse('Text without notes.\n\n1. This is an enumerated argument.\n\n2. This is another argument.'));
assert(!F.parse('Text [1].\n\nNotes\n\n[1] footnote\n\n[2] no corresponding reference.'));
assert(!F.parse('In an ordinary passage [1].\n\n[1] stand-alone quoted fragment.\n\nLong and distinct narrative follows. '+('Words. '.repeat(400))));
const middle='Word (1).\n\nMore.\n\nNotes\n\n1. Actual note.';
assert(F.parse(middle));
const repeated='Term [1]; same note again [1].\n\nNotes\n\n[1] A real note.';
assert.equal(F.parse(repeated).refs.length,2);
const mixed='Word [1].\n\nNotes\n\n[1] Real note.\n\n[Editorial source information: publisher data.]';
const mp=F.parse(mixed);assert(mp);assert(mixed.slice(mp.hidden.at(-1).end).includes('Editorial source'));
class Element{
 constructor(tag=''){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.style={};this.dataset={};this._text='';this._classes=new Set();this.hidden=false;this.offsetWidth=240;this.offsetHeight=180;this.classList={add:s=>this._classes.add(s),remove:s=>this._classes.delete(s),contains:s=>this._classes.has(s)};}
 append(...nodes){for(const x of nodes)if(x&&typeof x==='object')x.parentNode=this;this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes)}
 set textContent(s){this._text=String(s);this.children=[]}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('')}
 get visibleText(){return this.hidden?'':this._text+this.children.map(x=>typeof x==='string'?x:x.visibleText).join('')}
 setAttribute(k,v){this.attributes[k]=v} getAttribute(k){return this.attributes[k]}
 addEventListener(k,fn){this.events[k]=fn}
 getBoundingClientRect(){return {top:50,left:50,bottom:70}} closest(sel){return sel==='.text-pane'?this.pane||null:null}
 querySelector(sel){return sel==='.pane-title-notes'?this.label:null}
 matches(){return false}contains(x){return this===x||this.children.some(c=>typeof c!=='string'&&c.contains(x))}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this)}
 focus(){}
}
const main=new Element('main'),status=new Element('status'),body=new Element('body'),doc={querySelector:s=>s==='main'?main:s==='#citation-status'?status:s==='#tip'?body.children.find(x=>x.id==='tip')||null:null,createElement:t=>new Element(t),createTextNode:s=>String(s),addEventListener(){},body,activeElement:null};
const ctx=vm.createContext({document:doc,window:{addEventListener(){},scrollY:0,scrollTo(){},innerWidth:1200,innerHeight:800},localStorage:{getItem(){return null}},URL,URLSearchParams,TextEncoder,crypto:webcrypto,navigator:{},TheoriaPassages:P,TheoriaFootnotes:F,console,setTimeout,clearTimeout});
vm.runInContext(app.replace(/\bstart\(\);\s*$/,''),ctx);
ctx.catalog=cat;ctx.versionFixture=versions;
vm.runInContext("works=catalog; textVersions=versionFixture; readerScript='original'; srScript='Cyrl'; en=false",ctx);
const call=(n,...a)=>ctx[n](...a);
function pane(){const target=new Element('div'),wrap=new Element('article');wrap.label=new Element('div');target.pane=wrap;return target;}
function nodes(x){return [x,...x.children.filter(c=>typeof c!=='string').flatMap(nodes)];}
let mapped=0,noteCount=0,refCount=0,unmapped=[],refMiss=[],misclass=[],titles=0,ctxNotes=0,hiddenParas=0,renderedParas=0,renderedActive=0;
const audit=[];
function exercise(w,lang,raw,edition,script){
 vm.runInContext("readerScript="+JSON.stringify(script),ctx);
 const target=pane(),display=lang==='sr'?call('sourceDisplayText',w,raw):raw,rawPlan=F.parse(raw,w.id,lang),plan=F.displayPlan(raw,display,rawPlan);
 const r=call('renderReaderPassages',target,w,lang,raw,edition);
 assert.equal(target.textContent,display,w.id+'/'+lang+'/'+script+' exact display changed');
 assert.deepEqual(Array.from(r.rendered,x=>x.p.id),P.paragraphPassages(raw).map(x=>x.id),w.id+'/'+lang+'/'+script+' paragraph IDs changed');
 renderedParas+=r.rendered.length;
 if(!rawPlan)return;
 if(!plan||!r.sourceNotes){unmapped.push(w.id+'/'+lang+'/'+script);return;}
 const triggers=nodes(target).filter(x=>x.className?.includes('source-footnote')&&!x.className.includes('hidden'));
 const titleTriggers=nodes(target.pane.label).filter(x=>x.className?.includes('title-footnote'));
 const total=Array.from(r.sourceNotes.triggers.values()).reduce((x,y)=>x+y.length,0);
 if(total!==plan.refs.length)refMiss.push({id:w.id,lang,script,total,expected:plan.refs.length});
 assert.equal(total,plan.refs.length,w.id+'/'+lang+'/'+script+' visible note trigger mismatch');
 for(const h of plan.hidden){const whole=r.rendered.filter(x=>x.start>=h.start&&x.end<=h.end);for(const x of whole)assert(x.span.hidden,w.id+'/'+lang+' unhidden definitions');}
 // All raw note markers are in hidden spans or a hidden title-marker paragraph;
 // all note bodies have an anchor and are present in the full text model.
 for(const n of plan.notes)assert(r.sourceNotes.triggers.get(n.key)?.length,w.id+' inaccessible note '+n.key);
 if(script==='original'){
  renderedActive++;mapped++;noteCount+=plan.notes.length;refCount+=plan.refs.length;titles+=titleTriggers.length;hiddenParas+=r.rendered.filter(x=>x.span.hidden).length;
  audit.push({id:w.id,lang,notes:plan.notes.length,refs:plan.refs.length,mode:plan.mode,hiddenParagraphs:r.rendered.filter(x=>x.span.hidden).length});
 }
 return {r,target,plan,rawPlan};
}
for(const w of cat)for(const lang of ['sr','en']){
 const p=lang==='sr'?w.sr_reading_path||w.sr_path:w.en_path;if(!p||!fs.existsSync(p))continue;
 const raw=source(w,lang),plan=F.parse(raw,w.id,lang);
 if(!plan)continue;
 const v=versions.find(r=>r.work_id===w.id&&r.lang===lang);
 exercise(w,lang,raw,v,'original');
 if(lang==='sr')exercise(w,lang,raw,v,'Latn');
}
for(const lang of ['sr','en']){
 let w=cat.find(x=>x.id==='T157');const raw=source(w,lang);
 const out=exercise(w,lang,raw,null,'original');assert(out);assert.equal(out.plan.notes.length,18);assert.equal(out.plan.refs.length,18);
 const trigger=out.r.sourceNotes.triggers.get(out.plan.notes[0].key)[0];
 trigger.events.mouseenter();let tip=doc.querySelector('#tip');assert(tip);assert(tip.textContent.includes(out.plan.notes[0].body));assert.equal(tip.attributes.role,'dialog');
 trigger.events.keydown({key:'Escape',preventDefault(){}});assert(!doc.querySelector('#tip'));
 trigger.events.click();assert(doc.querySelector('#tip'));trigger.events.keydown({key:'Escape',preventDefault(){}});
 const note=out.rawPlan.notes[0],para=out.r.rendered.find(x=>x.p.start<=note.bodyStart&&x.p.end>note.bodyStart);
 const req={paragraphId:para.p.id,quoteId:'q',quote:note.body.slice(0,60),lang};
 assert(call('revealSourceNote',out.r,req,[{start:note.bodyStart,end:note.bodyStart+30}],para));
 assert(doc.querySelector('#tip').textContent.includes(out.plan.notes[0].body));trigger.events.keydown({key:'Escape',preventDefault(){}});
}
for(const [id,n] of [['T269',4],['T280',1],['T282',1],['T158',14],['T238',22],['T242',1],['T200',3],['T062',9],['T034',8]]){
 const w=cat.find(x=>x.id===id);assert.equal(F.parse(source(w,'sr'),id,'sr').notes.length,n,id);
}
assert(!F.parse(source(cat.find(w=>w.id==='T281'),'sr'),'T281','sr'));
assert(!F.parse(source(cat.find(w=>w.id==='T281'),'en'),'T281','en'));
if(process.env.THEORIA_FOOTNOTE_AUDIT)fs.writeFileSync(process.env.THEORIA_FOOTNOTE_AUDIT,JSON.stringify({mapped,noteCount,refCount,titles,hiddenParas,renderedParas,unmapped,refMiss,audit},null,2)+'\n');
console.log({mapped,noteCount,refCount,titles,hiddenParas,renderedParas,unmapped,refMiss});
assert.equal(refMiss.length,0);
