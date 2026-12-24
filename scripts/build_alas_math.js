/* Curated MathML presentation trees for the manually collated 1904 and 1919 papers.
 * Canonical TXT anchors and source edition mathematical notation are retained. */
'use strict';
const fs=require('fs'),path=require('path'),root=path.resolve(process.argv[2]||'.');
const {paragraphPassages}=require(path.join(root,'passages.js'));
const {validTree}=require(path.join(root,'math-render.js'));
const existing=require(path.join(root,'math-data.js'));
const row=(...x)=>['mrow',...x],mi=x=>['mi',x],mn=x=>['mn',String(x)],mo=x=>['mo',x],
 f=(a,b)=>['mfrac',a,b],pow=(a,b)=>['msup',a,b],sub=(a,b)=>['msub',a,b],sq=a=>pow(a,mn(2)),
 sqrt=x=>['msqrt',x],group=(x,l='(',r=')')=>row(mo(l),x,mo(r)),abs=x=>group(x,'|','|'),
 fn=(x,z)=>row(mi(x),mo('⁡'),group(z)),plus=(a,b)=>row(a,mo('+'),b),minus=(a,b)=>row(a,mo('−'),b),
 neg=a=>row(mo('−'),a),eq=(...a)=>row(...a.flatMap((x,i)=>i?[mo('='),x]:[x])),comma=(a,b)=>row(a,mo(','),['mspace','.5em'],b),
 prod=(...a)=>row(...a.flatMap((x,i)=>i?[mo('⁢'),x]:[x])),numbered=(n,x)=>row(group(mn(n)),['mspace','1em'],x),
 sum=(letter,low,high,body)=>row(['munderover',mo('∑'),eq(mi(letter),mn(low)),high],body),sig=(x,mark)=>row(x,mo(mark));
const a=mi('a'),b=mi('b'),c=mi('c'),p=mi('p'),n=mi('n'),k=mi('k'),r=mi('r'),z=mi('z'),x=mi('x'),e=mi('e'),N=mi('N'),K=mi('K'),A=mi('A'),L=mi('L'),D=mi('D'),α=mi('α'),β=mi('β'),λ=mi('λ'),one=mn(1),two=mn(2),zero=mn(0),inf=mo('∞');
const a0=sub(a,zero),a1=sub(a,one),a2=sub(a,two),an=sub(a,n),ak=sub(a,k),R1=sub(mi('R'),one),R2=sub(mi('R'),two),p1=plus(p,one),
 M=fn('M',r),F=fn('F',z),U=fn('u',r),theta=x=>fn('θ',x),t=mi('t'),ex=prod(M,pow(e,neg(prod(α,pow(r,p1))))),
 u=(letter,lo,hi,coef,body)=>eq(U,prod(f(one,sq(r)),sum(letter,lo,hi,body)));
