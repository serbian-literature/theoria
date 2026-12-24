/* Theoria: render only editor-collated mathematical spans in native MathML.
 * Canonical TXT, passage IDs, citations, search, and reader copy remain linear.
 * A plain text fallback and all existing source/contextual note nodes survive.
 */
(function(root){
'use strict';
const ns='http://www.w3.org/1998/Math/MathML';
const tokenTags=new Set(['mi','mn','mo','mtext']);
const childTags=new Set(['mrow','mfrac','msup','msub','msubsup','msqrt','mroot','mover','munder','munderover','mtable','mtr','mtd']);
function supportsMathML(doc){return typeof doc?.defaultView?.MathMLElement==='function';}
function validTree(tree,depth=0){
 if(depth>35||!Array.isArray(tree)||typeof tree[0]!=='string')return false;
 const [tag,...children]=tree;
 if(tokenTags.has(tag))return children.length===1&&typeof children[0]==='string';
 if(tag==='mspace')return children.length===1&&/^(?:\d*\.?\d+)em$/.test(children[0]);
 if(!childTags.has(tag)||!children.length)return false;
 const arity={mfrac:2,msup:2,msub:2,msubsup:3,mroot:2,munder:2,mover:2,munderover:3};
 return (!arity[tag]||children.length===arity[tag])&&children.every(x=>validTree(x,depth+1));
}
function makeTree(doc,tree){
 const [tag,...children]=tree;
 const el=doc.createElementNS(ns,tag);
 if(tokenTags.has(tag))el.textContent=children[0];
 else if(tag==='mspace')el.setAttribute('width',children[0]);
 else for(const x of children)el.append(makeTree(doc,x));
 return el;
}
function makeFormula(doc,entry){
 const holder=doc.createElement('span');
 holder.className='rendered-math '+(entry.display?'math-display':'math-inline');
 // Keep the canonical text in the DOM for exact quotation-offset accounting.
 // This node is NOT visible, selectable or announced a second time.
 const original=doc.createElement('span');original.className='math-linear-source';
 original.hidden=true;original.setAttribute('aria-hidden','true');original.textContent=entry.anchor;
 const math=doc.createElementNS(ns,'math');
 math.setAttribute('display',entry.display?'block':'inline');
 math.setAttribute('class','math-visual');
 // Do not replace the native semantics with a flat aria-label; screen readers
 // can navigate numerator, denominator, base, exponent and integral structure.
 math.append(makeTree(doc,entry.tree));
 holder.append(original,math);return holder;
}
function renderParagraph(span,workId,lang,paragraphId,text){
 const doc=span?.ownerDocument;
 const plan=root.TheoriaMathData?.[workId]?.languages?.[lang]?.[paragraphId];
 if(!plan||!supportsMathML(doc)||span.hidden||span.textContent!==text)return 0;
 // The raw ID scopes the data to the exact work, language and paragraph.
 // Explicit UTF-16 offsets and literal anchors further guard against any
 // formatter changes or unexpected text. The runtime does not guess formulas.
 const entries=plan.spans;
 let end=0;
 if(!entries.length||!entries.every(e=>{
  const valid=Number.isInteger(e.start)&&Number.isInteger(e.end)&&e.start>=end&&e.end>e.start&&e.end<=text.length&&text.slice(e.start,e.end)===e.anchor&&validTree(e.tree)&&(!e.display||(e.start===0&&e.end===text.length&&entries.length===1));
  end=e.end;return valid;
 }))return 0;
 // Existing footnotes/contextual notes are interactive descendants. Never remove,
 // clone, reparent, or overwrite them; if a formula intersects one, retain its
 // exact linear form rather than suppressing a tooltip.
 const nodes=Array.from(span.childNodes),patches=[];
 let off=0,count=0;
 for(const node of nodes){
  const value=node.textContent||'',limit=off+value.length;
  if(node.nodeType===3){
   const here=entries.filter(e=>e.start>=off&&e.end<=limit);
   if(here.length){
    const fragment=doc.createDocumentFragment();let cursor=0;
    for(const e of here){
     const i=e.start-off,j=e.end-off;
     if(i>cursor)fragment.append(doc.createTextNode(value.slice(cursor,i)));
     fragment.append(makeFormula(doc,e));cursor=j;count++;
    }
    if(cursor<value.length)fragment.append(doc.createTextNode(value.slice(cursor)));
    patches.push([node,fragment]);
   }
  }
  off=limit;
 }
 if(off!==text.length)return 0;
 for(const [node,fragment] of patches)node.replaceWith(fragment);
 return count;
}
// A text range excludes the visual MathML duplicates. If a selection crosses a
// hidden canonical formula, highlight the passage rather than create a broken
// range over a second representation. Other prose ranges remain exact.
function isVisualNode(node){return !!node?.parentElement?.closest?.('.math-visual');}
function isLinearMathNode(node){return !!node?.parentElement?.closest?.('.math-linear-source');}
const api={renderParagraph,isVisualNode,isLinearMathNode,supportsMathML,validTree};
root.TheoriaMath=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
