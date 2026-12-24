/* Theoria content-addressed passage identifiers, shared by reader and search worker.
 * Pure functions; no DOM, network or positional paragraph numbering.
 * The hash is an identifier, not a cryptographic proof of edition integrity. */
(function(root){
'use strict';
const normalise=text=>String(text??'').normalize('NFC').replace(/\s+/gu,' ').trim();
function digest(text){
 const s=normalise(text);let a=2166136261,b=0x9e3779b9;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);b^=b>>>13;}
 return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
function paragraphPassages(raw){
 const text=String(raw??''),result=[],seen=new Map();
 // A text block separated by blank lines is a digital paragraph; internal verse
 // and uncertain single-line breaks remain intact. Offsets are UTF-16 indices.
 const breaks=/(?:\r\n|\r(?!\n)|(?<!\r)\n)(?:[ \t]*(?:\r\n|\r(?!\n)|(?<!\r)\n))+/g;
 let start=0;
 const add=end=>{
  const content=text.slice(start,end);if(!normalise(content))return;
  const hash=digest(content),occ=(seen.get(hash)||0)+1;seen.set(hash,occ);
  result.push({id:'p-'+hash+'-'+occ,text:content,start,end});
 };
 for(const m of text.matchAll(breaks)){add(m.index);start=m.index+m[0].length;}
 add(text.length);return result;
}
const idOf=w=>typeof w==='string'?w:w.id;
const langOf=lang=>lang==='en'?'en':'sr';
const validParagraph=id=>/^p-[a-f\d]{16}-[1-9]\d*$/.test(id||'');
const validQuote=id=>/^q-[a-f\d]{16}$/.test(id||'');
function passageHref(w,lang,id){
 const base='#delo/'+encodeURIComponent(idOf(w))+'/'+langOf(lang);
 return validParagraph(id)?base+'/'+id:base;
}
function evidencePassageHref(w,lang,quote,paragraphId=''){
 const q=String(quote??'').trim(),base=passageHref(w,lang,paragraphId);
 if(!q)return base;
 let encoded='';try{encoded=encodeURIComponent(q);}catch{}
 // Most quotes fit directly in a fragment, allowing old evidence links to
 // survive index revisions. Unusually long quotes use their indexed digest.
 return base+'/q-'+digest(q)+(encoded&&encoded.length<=8000?'/'+encoded:'');
}
function parsePassageHash(hash){
 const [route,...extra]=String(hash||'').replace(/^#/,'').split('?');
 const parts=route.split('/');
 if(parts[0]!=='delo'||!/^T\d+$/.test(parts[1]||'')||!['sr','en','split'].includes(parts[2]))return null;
 let i=3,paragraphId='',quoteId='',quote='';
 if(validParagraph(parts[i]))paragraphId=parts[i++];
 if(validQuote(parts[i])){
  quoteId=parts[i++];
  if(parts[i])try{const candidate=decodeURIComponent(parts.slice(i).join('/'));if('q-'+digest(candidate)===quoteId)quote=candidate;}catch{}
 }
 const params=new URLSearchParams(extra.join('?'));
 const commit=params.get('rev'),path=params.get('path'),lines=params.get('lines');
 const match=lines?.match(/^([1-9]\d*)-([1-9]\d*)$/);
 const archived=commit&&/^[a-f0-9]{40}$/.test(commit)&&path&&/^corpus\/(?:sr|sr_reading|en)\/T\d+\.txt$/.test(path)&&path.endsWith('/'+parts[1]+'.txt')&&(parts[2]==='en'?path.startsWith('corpus/en/'):!path.startsWith('corpus/en/'))&&match&&Number.isSafeInteger(Number(match[1]))&&Number.isSafeInteger(Number(match[2]))&&Number(match[1])<=Number(match[2])?{commit,path,startLine:Number(match[1]),endLine:Number(match[2])}:null;
 return {workId:parts[1],mode:parts[2],lang:parts[2]==='en'?'en':'sr',paragraphId,quoteId,quote,archived};
}
function findQuoteRanges(raw,quote){
 raw=String(raw??'');quote=String(quote??'').trim();if(!quote)return [];
 const found=[];let off=0;
 for(let i=raw.indexOf(quote,off);i>=0;i=raw.indexOf(quote,off)){found.push({start:i,end:i+quote.length});off=i+Math.max(1,quote.length);}
 if(found.length)return found;
 // A revised witness may differ solely in whitespace/line wrapping. Any other
 // change remains unresolved; never redirect a citation using a fuzzy match.
 const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 try{
  const pattern=quote.trim().split(/\s+/u).map(escaped).join('\\s+');
  if(pattern.length>18000)return [];
  for(const m of raw.matchAll(new RegExp(pattern,'gu')))found.push({start:m.index,end:m.index+m[0].length});
 }catch{}
 return found;
}
const api={digest,normalise,paragraphPassages,passageHref,evidencePassageHref,parsePassageHash,findQuoteRanges,validParagraph};
root.TheoriaPassages=api;
if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
