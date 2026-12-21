const $=s=>document.querySelector(s),main=$('main'),tip=$('#tip')
let en=Number(localStorage.lang==='en'),view=0,marks=JSON.parse(localStorage.books||'[]'),query='',kind='',route,num
const t=(s,e)=>en?e:s,meta=(w,i=0)=>w.m[i+en],get=id=>works[id-1],author=w=>w.m[2],uniq=a=>[...new Set(a)],names=uniq(works.map(author)).sort((a,b)=>a.split(' ').pop().localeCompare(b.split(' ').pop(),'sr'))
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+({
book:'<path d="M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z"/>',
menu:'<path d="M2 5H22M2 12H22M2 19H22"/>',
search:'<circle cx="10" cy="10" r="7"/><path d="M15 15L21 21"/>',
filter:'<path d="M2 6H5M10 6H22M2 17H14M19 17H22"/><circle cx="7.5" cy="6" r="2.5"/><circle cx="16.5" cy="17" r="2.5"/>',
down:'<path d="M6 9L12 15L18 9"/>',
logo:'<path d="M2 6Q7 5 12 10Q17 5 22 6V19Q17 18 12 21Q7 18 2 19Z M12 10V21 M5 10L9 12 M5 13L9 15 M19 10L15 12 M19 13L15 15 M12 6V1 M8 5L6 2 M16 5L18 2"/>'
})[k]+'</svg>'
const orn='<svg class="orn" viewBox="0 0 180 30" aria-hidden="true"><defs><g id="vine"><path d="M90 16C65 28 62 3 44 14S28 15 3 15 M81 19Q58 27 54 18 M69 15Q52 2 41 9"/><path fill="currentColor" d="M90 15Q81 6 90 2Q99 6 90 15 M76 17Q66 3 71 6Q79 6 76 17 M61 22Q46 25 46 20Q51 15 61 22 M35 17Q28 9 21 12Q26 18 35 17 M2 15L6 13L9 15L6 17Z"/></g></defs><use href="#vine"/><use href="#vine" transform="translate(180) scale(-1 1)"/><path d="M90 15L95 20L90 25L85 20Z" fill="currentColor"/></svg>'
const bio=[
['1739–1811','Prosvetitelj i prevodilac koji je obrazovanje povezivao s pisanjem na jeziku šire publike.','An Enlightenment writer and translator who linked education to writing in a language accessible to a broad public.'],
['1787–1864','Reformator pravopisa, leksikograf i sakupljač usmene književnosti.','Spelling reformer, lexicographer and collector of oral literature.'],
['1877–1916','Pripovedač i satiričar iz Bosanske Krajine koji je pisao o jeziku uprave i svakodnevnom govoru.','A fiction writer and satirist from Bosanska Krajina who examined the language of officials and everyday speech.'],
['1799–1869','Pravnik i filolog. Pod imenom Miloš Svetić učestvovao je u raspravi o reformi pravopisa.','A lawyer and philologist who debated spelling reform under the name Miloš Svetić.'],
['1846–1875','Društveni mislilac i kritičar koji je od pesnika tražio da poznaju život svojih čitalaca.','A social thinker and critic who urged poets to understand their readers’ lives.'],
['1858–1902','Filozof i književni kritičar koji je proučavao odnos dela i piščeve ličnosti.','A philosopher and literary critic concerned with the relationship between a work and its author’s personality.']]
const people=uniq(works.map(author)),person=a=>'#pisac/'+people.indexOf(a)
const concepts={
'Narodni jezik':['Govor šire zajednice kao osnova pisanog izraza.','Everyday speech as a basis for written expression.'],
'Književni jezik':['Jezički oblici kojima se piše i nastupa u javnosti.','The forms of language used in writing and public life.'],
'Usmena poezija':['Stihovi koji se prenose pevanjem i kazivanjem.','Verse passed on through singing and recitation.'],
'Pravopis':['Pravila pisanja reči i njihov odnos prema izgovoru.','Conventions for spelling words and their relation to pronunciation.'],
'Pesništvo':['Stvaranje poezije i pitanje pesničkog nadahnuća.','The making of poetry and the question of inspiration.'],
'Realizam':['Odnos umetničkog dela i iskustva svakodnevnog života.','How art represents the experience of everyday life.'],
'Kritika':['Tumačenje i vrednovanje književnog dela.','Interpretation and evaluation of a literary work.']}
function draw(){
 tip.hidden=true
 const parts=location.hash.slice(1).split('/');route=parts[0]||'dela';num=Number(parts[1])
 document.documentElement.lang=t('sr-Latn','en')
 let nav=[['dela','Dela','Works'],['pisci','Pisci','Writers'],['pojmovi','Pojmovi','Concepts'],['polemike','Polemike','Debates'],['o','O projektu','About']]
 let curr=route==='delo'?'dela':route==='pisac'?'pisci':route
 document.title=(route==='delo'&&get(num)?meta(get(num))+' · ':'')+'Theoria'
 $('header').innerHTML=`<div class="wrap row"><a class="brand" href="#dela">${icon('logo')}THEORIA</a><nav>${nav.map(([r,s,e])=>`<a href="#${r}" class="${curr===r?'current':''}">${t(s,e)}</a>`).join('')}</nav><div class="tools"><a class="${marks.length?'saved':''}" href="#sacuvano" aria-label="${t('Sačuvano','Saved works')}">${icon('book')}</a><div class="lang"><button class="${!en?'active':''}" onclick="setLanguage(0)">SR</button><button class="${en?'active':''}" onclick="setLanguage(1)">EN</button></div><button class="mobile" aria-label="Menu" onclick="$('nav').classList.toggle('open')">${icon('menu')}</button></div></div>`
 $('footer').innerHTML=`<div class="wrap line"><span>Theoria &nbsp; · &nbsp; ${t('Srpska književnost','Serbian literature')}</span><a href="#o">${t('Izvori i prevodi','Sources and translations')}</a></div>`
 if(route==='delo'&&get(num))return reader(get(num))
 if(['pisci','pisac','pojmovi','o','polemike'].includes(route))return indexPage()
 let saved=route==='sacuvano'
 main.innerHTML=(saved?'':`<section class="hero"><h1>THEORIA</h1><p>${t('Otkrijte teorijska dela srpskih pisaca...','Discover the theoretical works of Serbian writers...')}</p>${orn}</section>`)+`<section class="wrap section"><div class="line"><h2>${saved?t('Sačuvana dela','Saved works'):t('Zbirka dela','Collection')}<span class="count"></span></h2><div class="controls">${search(t('Pretraži dela...','Search works...'))}<label class="filter">${icon('filter')}<select aria-label="${t('Vrsta dela','Genre')}" onchange="kind=this.value;listing()"><option value="">${t('Sve vrste','All genres')}</option>${uniq(works.map(w=>w.m[3])).map(k=>'<option value="'+k+'">'+meta(works.find(w=>w.m[3]===k),3)+'</option>').join('')}</select>${icon('down')}</label></div></div><div class="grid"></div></section>`
 $('select').value=kind;$('#q').value=query;listing()
}
function setLanguage(n){en=n;localStorage.lang=t('sr','en');draw()}
function search(ph){return `<label class="field">${icon('search')}<input type="search" id="q" placeholder="${ph}" aria-label="${ph}" oninput="query=this.value;listing()"></label>`}
function norm(s){return [...s.toLowerCase()].map(c=>'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ')['абвгдђежзијклљмнњопрстћуфхцчџш'.indexOf(c)]||c).join('').replace(/đ/g,'dj').normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
function listing(){
 let match=s=>norm(s).includes(norm(query.trim())),none='<p class="empty">'+t('Nema rezultata.','No results.')+'</p>'
 if(route==='pisci'||route==='pojmovi'){
 let writers=route==='pisci',list=writers?names:uniq(works.map(w=>meta(w,5))).sort((a,b)=>a.localeCompare(b,t('sr','en')))
 $('.list').innerHTML=list.filter(k=>match(writers?k+' '+works.find(w=>author(w)===k).orig:k+' '+works.find(w=>meta(w,5)===k).m.slice(5).join(' '))).map(k=>{
 let arr=works.filter(w=>(writers?author(w):meta(w,5))===k)
 return writers?`<a href="${person(k)}" class="item"><h3>${k}</h3>${bio[people.indexOf(k)][0]}</a>`:`<section class="item"><h3>${k}</h3><p>${concepts[arr[0].m[5]][en]}</p>${arr.map(w=>`<p><a href="#delo/${w.id}">${author(w)} · ${meta(w)}</a><br>„${en?w.en:w.sr}“</p>`).join('')}</section>`
 }).join('')||none;return}
 let arr=works.filter(w=>(route!=='sacuvano'||marks.includes(w.id))&&(!kind||w.m[3]===kind)&&match([...w.m,w.orig,w.year,w.en,w.sr].join(' ')))
 $('.count').textContent='('+arr.length+')'
 $('.grid').innerHTML=arr.map(w=>`<div class="card"><a href="#delo/${w.id}"><div class="pic p${[0,1,2,3,4,5,0,2,3,1][w.id-1]}"></div><div class="inner"><div class="meta">${meta(w,3)}<i></i>${w.year}</div><h3>${meta(w)}</h3><p>${author(w)}</p></div></a>${bookmark(w)}</div>`).join('')||(route==='sacuvano'&&!marks.length?'<p>'+t('Označite delo obeleživačem da biste ga ovde sačuvali.','Use the bookmark icon on a work to save it here.')+'</p>':none)
}
function bookmark(w,cls='mark'){let yes=marks.includes(w.id);return `<button aria-pressed="${yes}" aria-label="${yes?t('Ukloni','Remove'):t('Sačuvaj','Save')} · ${meta(w)}" class="${cls} ${yes?'saved':''}" onclick="save(${w.id})">${icon('book')}</button>`}
function save(id){marks=marks.includes(id)?marks.filter(n=>n!==id):[...marks,id];localStorage.books=JSON.stringify(marks);draw()}
function ref(w){return `<a class="item" href="#delo/${w.id}"><span class="label">${w.year} · ${author(w)}</span><h3>${meta(w)}</h3><p>${en?w.summaryEN:w.summarySR}</p></a>`}
function indexPage(){
 let content=''
 if(route==='pisac'&&bio[num]){
 let name=people[num],b=bio[num],arr=works.filter(w=>author(w)===name)
 content=`<a href="#pisci">${t('Pisci','Writers')}</a><h1>${name}</h1>${b[0]}<p class="desc">${b[1+en]}</p><a href="#pojmovi">${uniq(arr.map(w=>meta(w,5))).join(' · ')}</a><h2>${t('Dela','Works')}</h2>${arr.map(ref).join('')}`+(num===1?`<h2>${t('Pominje ga','Mentioned by')}</h2><details class="item"><summary>Petar Kočić</summary><p>${en?get(3).en:get(3).sr}</p><a href="#delo/3">${meta(get(3))}</a></details>`:'')
 }else if(route==='polemike'){
 content=`<h1>${t('Polemike','Debates')}</h1><section class="item"><div class="label">1837 – 1839</div><h2>${t('Ko određuje pravopis?','Who decides how to spell?')}</h2><p>${t('Jovan Hadžić i Vuk Karadžić razilaze se oko toga koliku težinu treba dati pisanom nasleđu, a koliku živom govoru. Pratite raspravu od prve zamerke do odgovora na odgovor.','Jovan Hadžić and Vuk Karadžić disagree over how much weight to give written tradition and living speech. Follow the exchange from the first objection to the rejoinder.')}</p></section>${[5,6,7].map(i=>ref(get(i))).join('')}`
 }else if(route==='o'){
 content=`<h1>${t('O projektu','About Theoria')}</h1><p class="desc">${t('Theoria je dvojezična čitaonica teorijskih dela srpskih pisaca. Prvi izbor okuplja deset odlomaka iz pisama, predgovora, rasprava i ogleda.','Theoria is a bilingual reading room for Serbian literary thought. This first selection contains ten excerpts from letters, prefaces, debates and essays.')}</p><h2>${t('Izvori i prevodi','Sources and translations')}</h2><p class="desc">${t('Uz odlomke su navedeni izvori i dostupna izdanja. Prenosi pojedinih odlomaka oslanjaju se na citate iz studija. Interpunkcija je mestimično prilagođena. Engleski prevodi su mašinski nacrti koji čekaju stručnu redakturu.','Each selection links to its source and available editions. Some excerpts come from quotations in scholarly studies. Punctuation has been lightly normalized. English translations are machine drafts awaiting scholarly review.')}</p><p class="desc">${t('Na engleskoj strani pređite pokazivačem preko podvučenog izraza ili ga dodirnite da biste pročitali belešku. Sačuvana dela ostaju u ovom pregledaču.','Hover over a dotted English phrase, focus it with the keyboard or tap it to open a reading note. Bookmarks stay in this browser.')}</p><h2>${t('Ilustracije','Illustrations')}</h2><p class="desc">${t('Savremene ilustracije izrađene uz pomoć veštačke inteligencije nadahnute su kolorisanom litografijom i vedutama Beograda iz XIX veka, posebno radom Anastasa Jovanovića.','These contemporary AI-generated illustrations draw on nineteenth-century Serbian hand-coloured lithographs and views of Belgrade, particularly the work of Anastas Jovanović.')}</p>`
 }else content='<h1>'+(route==='pisci'?t('Pisci','Writers'):t('Pojmovi','Concepts'))+'</h1>'+search(t('Pretraži...','Search...'))+'<div class="list"></div>'
 main.innerHTML='<section class="wrap sub">'+content+'</section>'
 if($('#q')){$('#q').value=query;listing()}
}
function reader(w){
 let original=w.sr.replace('Вук Караџић','<a href="#pisac/1">Вук Караџић</a>'),eng=w.en.replace('Vuk Karadžić','<a href="#pisac/1">Vuk Karadžić</a>').replace(w.term,'<button class="word" aria-describedby="tip">'+w.term+'</button>')
 main.innerHTML=`<div class="wrap sub reader"><div class="line"><a href="#dela">${t('Zbirka dela','Collection')}</a>${bookmark(w,'outline')}</div><span class="label">${meta(w,3)} · ${w.year}</span><h1>${meta(w)}</h1><a href="${person(author(w))}">${author(w)}</a><p class="desc">${en?w.summaryEN:w.summarySR}</p><div class="tabs">${[t('Uporedo','Parallel'),t('Izvornik','Original'),'English'].map((l,i)=>`<button class="${i===view?'active':''}" onclick="view=${i};draw()">${l}</button>`).join('')}</div>
 <div class="spread ${view?'single':''}">${view===2?'':`<article lang="sr-Cyrl"><div class="label">${t('Srpski · odlomak','Serbian · excerpt')}</div><p>${original}</p></article>`}${view===1?'':`<article lang="en"><div class="label">English · Draft translation</div><p>${eng}</p></article>`}</div>
 <p class="muted">${t('Za belešku na engleskom pređite pokazivačem preko podvučenog izraza ili ga dodirnite.','Hover over or tap the dotted English phrase for a translator’s note.')}</p><div class="links"><a target="_blank" rel="noopener" href="${w.scan}">${t('Izvor dela','Work source')}</a>${w.scan===w.url?'':`<a target="_blank" rel="noopener" href="${w.url}">${t('Izvor odlomka','Excerpt source')}</a>`}<a href="#pojmovi">${meta(w,5)}</a></div><div class="line">${num>1?`<a href="#delo/${num-1}">${t('Prethodno delo','Previous work')}</a>`:'<span></span>'}${num<10?`<a href="#delo/${num+1}">${t('Sledeće delo','Next work')}</a>`:''}</div></div>`
 const word=$('.word');if(!word)return
 let pinned=false
 function show(){tip.innerHTML='<b>'+w.term+'</b>'+w.gloss;tip.lang='en';tip.hidden=false;let r=word.getBoundingClientRect();tip.style.left=Math.max(10,Math.min(innerWidth-tip.offsetWidth-10,r.left+r.width/2-tip.offsetWidth/2))+'px';tip.style.top=(r.bottom+tip.offsetHeight+16<innerHeight?r.bottom+10:Math.max(6,r.top-tip.offsetHeight-10))+'px'}
 word.onmouseenter=word.onfocus=show;word.onmouseleave=()=>{if(!pinned)tip.hidden=true};word.onclick=()=>{pinned=!pinned;if(pinned)show();else tip.hidden=true};word.onblur=()=>{pinned=false;tip.hidden=true}
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.word,#tip'))tip.hidden=true})
document.onkeydown=e=>{if(e.key==='Escape'){tip.hidden=true;$('nav').classList.remove('open')}}
window.addEventListener('scroll',()=>tip.hidden=true);window.onresize=()=>tip.hidden=true
window.onhashchange=()=>{query=kind='';draw();scrollTo(0,0)}
document.addEventListener('click',e=>{if(e.target.closest('nav a,.brand'))$('nav').classList.remove('open')})
draw()