const records={
 T372:{source:'https://www.numdam.org/article/BSMF_1904__32__65_0.pdf',citation:'M. Petrovitch, Remarque sur les zéros des fonctions entières, BSMF 32 (1904), pp.65–67',display:[
 ['M(r)e^(-αr^(p+1))',ex],
 ['(1) M(r)e^(-αr^(p+1)) < N',numbered(1,row(ex,mo('<'),N))],
 ['(2) F(z) = a₀ + a₁z + a₂z² + …',numbered(2,eq(F,row(a0,mo('+'),prod(a1,z),mo('+'),prod(a2,sq(z)),mo('+'),mo('…'))))],
 ['(3) |aₙ| < N βⁿ/n^(cn)',numbered(3,row(abs(an),mo('<'),prod(N,f(pow(β,n),pow(n,prod(c,n))))))],
 ['(4) c = 1/(p+1), β = (αe/c)^c.',numbered(4,sig(comma(eq(c,f(one,p1)),eq(β,pow(group(f(prod(α,e),c)),c))),'.'))],
 ['(5) u(r) = (1/r²) ∑_(n=0)^∞ |aₙ|²r^(2n),',numbered(5,sig(u('n',0,inf,an,prod(sq(abs(an)),pow(r,prod(two,n)))),','))],
 ['(6) λ > |a₀|/√u(r)',numbered(6,row(λ,mo('>'),f(abs(a0),sqrt(U))))],
 ['(7) u(r) = |a₀|²/r² + (N²/r²) ∑_(n=1)^∞ (βr)^(2n)/n^(2nc).',numbered(7,sig(eq(U,plus(f(sq(abs(a0)),sq(r)),prod(f(sq(N),sq(r)),sum('n',1,inf,f(pow(group(prod(β,r)),prod(two,n)),pow(n,prod(two,n,c))))))),'.'))],
 ['(8) 1/[aα^(1/(p+1)) √(1 + b(K/A)²)]',numbered(8,f(one,prod(a,pow(α,f(one,p1)),sqrt(plus(one,prod(b,sq(group(f(K,A)))))))))],
 ['a = [(p+1)e]^(1/(p+1)), b = θ(2/(p+1)),',sig(comma(eq(a,pow(group(prod(group(p1),e),'[',']'),f(one,p1))),eq(b,theta(f(two,p1)))),',')],
 ['θ(t) = ∑_(n=1)^∞ n^(-nt).',sig(eq(theta(t),sum('n',1,inf,pow(n,neg(prod(n,t))))),'.')]
 ]},
 T373:{source:'https://www.numdam.org/article/NAM_1919_4_19__281_0.pdf',citation:'M. Petrovitch, Théorème général sur les équations algébriques, Nouvelles annales de mathématiques 19 (1919), pp.281–284',display:[
 ['(1) a₀ + a₁x + a₂x² + … + aₙxⁿ = 0',numbered(1,eq(row(a0,mo('+'),prod(a1,x),mo('+'),prod(a2,sq(x)),mo('+'),mo('…'),mo('+'),prod(an,pow(x,n))),zero))],
 ['(2) u(r) = (1/r²) ∑_(k=0)^n |aₖ|²r^(2k),',numbered(2,sig(u('k',0,n,ak,prod(sq(abs(ak)),pow(r,prod(two,k)))),','))],
 ['(3) |α| ≥ |a₀|/√u(r),',numbered(3,sig(row(abs(α),mo('≥'),f(abs(a0),sqrt(U))),','))],
 ['(4) R₁ = |a₀|/√L',numbered(4,eq(R1,f(abs(a0),sqrt(L))))],
 ['(5) R₂ = n|a₀/a₁|',numbered(5,eq(R2,prod(n,abs(f(a0,a1)))))],
 ['(6) a₀(1 + a₁x/(na₀))ⁿ = a₀ + a₁x + [(n−1)/(2na₀)]a₁²x² + … = 0',numbered(6,eq(prod(a0,pow(group(plus(one,f(prod(a1,x),prod(n,a0)))),n)),row(a0,mo('+'),prod(a1,x),mo('+'),prod(group(f(minus(n,one),prod(two,n,a0)),'[',']'),sq(a1),sq(x)),mo('+'),mo('…')),zero))],
 ['(7) −1 + x + x² + … + xⁿ = 0',numbered(7,eq(row(neg(one),mo('+'),x,mo('+'),sq(x),mo('+'),mo('…'),mo('+'),pow(x,n)),zero))],
 ['(8) D = R₂ − R₁ = |a₀|(n/|a₁| − 1/√L),',numbered(8,sig(eq(D,minus(R2,R1),prod(abs(a0),group(minus(f(n,abs(a1)),f(one,sqrt(L)))))),','))],
 ['L ≥ |a₁|²,',sig(row(L,mo('≥'),sq(abs(a1))),',')],
 ['(n−1)|a₀/a₁|.',sig(prod(group(minus(n,one)),abs(f(a0,a1))),'.')]
 ]}
};
for(const [id,v] of Object.entries(records)){
 const record={schema:1,workId:id,source:v.source,citation:v.citation,languages:{}};
 for(const lang of ['sr','en']){
  const text=fs.readFileSync(path.join(root,'corpus',lang,id+'.txt'),'utf8'),blocks=paragraphPassages(text),result={};
  for(const [a,tree] of v.display){
   if(!validTree(tree))throw Error('Tree invalid '+a);
   const found=blocks.filter(b=>b.text.trim()===a||b.text.trim()===a+'.');
   if(found.length!==1)throw Error(id+' '+lang+' missing '+a+' got '+found.length);
   const b=found[0],start=b.text.indexOf(a),anchor=b.text.trim()===a+'.'?a+'.':a;
   result[b.id]={spans:[{anchor,start,end:start+anchor.length,display:true,tree:anchor!==a?sig(tree,'.'):tree}]};
  }
  record.languages[lang]=result;
 }
 existing[id]=record;console.log(id,Object.keys(record.languages.sr).length,Object.keys(record.languages.en).length);
}
fs.writeFileSync(path.join(root,'math-data.js'),'/* Collated presentation MathML for Gavrilović and Petrović Alas. */\n(function(root){"use strict";\nconst data='+JSON.stringify(existing)+';\nroot.TheoriaMathData=data;\nif(typeof module==="object"&&module.exports)module.exports=data;\n})(typeof globalThis==="object"?globalThis:this);\n');
