/* Reproducible statistics from the actual Serbian reader files, not catalogue leads.
   Run after any text/corpus update. One active reading version per work. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {paragraphPassages}=require('../passages.js');
const words=new Intl.Segmenter('sr',{granularity:'word'});
const sentences=new Intl.Segmenter('sr',{granularity:'sentence'});
const wordCount=s=>Array.from(words.segment(s)).filter(w=>w.isWordLike&&/\p{L}/u.test(w.segment)).length;
const countSentences=s=>Array.from(sentences.segment(s)).filter(x=>/\p{L}/u.test(x.segment)&&/\p{Sentence_Terminal}[\p{Pe}\p{Pf}"'’”\s]*$/u.test(x.segment.trim())).length;
function measure(text){
 const paragraphs=paragraphPassages(text);
 return {words:wordCount(text),paragraphs:paragraphs.length,sentences:paragraphs.reduce((n,p)=>n+countSentences(p.text),0)};
}
function build(root=path.resolve(__dirname,'..')){
 const catalogue=JSON.parse(fs.readFileSync(path.join(root,'corpus/catalogue.json'),'utf8'));
 const stats=catalogue.map(w=>{
  const file=w.sr_reading_path||w.sr_path;
  if(!/^corpus\/(?:sr|sr_reading)\/T\d+\.txt$/.test(file)||!file.endsWith('/'+w.id+'.txt'))throw Error('Invalid active text path: '+w.id);
  const bytes=fs.readFileSync(path.join(root,file)),sha256=crypto.createHash('sha256').update(bytes).digest('hex');
  const expected=w.sr_reading_path?w.reading_sha256:w.sha256;
  if(sha256!==expected)throw Error('Active text hash mismatch: '+w.id);
  return {id:w.id,sha256,...measure(bytes.toString('utf8'))};
 });
 if(new Set(stats.map(s=>s.id)).size!==stats.length)throw Error('Duplicate work IDs');
 return stats;
}
if(require.main===module){
 const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
 const stats=build(root);
 const totals=stats.reduce((t,s)=>({words:t.words+s.words,paragraphs:t.paragraphs+s.paragraphs,sentences:t.sentences+s.sentences}),{words:0,paragraphs:0,sentences:0});
 fs.writeFileSync(path.join(root,'corpus/statistics.json'),JSON.stringify(stats)+'\n');
 console.log(JSON.stringify({texts:stats.length,...totals}));
}
module.exports={measure,build};
