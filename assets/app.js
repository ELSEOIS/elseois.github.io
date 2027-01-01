import {pick} from './pick.js'
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const root=document.documentElement, state=root.dataset
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const direct=()=>state.pure==='1'||reduced.matches||state.motion==='off'
const remember=patch=>{try{history.replaceState({...history.state,...patch},'')}catch{}}
function sync(read=true){
 if(read)try{for(const k of ['pure','dark','motion'])state[k]=localStorage.getItem('clg-'+k)||'0'}catch{}
 for(const key of ['pure','dark']){
  const b=$('#'+key)
  if(!b)continue
  b.setAttribute('aria-pressed',String(state[key]==='1'))
  b.title=key==='dark'?'切换日夜':'纯净阅读'
  if(key==='dark')b.textContent=state.dark==='1'?'☀':'☾'
 }
 $('.prefs').hidden=false
}
sync()
$('.prefs').onclick=e=>{
 if(locked)return
 const k=e.target.closest('button')?.id
 if(!k)return
 const p=$$('.verse p').find(x=>x.getBoundingClientRect().bottom>$('header').offsetHeight)
 const y=p?.getBoundingClientRect().top
 state[k]=state[k]==='1'?'0':'1'
 try{localStorage.setItem('clg-'+k,state[k])}catch{}
 sync(false)
 if(p&&k==='pure')scrollBy(0,p.getBoundingClientRect().top-y)
}
const backNav=performance.getEntriesByType('navigation')[0]?.type==='back_forward'
const pool=$('#pool')
if(pool){
 const cards=[...pool.content.children], ids=cards.map(c=>c.dataset.id)
 const latest=$$('.grid:not(.selected)>a').map(c=>c.dataset.id)
 function show(set){
  $('.selected').replaceChildren(...set.map(id=>cards.find(c=>c.dataset.id===id).cloneNode(true)))
  remember({set})
 }
 const saved=history.state?.set
 show(backNav&&saved?.every(id=>ids.includes(id))?saved:pick(ids,latest))
 if(ids.length>2){$('#shuffle').hidden=false;$('#shuffle').onclick=()=>!locked&&show(pick(ids,latest,history.state?.set))}
}
const tiles=$('.tiles')
if(tiles){
 function fit(){
  const bounds=tiles.getBoundingClientRect()
  const step=tiles.firstElementChild?.getBoundingClientRect().height||bounds.width*928/1586
  const count=Math.ceil((bounds.height+.5)/step)||1
  if(!Number.isFinite(count))return
  while(tiles.childElementCount<count){
   const img=new Image(1586,928);img.alt='';img.src='../assets/'+(1+tiles.childElementCount%5)+'.png';tiles.append(img)
  }
  while(tiles.childElementCount>count)tiles.lastChild.remove()
 }
 fit()
 const observer=new ResizeObserver(fit)
 observer.observe(tiles)
 if(tiles.firstElementChild)observer.observe(tiles.firstElementChild)
}
let exitAtBlack,timer,locked=false,finishEarly,trigger,returnFrame
function clear(){
 cancelAnimationFrame(returnFrame);trigger=null;exitAtBlack=null
 if(finishEarly)reduced.removeEventListener('change',finishEarly)
 finishEarly=null
 clearTimeout(timer);locked=false;root.classList.remove('leaving','return-cover','return-in','return-out')
 const active=$('.active')
 if(active){
  active.classList.remove('active')
  for(const name of ['dx','dy','zoom','column','cx','cy'])active.style.removeProperty('--'+name)
 }
}
function returnToMap(){
 const s=history.state
 const covered=root.classList.contains('return-cover')
 clear();sync()
 if(!s?.from&&!covered)return
 const home=state.page==='home'
 const animate=!direct()&&!s?.instant
 const center=home&&animate&&state.motion!=='simple'&&s?.from
 const target=home?$('#recent h2'):$$('[data-id]').find(a=>a.dataset.id===s?.from)
 if(animate)root.classList.add('return-cover')
 if(s?.from)remember({from:null})
 // Let native history scrolling finish under solid black before revealing the map.
 returnFrame=requestAnimationFrame(()=>{
  if(center){
   const section=$('#recent')
   scrollTo(0,section.offsetTop+Math.max(0,(section.offsetHeight-innerHeight)/2))
  }else if(s?.from)scrollTo(0,s.y)
  if(home||!s?.pointer)target?.focus({preventScroll:true})
  else if(document.activeElement===target)target.blur()
  if(animate)returnFrame=requestAnimationFrame(()=>{
   if(direct())root.classList.remove('return-cover')
   else root.classList.replace('return-cover','return-in')
  })
 })
}
addEventListener('animationend',e=>{
 if(e.target!==root)return
 if(e.animationName==='black')exitAtBlack?.()
 if(e.animationName==='reveal-map')root.classList.remove('return-in')
})
addEventListener('pagehide',e=>{
 clear()
 // A cached document skips the head script when it is restored.
 if(e.persisted&&history.state?.from&&!history.state.instant&&!direct())root.classList.add('return-cover')
})
addEventListener('popstate',()=>{
 if(!locked)return
 const origin=trigger
 clear();origin?.focus({preventScroll:true})
})
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&(locked||root.matches('.return-in'))){
  const origin=trigger
  clear();remember({from:null});origin?.focus({preventScroll:true})
 }
})
addEventListener('pageshow',e=>{if(e.persisted||backNav||root.classList.contains('return-cover'))returnToMap();else sync()})
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(locked&&e.target.closest('button')){e.preventDefault();e.stopPropagation();return}
 if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
 if(locked){e.preventDefault();return}
 if(a.classList.contains('back')){
  const ref=document.referrer&&new URL(document.referrer)
  const base=new URL('../../',location.href).href
  const known=ref&&[base,base+'collection/',base+'chronology/',base+'lab/',base+'swap/'].includes(ref.origin+ref.pathname)&&history.length>1
  e.preventDefault();locked=true;trigger=a
  const go=()=>{
   exitAtBlack=null;clearTimeout(timer)
   if(finishEarly)reduced.removeEventListener('change',finishEarly)
   if(known)history.back();else location.assign(a.href)
   timer=setTimeout(clear,1600)
  }
  finishEarly=()=>{if(reduced.matches){clear();go()}}
  reduced.addEventListener('change',finishEarly,{once:true})
  if(direct())go()
  else{exitAtBlack=go;root.classList.add('return-out');timer=setTimeout(go,800)}
  return
 }
 if(!a.dataset.id)return
 cancelAnimationFrame(returnFrame);clearTimeout(timer);root.classList.remove('return-in','return-cover')
 remember({from:a.dataset.id,y:scrollY,instant:direct(),pointer:e.detail>0||!!e.pointerType})
 if(direct()||!a.classList.contains('card'))return
 e.preventDefault();locked=true;trigger=a
 const go=()=>{
  reduced.removeEventListener('change',finishEarly)
  location.assign(a.href);timer=setTimeout(clear,1600)
 }
 // Applying a reduced-motion preference during navigation must not leave a black overlay.
 finishEarly=()=>{if(locked&&reduced.matches){clear();location.assign(a.href)}}
 reduced.addEventListener('change',finishEarly,{once:true})
 timer=setTimeout(go,state.motion==='simple'?180:2240)
 try{
  const r=a.getBoundingClientRect()
  const width=a.offsetWidth,height=a.offsetHeight
  const title=a.querySelector('strong')?.getBoundingClientRect()
  if(title){
   a.style.setProperty('--cx',100*(title.x+title.width/2-r.x)/r.width+'%')
   a.style.setProperty('--cy',100*(title.y+title.height/2-r.y)/r.height+'%')
  }
  a.style.setProperty('--dx',innerWidth/2-r.x-r.width/2+'px')
  a.style.setProperty('--dy',innerHeight/2-r.y-r.height/2+'px')
  a.style.setProperty('--zoom',Math.min(innerWidth*.85/width,innerHeight*.75/height,1.85))
  const col=a.querySelector('.caption')
  if(col)a.style.setProperty('--column',Math.min(2.4,r.width/col.offsetWidth))
  if(state.motion!=='simple')a.classList.add('active')
  root.classList.add('leaving')
 }catch{clear();go()}
})

