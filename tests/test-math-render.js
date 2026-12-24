'use strict';
// Offline regression: node tests/test-math-render.js
// No browser package or network required.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const base=path.resolve(__dirname,'..');
const {paragraphPassages}=require(path.join(base,'passages.js'));
const data=require(path.join(base,'math-data.js'));
const renderer=require(path.join(base,'math-render.js'));
class FakeNode {
 constructor(doc,tag,type=1){this.ownerDocument=doc;this.tagName=tag;this.nodeType=type;this.childNodes=[];this.attributes={};this.className='';this.hidden=false;this._text='';this.parentNode=null;this.events={};this.style={};this.dataset={};this.classList={add:c=>{this.className=[...new Set([...this.className.split(' '),c])].filter(Boolean).join(' ')},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ')},contains:c=>this.className.split(' ').includes(c)};}
 get parentElement(){return this.parentNode?.nodeType===1?this.parentNode:null;}
 get textContent(){return this.nodeType===3?this._text:this.childNodes.map(n=>n.textContent).join('');}
 set textContent(v){this.childNodes=[];if(this.nodeType===3)this._text=String(v);else if(v!=='')this.append(this.ownerDocument.createTextNode(v));}
 append(...nodes){for(const n of nodes){if(n.nodeType===11)this.append(...n.childNodes);else{n.parentNode=this;this.childNodes.push(n);}}}
 replaceChildren(...nodes){this.childNodes=[];this.append(...nodes);}
 addEventListener(k,fn){this.events[k]=fn;}
 getBoundingClientRect(){return {top:10,bottom:30,left:0,width:100,height:20}}
 querySelector(){return null;}
 replaceWith(fragment){const parent=this.parentNode,index=parent.childNodes.indexOf(this);const items=fragment.nodeType===11?fragment.childNodes:[fragment];parent.childNodes.splice(index,1,...items);for(const n of items)n.parentNode=parent;this.parentNode=null;}
 setAttribute(k,v){this.attributes[k]=v;if(k==='class')this.className=v;}
 closest(q){if(q.startsWith('.')&&this.className.split(' ').includes(q.slice(1)))return this;return this.parentElement?.closest(q)||null;}
}
function makeDoc(native){
 const doc={defaultView:native?{MathMLElement:function(){}}:{}};
 doc.createElement=t=>new FakeNode(doc,t);
 doc.createElementNS=(ns,t)=>{const n=new FakeNode(doc,t);n.namespaceURI=ns;return n;};
 doc.createTextNode=s=>{const n=new FakeNode(doc,'#text',3);n.textContent=s;return n;};
 doc.createDocumentFragment=()=>new FakeNode(doc,'#fragment',11);
 doc.createTreeWalker=(span)=>{const text=nodes(span,n=>n.nodeType===3);let i=0;return {nextNode:()=>text[i++]||null};};
 doc.createRange=()=>({setStart(n,i){this.first=[n,i]},setEnd(n,i){this.last=[n,i]},toString(){assert.equal(this.first[0],this.last[0]);return this.first[0].textContent.slice(this.first[1],this.last[1])}});

 return doc;
}
const doc=makeDoc(true),plain=makeDoc(false);
function nodes(n,predicate){return [n,...n.childNodes.flatMap(c=>nodes(c,predicate))].filter(predicate);}
function verifyMathDOM(span,entries){
 const raw=nodes(span,n=>n.className==='math-linear-source');
 const math=nodes(span,n=>n.tagName==='math');
 assert.equal(raw.length,entries.length);
 assert.equal(math.length,entries.length);
 for(let i=0;i<entries.length;i++){
  const e=entries[i];assert.equal(raw[i].textContent,e.anchor);
  assert(raw[i].hidden);assert.equal(raw[i].attributes['aria-hidden'],'true');
  assert(renderer.isLinearMathNode(raw[i].childNodes[0]));
  assert.equal(math[i].namespaceURI,'http://www.w3.org/1998/Math/MathML');
  assert.equal(math[i].attributes.display,e.display?'block':'inline');
  assert(!math[i].attributes['aria-label'],'native semantic math must remain accessible');
  assert(nodes(math[i],n=>n.nodeType===1).every(n=>n.namespaceURI==='http://www.w3.org/1998/Math/MathML'));
  assert(nodes(math[i],n=>n.nodeType===3).every(renderer.isVisualNode));
 }
 // Canonical and visual DOM streams have identical source content when the
 // duplicate semantic math tokens are excluded. This is the app's range model.
 const read=n=>n.nodeType===3?(renderer.isVisualNode(n)?'':n.textContent):n.childNodes.map(read).join('');
 return read(span);
}
const expected={sr:'d878aeed0f67185d982ef2e0fc3fc778ff22b62b4d4ff47d4eda0fc1c55741b4',en:'dec85d927adeb498872fca1635ffb56477c2a8a1cd041a57addde081a6d88aed'};
const record=data.T294;
const totals={};let fractionCount=0,exponentCount=0,subscriptCount=0;
for(const lang of ['sr','en']){
 const raw=fs.readFileSync(path.join(base,'corpus',lang,'T294.txt'),'utf8');
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),expected[lang]);
 const blocks=paragraphPassages(raw),plans=record.languages[lang];
 assert.equal(blocks.length,59);
 let display=0,inline=0;
 for(const b of blocks){
  const plan=plans[b.id],span=doc.createElement('span');span.textContent=b.text;
  const count=renderer.renderParagraph(span,'T294',lang,b.id,b.text);
  const entries=plan?.spans||[];
  assert.equal(count,entries.length,lang+' '+b.id);
  assert.equal(verifyMathDOM(span,entries),b.text);
  const fallback=plain.createElement('span');fallback.textContent=b.text;
  assert.equal(renderer.renderParagraph(fallback,'T294',lang,b.id,b.text),0);
  assert.equal(fallback.textContent,b.text);
  for(const e of entries){
   assert.equal(b.text.slice(e.start,e.end),e.anchor);
   assert(renderer.validTree(e.tree));
   e.display?display++:inline++;
  }
  fractionCount+=nodes(span,n=>n.tagName==='mfrac').length;
  exponentCount+=nodes(span,n=>n.tagName==='msup').length;
  subscriptCount+=nodes(span,n=>n.tagName==='msub').length;
  const changed=doc.createElement('span');changed.textContent=b.text+'!';
  assert.equal(renderer.renderParagraph(changed,'T294',lang,'p-other-id-1',changed.textContent),0);
 }
 assert.equal(display,23);assert.equal(inline,58);
 totals[lang]={display,inline};
}
assert(fractionCount>60);assert(exponentCount>40);assert.equal(subscriptCount,12);
assert(!renderer.validTree(['script','alert(1)']));
assert(!renderer.validTree(['mfrac',['mi','a']]));
assert(!renderer.validTree(['mspace','url(unsafe)']));
const first=paragraphPassages(fs.readFileSync(path.join(base,'corpus/sr/T294.txt'),'utf8'))[0];
const unmatched=doc.createElement('span');unmatched.textContent=first.text;
assert.equal(renderer.renderParagraph(unmatched,'T295','sr',first.id,first.text),0);
const changed=doc.createElement('span');changed.textContent=first.text.replace('φ(z)','ω(z)');
assert.equal(renderer.renderParagraph(changed,'T294','sr',first.id,changed.textContent),0);
assert(changed.textContent.includes('ω(z)'));
// Annotation spanning a formula must survive (not merely have its text copied).
const protectedSpan=doc.createElement('span');
const entry=record.languages.sr[first.id].spans[0];
protectedSpan.append(doc.createTextNode(first.text.slice(0,entry.start)));
const tooltip=doc.createElement('span');tooltip.className='word';tooltip.textContent=entry.anchor;
protectedSpan.append(tooltip,doc.createTextNode(first.text.slice(entry.end)));
assert.equal(renderer.renderParagraph(protectedSpan,'T294','sr',first.id,first.text),record.languages.sr[first.id].spans.length-1);
assert(protectedSpan.childNodes.includes(tooltip));
assert.equal(tooltip.textContent,entry.anchor);
// Source apparatus hidden by the existing reader remains hidden and plaintext.
const hidden=doc.createElement('span');hidden.hidden=true;hidden.textContent=first.text;
assert.equal(renderer.renderParagraph(hidden,'T294','sr',first.id,first.text),0);
const app=fs.readFileSync(path.join(base,'app.js'),'utf8');
assert.equal((app.match(/TheoriaMath\?\.renderParagraph/g)||[]).length,2);
assert(app.includes('TheoriaMath?.isVisualNode(node)'));
assert(app.includes('TheoriaMath?.isLinearMathNode(node)'));
const cat=JSON.parse(fs.readFileSync(path.join(base,'corpus/catalogue.json'),'utf8'));
const work=(Array.isArray(cat)?cat:cat.works).find(w=>w.id==='T294');
assert(!work.notes_en.some(n=>n.term==='∫ₖ'));
assert(work.notes_en.some(n=>n.term==='Weierstrass'));
// Integrate the actual app + its source-note parser in a native-MathML DOM.
const vm=require('node:vm');
const P=require(path.join(base,'passages.js')),F=require(path.join(base,'footnotes.js'));
doc.querySelector=()=>null;doc.addEventListener=()=>{};doc.body=doc.createElement('body');
let copied='';
const ctx=vm.createContext({document:doc,window:{addEventListener(){},scrollY:0,scrollTo(){}},localStorage:{getItem(){return null}},URL,URLSearchParams,TextEncoder,crypto:crypto.webcrypto,navigator:{clipboard:{writeText:async value=>{copied=value}}},TheoriaPassages:P,TheoriaFootnotes:F,TheoriaMath:renderer,NodeFilter:{SHOW_TEXT:4},console,setTimeout:()=>0,clearTimeout:()=>{}});
vm.runInContext(app.replace(/\bstart\(\);\s*$/,''),ctx);
ctx.catalog=Array.isArray(cat)?cat:cat.works;
vm.runInContext("works=catalog; readerScript='original'; srScript='Cyrl'; en=false",ctx);
async function testReader(){
 for(const lang of ['sr','en']){
  const raw=fs.readFileSync(path.join(base,'corpus',lang,'T294.txt'),'utf8');
  const target=doc.createElement('div');
  const result=ctx.renderReaderPassages(target,work,lang,raw);
  assert.equal(result.rendered.length,59);
  assert.deepEqual(Array.from(result.rendered,x=>x.p.id),P.paragraphPassages(raw).map(x=>x.id));
  const display=nodes(target,n=>n.tagName==='math'&&n.attributes.display==='block');
  const inline=nodes(target,n=>n.tagName==='math'&&n.attributes.display==='inline');
  assert.equal(display.length,23);
  // The two inline function symbols in the third-to-last original footnote
  // stay in its preserved source-note body (not the visible main text).
  assert.equal(inline.length,56);
  assert.equal(result.sourceNotes.plan.notes.length,3);
  assert.equal(result.sourceNotes.plan.refs.length,3);
  assert(Array.from(result.sourceNotes.triggers.values()).every(t=>t.length===1));
  const eq=result.rendered[2],controls=eq.span.childNodes.at(-1),button=controls.childNodes.at(-1);
  await ctx.copyPassageCitation(button);
  assert.equal(copied,eq.p.text.trim());
  const para=result.rendered[0],token=lang==='sr'?'jednograne':'bounded by',start=para.displayText.indexOf(token);
  const r=ctx.localTextRange(para.span,start,start+token.length);
  assert.equal(r.toString(),token);
  const offset=para.displayText.indexOf('φ(z)');
  assert.equal(ctx.localTextRange(para.span,offset,offset+4),null);
  assert.equal(ctx.localTextRange(eq.span,0,eq.p.text.length),null);
 }
 console.log('MathML regression OK',totals,{fractionCount,exponentCount,subscriptCount,realReader:'23 display + 56 inline per language; 3 source footnotes, unchanged copy, IDs and prose ranges'});
}
testReader().catch(e=>{console.error(e);process.exitCode=1;});
