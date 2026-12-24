const assert=require('assert/strict'),fs=require('fs'),vm=require('vm');
const app=fs.readFileSync('app.js','utf8');
class Elem {
 constructor(){this.style={};this.children=[];this.events={};this.attributes={};this._text='';this.offsetWidth=300;this.offsetHeight=120;}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(){this.children=[];this._text=''}
 set textContent(s){this._text=s;this.children=[]}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('')}
 setAttribute(k,v){this.attributes[k]=v}
 addEventListener(k,f){this.events[k]=f}
 getBoundingClientRect(){return {left:50,top:50,bottom:70}}
 remove(){body.children=body.children.filter(x=>x!==this)}
}
const body=new Elem();
const context=vm.createContext({document:{body,createTextNode:s=>s,createElement:()=>new Elem(),querySelector:s=>s==='#tip'?body.children.find(e=>e.id==='tip'):null},window:{innerWidth:1200,innerHeight:800}});
vm.runInContext(app.slice(app.indexOf('function renderAnnotatedText'),app.indexOf('function reader(w,')),context);
let total=0,rendered=0,missing=[];
const cat=JSON.parse(fs.readFileSync('corpus/catalogue.json','utf8'));
for(const w of cat.filter(w=>w.en_path)){
 const txt=fs.readFileSync(w.en_path,'utf8'),target=new Elem();
 context.renderAnnotatedText(target,txt,w.notes_en);
 assert.equal(target.textContent,txt,w.id+' text altered');
 const nodes=target.children.filter(x=>x instanceof Elem);
 const terms=new Set(nodes.map(x=>x.textContent)); rendered+=nodes.length;
 for(const n of w.notes_en||[]){total++;if(!terms.has(n.term)&&!(n.aliases||[]).some(a=>terms.has(a)))missing.push(w.id+' '+n.term)}
 for(const [i,node] of target.children.entries()){
  if(!(node instanceof Elem))continue;
  let prior=target.children[i-1],next=target.children[i+1];
  const edge=/[\p{L}\p{M}\p{N}_]/u;
  if(edge.test([...node.textContent][0]))assert(!/[\p{L}\p{M}\p{N}_]$/u.test(typeof prior==='string'?prior:prior?.textContent||''),w.id+' start '+node.textContent);
  if(edge.test([...node.textContent].at(-1)))assert(!/^[\p{L}\p{M}\p{N}_]/u.test(typeof next==='string'?next:next?.textContent||''),w.id+' end '+node.textContent);
 }
 const required={T121:['race'],T036:['Dis'],T220:['Vatican typikon'],T073:['nad','stud'],T207:['kmet','kmets']}[w.id];
 if(required){for(const t of required)assert(terms.has(t),w.id+' missing '+t);const n=nodes.find(n=>n.textContent===required[0]);
 for(const event of ['mouseenter','focus','click']){n.events[event]();assert(body.children.some(e=>e.id==='tip'));n.events.keydown({key:'Escape'});assert(!body.children.some(e=>e.id==='tip'))}
 console.log(w.id,'actual renderer and event handlers passed');}
}
console.log({total,rendered,missing});
assert.equal(missing.length,0,missing.join('\n'));
