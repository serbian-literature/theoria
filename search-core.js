/* Theoria full-text search and bibliographic serialization. Pure functions; Node/worker/browser. */
(function(root,factory){
 const api=factory(); if(typeof module==='object'&&module.exports)module.exports=api; else root.TheoriaSearchCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const cyr='абвгдђежзијклљмнњопрстћуфхцчџш';
 const lat='a b v g d dj e z z i j k l lj m n nj o p r s t c u f h c c dz s'.split(' ');
 const mapping=new Map([...cyr].map((c,i)=>[c,lat[i]])), normalCache=new Map();
 const normalChar=cp=>{let value=normalCache.get(cp);if(value!==undefined)return value;value=cp.toLowerCase();if(mapping.has(value))value=mapping.get(value);else if(value==='đ')value='dj';else value=value.normalize('NFD').replace(/\p{M}+/gu,'');if(normalCache.size<4096)normalCache.set(cp,value);return value};
 function normalize(text,withOffsets=false){
  text=String(text??'');let out='',starts=withOffsets?[]:null,ends=withOffsets?[]:null;
  let i=0,lastSpace=false;
  for(const cp of text){
   const from=i;i+=cp.length;let s=normalChar(cp);
   if(!s){
    if(withOffsets&&ends.length)ends[ends.length-1]=i;
    continue;
   }
   if(/\s/u.test(s)){
    if(lastSpace||!out){ if(lastSpace&&withOffsets)ends[ends.length-1]=i; continue }
    s=' ';lastSpace=true;
   }else lastSpace=false;
   out+=s;
   if(withOffsets)for(let n=0;n<s.length;n++){starts.push(from);ends.push(i)}
  }
  if(out.endsWith(' ')){out=out.slice(0,-1);if(withOffsets){starts.pop();ends.pop()}}
  return withOffsets?{text:out,starts,ends}:out;
 }
 function findHits(raw,query,options={}){
  const needle=normalize(query);
  if(!needle||needle.length<2)return {count:0,hits:[]};
  const maxHits=Number.isFinite(options.maxHits)?Math.max(0,options.maxHits):3;
  // Use the shared reader's content-addressed paragraph parser if available.
  const parser=options.paragraphPassages||globalThis.TheoriaPassages?.paragraphPassages||globalThis.paragraphPassages;
  const paragraphs=parser?parser(raw):fallbackParagraphs(raw);
  let count=0;const hits=[];
  for(const p of paragraphs){
   const txt=String(p.text??'');
   if(!txt)continue;
   const normalized=normalize(txt);let n=null;
   let from=0,j;
   while((j=normalized.indexOf(needle,from))>=0){
    count++;from=j+Math.max(1,needle.length);
    if(hits.length<maxHits){
     if(!n)n=normalize(txt,true);
     const a=n.starts[j],b=n.ends[j+needle.length-1];
     let left=Math.max(0,a-85),right=Math.min(txt.length,b+85);
     if(left>0){const rest=txt.slice(left,a),space=rest.search(/\s/u);if(space>=0&&left+space<a)left+=space+1}
     if(right<txt.length){const rest=txt.slice(b,right),space=rest.search(/\s[^\s]*$/u);if(space>=0&&b+space>b)right=b+space}
     hits.push({paragraphId:p.id||null,paragraphStart:p.start??null,matchStart:a,matchEnd:b,match:txt.slice(a,b),before:(left>0?'… ':'')+txt.slice(left,a),after:txt.slice(b,right)+(right<txt.length?' …':''),quote:txt.slice(Math.max(0,a-15),Math.min(txt.length,b+15))});
    }
   }
  }
  return {count,hits};
 }
 function fallbackParagraphs(raw){
  const out=[];const re=/[^\n]+(?:\n(?![\t ]*\n)[^\n]+)*/gu;
  for(const m of String(raw).matchAll(re))if(m[0].trim())out.push({text:m[0],start:m.index,end:m.index+m[0].length,id:null});
  return out;
 }
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const oneLine=s=>String(s??'').replace(/[\r\n\t]+/gu,' ').replace(/\s+/gu,' ').trim();
 const safeUrl=s=>{try{const u=new URL(String(s));return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
 const translated=w=>Boolean(w?.en_path&&w.original_language!=='en'&&['complete','reviewed','published'].includes(String(w.translation_status||'').toLowerCase()));
 const englishAvailable=w=>Boolean(w?.en_path&&(['complete','reviewed','published'].includes(String(w.translation_status||'').toLowerCase())||String(w.translation_status)==='abridged'&&w.unabridged===false&&w.sr_path));
 const hasReading=w=>w?.sr_reading_path==='corpus/sr_reading/'+w.id+'.txt';
 const source=w=>safeUrl(hasReading(w)?w.reading_source_url||w.source_url:w.source_url);
 const edition=(w,lang)=>{
  const same=w.edition_reference_source_url===source(w)||w.edition_reference_source_url===(hasReading(w)?w.reading_source_url||w.source_url:w.source_url);
  if(same&&(!hasReading(w)||(w.edition_reference_reading_sha256||'')===(w.reading_sha256||'')))return oneLine(lang==='en'?(w.edition_reference_en||w.edition_reference_sr||w.source_edition):(w.edition_reference_sr||w.edition_reference_en||w.source_edition));
  return oneLine(w.source_edition||'');
 };
 const base='https://serbian-literature.github.io/theoria/';
 const nameOverrides={'Anica Savić Rebac':'Savić Rebac, Anica','Draga Dimitrijević Dejanović':'Dimitrijević Dejanović, Draga','Mihailo Petrović Alas':'Petrović, Mihailo (Alas)','Vuk Stefanović Karadžić':'Karadžić, Vuk Stefanović','Jovan Sterija Popović':'Popović, Jovan Sterija'};
 function bibliographicAuthor(value){const s=oneLine(value);if(nameOverrides[s])return nameOverrides[s];if(s.includes(','))return s;const words=s.split(' ');return words.length>1?words.pop()+', '+words.join(' '):s}
 const basisNames={
  publication:{sr:'godina objave',en:'publication year'},
  edition:{sr:'godina istorijskog izdanja (prva objava nije potvrđena)',en:'historical edition year (first publication unverified)'},
  catalogue:{sr:'godina prema katalogu (prva objava nije potvrđena)',en:'catalogue date (first publication unverified)'},
  bibliography:{sr:'godina prema bibliografiji',en:'bibliographic date'},
  speech:{sr:'godina govora',en:'speech date'},
  dated_text:{sr:'godina datiranog teksta',en:'dated text'},
  range:{sr:'raspon objava',en:'publication range'}
 };
 function record(w,options={}){
  const lang=options.lang==='en'?'en':'sr';
  const y=Number(w.chronology_year),basis=String(w.chronology_basis||'');
  const label=oneLine(lang==='en'?w.chronology_label_en:w.chronology_label_sr);
  const name=basisNames[basis]?.[lang]||'';
  const yearText=label.match(/^\d{4}(?:[–-]\d{4})?/)?.[0]||(Number.isInteger(y)&&y>=1400&&y<2200?String(y):'');
  const yearDisplay=yearText?(yearText+(lang==='sr'?'.':'')+(name?' · '+name:'')):label;
  // RIS PY/BibTeX year denotes publication: do not promote an approximate date,
  // speech date, collected-edition date, or range to a verified publication year.
  const verifiedYear=basis==='publication'&&Number.isInteger(y)&&y>=1400&&y<2200?String(y):'';
  const now=options.date||new Date().toISOString().slice(0,10);
  const date=/^\d{4}-\d{2}-\d{2}$/.test(now)?now:new Date().toISOString().slice(0,10);
  const id=String(w.id||'').match(/^T\d+$/)?.[0]||'unknown';
  const author=oneLine(w.author_latn||w.author_sr);
  const originalLanguage=w.original_language==='en'?'en':'sr',abridged=w.translation_status==='abridged'&&w.unabridged===false;
  return {id,author,authorBib:bibliographicAuthor(author),originalLanguage,abridged,originalTitle:oneLine(originalLanguage==='en'?w.title_en:w.title_sr||w.title_latn),latinTitle:oneLine(w.title_latn),englishTitle:translated(w)?oneLine(w.title_en):'',serbianTitle:originalLanguage==='en'?oneLine(w.title_sr||w.title_latn):'',verifiedYear,yearDisplay,basis,edition:edition(w,lang),source:source(w),url:base+'#delo/'+id+'/'+originalLanguage,date,lang};
 }
 function details(r){
  const t=(s,e)=>r.lang==='en'?e:s;
  return [r.yearDisplay?t('Datovanje: ','Dating: ')+r.yearDisplay:'',r.edition?t('Izdanje / prepis: ','Edition / transcription: ')+r.edition:'',r.source?t('Izvor: ','Source: ')+r.source:'',r.englishTitle&&r.englishTitle!==r.originalTitle?t('Naslov engleskog prevoda: ','English translation title: ')+r.englishTitle:'',r.serbianTitle?t('Naslov srpskog prevoda: ','Serbian translation title: ')+r.serbianTitle:'',r.abridged?t('Skraćeno izdanje','Abridged edition'):''].filter(Boolean);
 }
 function citation(w,opt={}){
  const r=record(w,opt),t=(s,e)=>r.lang==='en'?e:s;
  return [r.author+'. '+r.originalTitle+'.','Theoria.',...details(r),t('Pristupljeno: ','Accessed: ')+(r.lang==='sr'?r.date.split('-').reverse().map(x=>String(Number(x))).join('. '):r.date)+'. '+r.url].join(' ');
 }
 const risEscape=oneLine;
 function ris(w,opt={}){
  const r=record(w,opt),out=['TY  - GEN','AU  - '+risEscape(r.authorBib),'TI  - '+risEscape(r.originalTitle),'T2  - Theoria','LA  - '+(r.originalLanguage==='en'?'English':'Serbian'),'ID  - '+r.id];
  if(r.verifiedYear)out.push('PY  - '+r.verifiedYear);
  out.push('UR  - '+r.url,'Y2  - '+r.date.replace(/-/g,'/')+'/');
  if(r.source)out.push('L2  - '+r.source);
  for(const d of details(r))out.push('N1  - '+risEscape(d));
  out.push('ER  - ');return out.join('\r\n')+'\r\n';
 }
 const bibEscape=s=>oneLine(s).replace(/[\\{}&%#_$~^]/g,c=>({ '\\':'\\textbackslash{}','~':'\\textasciitilde{}','^':'\\textasciicircum{}'}[c]||'\\'+c));
 const bibUrl=s=>oneLine(s).replace(/[{}\\]/g,c=>encodeURIComponent(c));
 function bibtex(w,opt={}){
  const r=record(w,opt);const fields=[
   ['author',bibEscape(r.authorBib)],['title','{'+bibEscape(r.originalTitle)+'}'],
   ['howpublished','{Theoria, digital edition}'],['language',r.originalLanguage==='en'?'{English}':'{Serbian}'],
   ['url',bibUrl(r.url)],['urldate',r.date]
  ];
  if(r.verifiedYear)fields.splice(2,0,['year',r.verifiedYear]);
  if(r.source)fields.push(['sourceurl',bibUrl(r.source)]);
  const note=details(r).join('; ');if(note)fields.push(['note',bibEscape(note)]);
  return '@misc{theoria-'+r.id+',\n'+fields.map(([k,v])=>'  '+k+' = {'+v+'}').join(',\n')+'\n}\n';
 }
 function serialize(works,format,opt={}){
  const seen=new Set(),items=works.filter(w=>w&&/^T\d+$/.test(w.id)&&!seen.has(w.id)&&(seen.add(w.id)||true));
  if(format==='ris')return items.map(w=>ris(w,opt)).join('\r\n');
  if(format==='bib')return items.map(w=>bibtex(w,opt)).join('\n');
  return items.map(w=>citation(w,opt)).join('\n\n')+'\n';
 }
 return {normalize,findHits,fallbackParagraphs,esc,translated,englishAvailable,record,citation,ris,bibtex,serialize};
});
