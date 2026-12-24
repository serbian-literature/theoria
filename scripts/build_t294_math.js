/* Curated presentation MathML of Gavrilović, first edition Zagreb 1900,
 * printed pp. 155–160. Neither automatic OCR parsing nor inferred mathematics.
 * Usage: node scripts/build_t294_math.js <Theoria checkout> [output directory].
 * Visually collated mathematical displays against all six pages of the offprint.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||'.'),out=path.resolve(process.argv[3]||root);
const {paragraphPassages}=require(path.join(root,'passages.js'));
const row=(...x)=>['mrow',...x],mi=x=>['mi',x],mn=x=>['mn',String(x)],mo=x=>['mo',x],
      frac=(a,b)=>['mfrac',a,b],sup=(a,b)=>['msup',a,b],sub=(a,b)=>['msub',a,b],
      gap=x=>['mspace',x], group=(a,l='(',r=')')=>row(mo(l),a,mo(r)),apply=(f,x)=>row(f,mo('⁡'),group(x)),
      prime=x=>sup(x,mo('′')),times=(...x)=>row(...x.flatMap((a,i)=>i?[mo('⁢'),a]:[a])),
      plus=(a,b)=>row(a,mo('+'),b),minus=(a,b)=>row(a,mo('−'),b),eq=(...x)=>row(...x.flatMap((a,i)=>i?[mo('='),a]:[a])),
      punct=(a,x)=>row(a,mo(x)),negative=a=>row(mo('−'),a);
const z=mi('z'),ζ=mi('ζ'),one=mn(1),two=mn(2),zero=mn(0),u=mi('u'),f=apply(mi('f'),z),
      φ=apply(mi('φ'),z),ψ=apply(mi('ψ'),z),g=apply(mi('g'),z),F=apply(mi('F'),z),Φ=apply(mi('Φ'),z),
      inverse=x=>frac(one,x),square=x=>sup(x,two),ep=sup(mi('e'),inverse(z)),eg=sup(mi('e'),g),
      logu=row(mi('log'),mo('⁡'),u),differential=x=>row(mi('d'),x),
      dlog=frac(row(mi('d'),logu),differential(z)),
      deriv=x=>frac(apply(prime(mi(x)),z),apply(mi(x),z)),
      ratio=frac(φ,ψ),back=frac(ψ,φ),product=times(φ,ψ),norm=frac(one,times(two,mi('π'),mi('i'))),
      integ=(a,x=z,subscript=false)=>row(subscript?sub(mo('∫'),mi('k')):mo('∫'),a,gap('.12em'),differential(x)),
      normalized=(a,x=z,subscript=false)=>row(norm,integ(a,x,subscript)),
      H=deriv('φ'),P=deriv('ψ'),D=deriv('f'),Z=plus(one,z),logdifference=minus(H,P),
      transformed=(letter,sign)=>normalized(times(sign<0?negative(inverse(square(ζ))):inverse(square(ζ)),apply(mi(letter),inverse(ζ))),ζ);
// Keys are exact canonical TXT blocks. Each is independently verified against
// the printed page listed. No interpretation or simplification of the formula.
const display=[
 [155,'J = 1/(2πi) ∫ₖ ([φ(z) ψ(z)]′)/(φ(z) ψ(z)) dz.',punct(eq(mi('J'),normalized(frac(prime(group(product,'[',']')),product),z,true)),'.')],
 [155,'J = 1/(2πi) ∫ₖ φ′(z)/φ(z) dz + 1/(2πi) ∫ₖ ψ′(z)/ψ(z) dz.',punct(eq(mi('J'),plus(normalized(H,z,true),normalized(P,z,true))),'.')],
 [156,'f(z) = z e^(1/z)/(1 + z).',punct(eq(f,frac(times(z,ep),Z)),'.')],
 [156,'f′(z)/f(z) = −1 + z − z² + … + 1/z − 1/z².',punct(eq(D,row(mo('−'),one,mo('+'),z,mo('−'),square(z),mo('+'),mo('…'),mo('+'),inverse(z),mo('−'),inverse(square(z)))),'.')],
 [156,'1/(1 + z)',inverse(Z)],
 [156,'(e^(1/z))′/e^(1/z) = −1/z².',punct(eq(frac(prime(group(ep)),ep),negative(inverse(square(z)))),'.')],
 [157,'f(z) = φ(z)/ψ(z).',punct(eq(f,ratio),'.')],
 [157,'f′(z)/f(z) = φ′(z)/φ(z) − ψ′(z)/ψ(z),',punct(eq(D,logdifference),',')],
 [157,'1/(2πi) ∫ₖ f′(z)/f(z) dz = 1/(2πi) ∫ₖ φ′(z)/φ(z) dz − 1/(2πi) ∫ₖ ψ′(z)/ψ(z) dz,',punct(eq(normalized(D,z,true),minus(normalized(H,z,true),normalized(P,z,true))),',')],
 [157,'φ′(z)/φ(z) = F(z),        ψ′(z)/ψ(z) = Φ(z).',row(punct(eq(H,F),','),gap('1.8em'),punct(eq(P,Φ),'.'))],
 [157,'1/(2πi) ∫ −1/ζ² F(1/ζ) dζ − 1/(2πi) ∫ −1/ζ² Φ(1/ζ) dζ,',punct(minus(transformed('F',-1),transformed('Φ',-1)),',')],
 [157,'1/(2πi) ∫ 1/ζ² Φ(1/ζ) dζ − 1/(2πi) ∫ 1/ζ² F(1/ζ) dζ,',punct(minus(transformed('Φ',1),transformed('F',1)),',')],
 [158,'f(z) = (1 + z)/(z e^(1/z))',eq(f,frac(Z,times(z,ep)))],
 [158,'1/(2πi) ∫ φ′(z)/φ(z) dz − 1/(2πi) ∫ ψ′(z)/ψ(z) dz = 0,',punct(eq(minus(normalized(H),normalized(P)),zero),',')],
 [158,'∫ (φ′(z)/φ(z) − ψ′(z)/ψ(z)) dz = 0.',punct(eq(integ(group(logdifference)),zero),'.')],
 [158,'f(z) = φ′(z)/φ(z) − ψ′(z)/ψ(z)',eq(f,logdifference)],
 // Identical display occurs on two printed pages. Anchored independently.
 [158,'u = φ(z)/ψ(z),',punct(eq(u,ratio),',')],
 [159,'d log u/dz = f(z)',eq(dlog,f)],
 [159,'log u = ∫ f(z) dz.',punct(eq(logu,integ(f)),'.')],
 [159,'log u = g(z),',punct(eq(logu,g),',')],
 [159,'u = e^(g(z)).',punct(eq(u,eg),'.')],
 [159,'u = φ(z)/ψ(z),',punct(eq(u,ratio),',')],
 [159,'φ(z) = ψ(z) e^(g(z)).    (1)',row(punct(eq(φ,times(ψ,eg)),'.'),gap('2em'),group(one))]
];
// Formula-like prose spans individually collated. No single-letter expressions,
// ordinary words, equation references or typography are inferred as math.
const inline={
 'φ(z) ψ(z)':product,'φ(z)/ψ(z)':ratio,'ψ(z)/φ(z)':back,'1/f(z)':inverse(f),
 'φ(z) = z':eq(φ,z),'ψ(z) = e^(1/z)':eq(ψ,ep),'z e^(1/z)':times(z,ep),
 'e^(g(z))':eg,'φ(z)':φ,'ψ(z)':ψ,'f(z)':f,'g(z)':g,
 'z = ∞':eq(z,mo('∞')),'z = 0':eq(z,zero),'z = a':eq(z,mi('a')),
 '1/ζ':inverse(ζ),'m − n':minus(mi('m'),mi('n')),'n − m':minus(mi('n'),mi('m')),
 '−1':negative(one),'= 0':row(mo('='),zero),'= 1':row(mo('='),one),
};
// Explicit paragraph positions of prose with mathematics, as reviewed against
// printed pages. The input is accepted only if each paragraph has one of its
// recorded content IDs; a changed edition must be collated and regenerated.
const prosePage={1:155,2:155,6:156,9:156,13:156,22:157,24:157,28:'157–158',29:158,31:158,32:158,44:159,45:159,46:159,55:159,58:156};
const exactHashes={
 sr:['p-4e7457ccc9ba3874-1','p-1e2c0e42c224baa4-1','p-2a1219cfd79ca035-1','p-df1d0b1f73d9914a-1','p-95177791656cb16a-1','p-470f51290d57cb15-1','p-0cb85f77eebb8494-1','p-4d6cadc23f6def0c-1','p-422da197de721abb-1','p-14cf80c0f1673ffa-1','p-c129aa640f02c620-1','p-e3a8e320f268f154-1','p-23a1cdbfb3e19987-1','p-01bcb2d751270933-1','p-f63fddb5bcc474fd-1','p-a63400da6d5f5de9-1'],
 en:['p-b42b23efd896fafe-1','p-704142cbc29ccd9a-1','p-cdc4846c24a26d5f-1','p-6c25a02ad345968f-1','p-08a4b9f5c8053f2e-1','p-bf98727ca9003732-1','p-10710ac98bbebd57-1','p-b08f5cdf9f181fb1-1','p-ca6aafd653755c1a-1','p-2155d8a0b3a64000-1','p-7ce9d67f844febb4-1','p-3b0d74e262143051-1','p-1df35b32bab8f03c-1','p-c9e914ece2da54c5-1','p-864672573a4a01af-1','p-8cc67770b7a28c0e-1']
};
const displayIndices=[3,5,8,10,12,14,16,18,20,23,25,27,30,33,35,37,39,41,43,47,49,51,53];
const record={schema:1,workId:'T294',source:'https://poincare.matf.bg.ac.rs/~ncd/Bogdan_Gavrilovic_VirtBibl/NaucniStrucniRadovi/03_RedoviJednogrFja.pdf',citation:'Bogdan Gavrilović, O redovima jednogranih funkcija, Rad JAZU 143 (1900), pp. 155–160',languages:{}};
// Longer exact matches have priority, then left-to-right. The emitted offsets and
// exact anchors are static; the runtime never searches or interprets formulae.
const keys=Object.keys(inline).sort((a,b)=>b.length-a.length);
for(const lang of ['sr','en']){
 const blocks=paragraphPassages(fs.readFileSync(path.join(root,'corpus',lang,'T294.txt'),'utf8'));
 if(blocks.length!==59)throw Error(lang+': changed source paragraph count');
 const records={};
 displayIndices.forEach((i,j)=>{
  const b=blocks[i-1], [page,anchor,tree]=display[j];
  if(b.text!==anchor)throw Error(lang+': changed display '+i);
  records[b.id]={page,spans:[{anchor,start:0,end:anchor.length,display:true,tree}]};
 });
 Object.entries(prosePage).forEach(([i,page],j)=>{
  const b=blocks[Number(i)-1];
  if(b.id!==exactHashes[lang][j])throw Error(lang+': changed prose '+i);
  const spans=[];
  for(let k=0;k<b.text.length;){
   const anchor=keys.find(a=>b.text.startsWith(a,k));
   if(!anchor){k++;continue;}
   spans.push({anchor,start:k,end:k+anchor.length,display:false,tree:inline[anchor]});k+=anchor.length;
  }
  if(!spans.length)throw Error(lang+': missing expected inline formula '+i);
  records[b.id]={page,spans};
 });
 record.languages[lang]=records;
}
fs.mkdirSync(out,{recursive:true});
const content='/* Generated by scripts/build_t294_math.js from the visually collated 1900 edition. */\n(function(root){\n"use strict";\nconst record='+JSON.stringify(record)+';\nconst data={[record.workId]:record};\nroot.TheoriaMathData=data;\nif(typeof module==="object"&&module.exports)module.exports=data;\n})(typeof globalThis==="object"?globalThis:this);\n';
fs.writeFileSync(path.join(out,'math-data.js'),content);
console.log(Object.fromEntries(Object.entries(record.languages).map(([lang,pars])=>[lang,{display:Object.values(pars).flatMap(p=>p.spans).filter(s=>s.display).length,inline:Object.values(pars).flatMap(p=>p.spans).filter(s=>!s.display).length}])));
