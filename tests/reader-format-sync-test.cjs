const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const root=process.env.THEORIA_ROOT||(fs.existsSync('corpus/catalogue.json')?'.':'../../current37');
const app=fs.readFileSync('app.js','utf8');
const funcs=app.slice(app.indexOf('function formatSerbianReading'),app.indexOf('function reader(w,'));
let tooltips=0;
const context=vm.createContext({document:{querySelector:()=>({remove(){tooltips++}})}});
vm.runInContext(funcs,context);
// Every source TXT retains all non-whitespace characters and the same lexical token sequence.
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'corpus/catalogue.json'),'utf8'));
const ws=s=>s.trim().split(/\s+/).join(' ');
let reformatted=0,joins=0;
/* Evaluate every actual Serbian file (including the preferred reading edition). */
for(const w of catalogue){
 const raw=fs.readFileSync(path.join(root,w.sr_reading_path||w.sr_path),'utf8');
 const fmt=context.formatSerbianReading(raw);
 assert.equal(ws(fmt),ws(raw),w.id+' token or punctuation loss');
 assert(fmt.trim().length>0,w.id+' empty text');
 if(fmt.trim()!==raw.trim()){reformatted++;joins+=raw.trim().split('\n').length-fmt.trim().split('\n').length}
}
console.log({works:catalogue.length,reformatted,displayLineReductions:joins});
const source=id=>{const w=catalogue.find(w=>w.id===id);return fs.readFileSync(path.join(root,w.sr_reading_path||w.sr_path),'utf8')};
for(const id of ['T033','T150','T139']){
 const raw=source(id),fmt=context.formatSerbianReading(raw);
 assert(fmt.trim().split('\n').length<raw.trim().split('\n').length,id+' hard wrapping remains');
}
for(const id of ['T104','T069','T158'])assert.equal(context.formatSerbianReading(source(id)).trim(),source(id).trim(),id+' intentional layout changed');
const actualVerse='Бога теби, Урошева мајко,\nПођи мало у напредак, мајко,\nПа погледај на ту десну страну,\nОпазићеш понајвишу јелу....\nОнде лежи дијете Уроше,';
assert(source('T158').includes(actualVerse));
assert(context.formatSerbianReading(source('T158')).includes(actualVerse),'T158 verse shape changed');
const prose=Array(8).fill('Ово је један дугачак и обичан историјски пасус састављен из неколико редова').join('\n');
const verse='Паде лишће жуто,\nсавија се грање,\nа ја тихо зборим\n   стих и сећање.';
const text='ПОГЛАВЉЕ\n\n'+prose+'\n\n'+verse+'\n\n[1] Ауторска напомена.\n';
const formatted=context.formatSerbianReading(text);
assert(formatted.includes('ПОГЛАВЉЕ\n\n'));assert(formatted.includes(verse));assert(formatted.includes('[1] Ауторска напомена.'));
const modern='Први пасус нормалног текста.\n\nДруги пасус.\n\n'+verse;
assert.equal(context.formatSerbianReading(modern),modern);
class FakePane {
 constructor(height,view){this.scrollHeight=height;this.clientHeight=view;this._top=0;this.handlers={};this.busy='false';this.classList={contains:()=>false}}
 get scrollTop(){return this._top}
 set scrollTop(v){this._top=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,v))}
 getAttribute(k){return k==='aria-busy'?this.busy:null}
 addEventListener(k,handler){this.handlers[k]=handler}
 scroll(v){this.scrollTop=v;this.handlers.scroll?.()}
 flush(){this.handlers.scroll?.()}
}
const a=new FakePane(1100,100),b=new FakePane(3000,100);
context.synchronizeReaderPanes(a,b);
a.scroll(250);assert.equal(b.scrollTop,725);b.flush();assert.equal(a.scrollTop,250);
b.scroll(1450);assert.equal(a.scrollTop,500);a.flush();assert.equal(b.scrollTop,1450);
b.scroll(2900);assert.equal(a.scrollTop,1000);a.flush();assert.equal(b.scrollTop,2900);
a.scroll(0);assert.equal(b.scrollTop,0);b.flush();assert.equal(a.scrollTop,0);
// User input on the destination must win over a pending synthetic event.
a.scroll(300);b.scroll(1740);assert.equal(a.scrollTop,600);a.flush();
b.clientHeight=500;a.scroll(400);assert.equal(b.scrollTop,1000);
b.busy='true';a.scroll(700);assert.equal(b.scrollTop,1000);
const c=new FakePane(90,100),d=new FakePane(500,100);
context.synchronizeReaderPanes(c,d);d.scroll(200);assert.equal(c.scrollTop,0);
assert(tooltips>0);console.log('Bidirectional scrolling, feedback prevention, resize, async-loading and short-text cases passed.');
