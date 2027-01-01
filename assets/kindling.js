import {scene, water, clamp, ease} from './ember-art.js'

const root=document.documentElement, hero=document.querySelector('.hero')
const key='aetheris.kindling.v1', reduce=matchMedia('(prefers-reduced-motion: reduce)')
import {timing} from './vol01-time.js'
let done=false, stop
try{done=sessionStorage.getItem(key)==='1'}catch{}
const replay=location.search==='?rekindle'
if(replay)history.replaceState(history.state,'',location.pathname+location.hash)
function remember(){
 done=true
 try{sessionStorage.setItem(key,'1')}catch{}
}
function revealHome(){
 root.classList.remove('home-pending','home-wake')
 dispatchEvent(new Event('home-ready'))
}
function start(request){
 stop?.()
 if(reduce.matches||root.dataset.motion==='off'||root.dataset.pure==='1'){revealHome();remember();return}
 const debug=location.hostname==='127.0.0.1'&&location.search==='?vol01'?
  {t:4.3,freeze:true}:null
 const intro=debug||request&&!location.hash
 const life=new AbortController(), input=new AbortController()
 const on=(target,type,fn,options={})=>target.addEventListener(type,fn,{signal:life.signal,...options})
 let mode='live', raf=0, last, elapsed=0, clock=timing.finish-timing.pull, visible=true, art, waves, guard, hold, ready=false
 const dialog=document.createElement('dialog')
 const previous=document.activeElement
 let generation=0, visibleSeconds=0, resumedAt=0, waited=0, prepared=false, skipping=false
 const heading=hero.querySelector('h1')
 const props=['nav','map','caption','letters','page-width']
 function keepWidth(){
  // Keeping a stable root gutter changes vw in Chromium. Measure the unlocked
  // layout synchronously, then constrain the actual containing block instead.
  root.classList.add('sizing')
  const width=root.clientWidth
  set('page-width',width+'px')
  root.classList.remove('sizing')
 }

 const labels=[]
 function split(selector,delay,step,duration){
  const node=hero.querySelector('.wordmark '+selector)
  const text=node.textContent
  const spans=Array.from(text,ch=>{const el=document.createElement('span');el.style.opacity=0;el.textContent=ch;return el})
  node.replaceChildren(...spans)
  labels.push({node,text,spans,delay,step,duration})
 }
 // Project the sample's gradient vector onto the actual h1 box. CSS angles
 // are clockwise from vertical. Stops are distances from the gradient origin.
 const colors=[[0,'#f8ecdb'],[.24,'#f7dfc0'],[.52,'#ea8a52'],[.68,'#c64221'],[.80,'#f56d24'],[.90,'#ffcc60'],[.94,'#fff9ce'],[.97,'#fff6ce'],[1,'#ffcd6500']]
 function lettering(time){
  const t=time-timing.title
  set('caption',ease((t-1.56)/.84))
  for(const {spans,delay,step,duration} of labels)
   spans.forEach((el,i)=>el.style.opacity=ease((t-delay-step*i)/duration))
  const active=t>=.06&&time<timing.titleEnd&&CSS.supports('background-clip','text')
  set('letters',active||t>=1.86?1:0)
  heading.classList.toggle('igniting',active)
  if(!active)return
  const {width:w,height:h}=heading.getBoundingClientRect()
  if(!w||!h)return
  const u=clamp((t-.06)/1.8)
  const x=-16+855*(u-.055*Math.sin(2*Math.PI*u))+Math.max(0,t-1.86)*445
  const a=273*800/w,b=28*256/h,n=Math.hypot(a,b)
  const stops=colors.map(([p,color])=>color+' '+((273*(x-273)+28*128+p*(273**2+28**2))/n)+'px')
  heading.style.setProperty('--ink-fire','linear-gradient('+Math.atan2(a,b)+'rad,'+stops.join(',')+')')
 }
 const set=(k,v)=>root.style.setProperty('--'+k,v)
 function finish(save=true){
  if(mode==='live')return
  if(save&&!root.classList.contains('atlas-fallback')){
   if(!ready){
    skipping=true
    mode='play'
    dialog.style.setProperty('--veil',1)
    waves.clear()
    schedule()
    return
   }
   clock=Math.max(clock,timing.finish-timing.pull)
   try{art.draw(clock)}catch(error){failure(error);return}
  }
  mode='live'
  for(const {node,text} of labels)node.textContent=text
  if(save)remember()
  clearTimeout(guard)
  if(hold){
   // A captured pointer can be released over a link after the dialog closes.
   const id=hold.id
   const block=e=>{if(e.pointerId===id){e.preventDefault();e.stopImmediatePropagation()}}
   const clear=()=>window.removeEventListener('click',block,true)
   window.addEventListener('click',block,{capture:true,signal:life.signal})
   window.addEventListener('pointerdown',clear,{once:true,capture:true,signal:life.signal})
  }
  input.abort()
  hold=null
  root.classList.remove('kindling')
  heading.classList.remove('igniting');heading.style.removeProperty('--ink-fire')
  for(const p of props)root.style.removeProperty('--'+p)
  dialog.close()
  dialog.remove()
  waves=null
  previous?.focus({preventScroll:true})
  if(!visible)cancelAnimationFrame(raf)
 }
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()})
 function dispose(){
  finish(false)
  generation++
  life.abort()
  observer.disconnect()
  cancelAnimationFrame(raf)
  art?.remove()
 }
 stop=dispose
 function failure(error){
  if(life.signal.aborted)return
  revealHome()
  root.classList.add('atlas-fallback')
  console.warn('VOL.01 static fallback',error)
  finish()
  dispose()
 }
 function schedule(){
  if(life.signal.aborted)return
  cancelAnimationFrame(raf)
  last=undefined
  clearTimeout(guard)
  const now=performance.now()
  if(resumedAt)visibleSeconds+=(now-resumedAt)/1000
  resumedAt=0
  if(document.hidden||(!visible&&mode==='live'))return
  if(!debug&&mode==='play'){
   resumedAt=now
   guard=setTimeout(()=>failure('active playback timeout'),Math.max(0,timing.timeout-visibleSeconds)*1000)
  }
  raf=requestAnimationFrame(frame)
 }
 function frame(now){
  try{
   const dt=Math.max(0,now-(last??now))/1000
   if(mode==='live'&&dt>0&&dt<1/26){raf=requestAnimationFrame(frame);return}
   last=now
   if(mode==='live'){
    if(!visible)return
    clock+=dt
    if(ready)art.draw(clock)
   }else{
    if(skipping&&ready){finish();schedule();return}
    if(debug&&ready&&!skipping){
     elapsed=debug.freeze?debug.t:debug.t=Math.min(timing.finish,debug.t+dt)
     mode='play'
    }else if(mode==='wait')elapsed+=dt
    else if(skipping||(!ready&&elapsed>=timing.black)){
     waited+=dt
     if(waited>=timing.wait){failure('foreground loading timeout');return}
    }else if(!ready)elapsed=Math.min(timing.black,elapsed+dt)
    else if(prepared||elapsed<timing.black)elapsed+=dt
    if(hold){
     const p=(performance.now()-hold.start)/2000
     if(p>=1&&!skipping){finish();schedule();return}
     if(p>=.1){ring.style.opacity=1;ring.style.setProperty('--progress',p*360+'deg')}
    }
    if(skipping){raf=requestAnimationFrame(frame);return}
    if(mode==='wait'){
     hint.style.opacity=ease((elapsed-2)/.65)
     waves.wait(elapsed)
    }else if(!debug&&elapsed>=timing.finish)finish()
    else{
     const t=elapsed
     waves.play(t)
     if(t>=timing.black&&ready){
      const zoom=1-ease((t-timing.pull)/(timing.land-timing.pull))
      clock=Math.max(0,t-timing.pull)
      art.draw(clock,t,zoom,clamp((t-timing.burn)/(timing.paperEnd-timing.burn)),debug)
      if(prepared&&!skipping)dialog.style.setProperty('--veil',1-ease((t-timing.reveal)/(timing.portrait-timing.reveal)))
      prepared=true
     }else dialog.style.setProperty('--veil',1)
     lettering(t)
     if(prepared)set('map',ease((t-timing.land)/(timing.paperEnd-timing.land)))
     if(prepared)set('nav',ease((t-timing.nav)/(timing.finish-timing.nav)))
    }
   }
   raf=requestAnimationFrame(frame)
  }catch(error){failure(error)}
 }
 let hint,ring
 function cancel(){
  if(!hold)return
  hold=null
  if(!Number(ring.style.opacity))return
  ring.style.opacity=0
  ring.animate([{opacity:1,transform:'translate(-50%,-50%)'},{opacity:0,transform:'translate(-50%,-50%) scale(.65)'}],{duration:170})
 }
 function awaken(x=innerWidth/2,y=innerHeight/2){
  mode='play';elapsed=0;hint.style.opacity=0
  waves.launch(x,y);schedule();last=performance.now()
 }
 function mount(){
  mode='wait'
  split('div',1.63,.074,.54)
  split('p',2.22,.018,.58)
  dialog.id='wake'
  dialog.tabIndex=-1
  dialog.setAttribute('aria-label','轻触以唤醒，或按回车、空格。播放时按 Escape 跳过')
  dialog.innerHTML='<canvas></canvas><div>轻触以唤醒<small>TOUCH TO AWAKEN</small></div><i></i>'
  hint=dialog.querySelector('div');ring=dialog.querySelector('i')
  const listen=(target,event,fn)=>on(target,event,fn,{signal:input.signal,passive:false})
  const canvas=dialog.querySelector('canvas')
  listen(canvas,'contextlost',failure)
  waves=water(canvas)
  waves.wait(0)
  document.body.append(dialog)
  keepWidth()
  root.classList.add('kindling')
  dialog.showModal()
  scrollTo(0,0)
  const fingers=new Set()
  listen(dialog,'pointerdown',e=>{
   if(e.button!==0)return
   e.preventDefault()
   fingers.add(e.pointerId)
   if(fingers.size!==1||!e.isPrimary){cancel();return}
   dialog.setPointerCapture(e.pointerId)
   if(mode==='wait'){awaken(e.clientX,e.clientY);return}
   ring.getAnimations().forEach(a=>a.cancel())
   ring.style.left=e.clientX+'px';ring.style.top=e.clientY+'px'
   hold={start:performance.now(),id:e.pointerId}
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(dialog,event,e=>{
   fingers.delete(e.pointerId)
   if(hold?.id===e.pointerId)cancel()
  })
  listen(dialog,'pointermove',e=>{if(mode==='wait'&&e.pointerType==='mouse')waves.move(e.clientX,e.clientY,elapsed)})
  for(const type of ['contextmenu','wheel','touchmove','click'])listen(dialog,type,e=>{if(!e.ctrlKey)e.preventDefault()})
  listen(window,'blur',()=>{cancel();fingers.clear()})
  listen(dialog,'cancel',e=>{e.preventDefault();finish()})
  listen(window,'keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey)return
   if(['Enter',' ','Escape','ArrowDown','ArrowUp','PageDown','PageUp','Home','End','Tab'].includes(e.key))e.preventDefault()
   if(e.repeat)return
   if(e.key==='Escape')finish()
   else if(mode==='wait'&&['Enter',' '].includes(e.key))awaken()
  })
 }
 try{
  root.classList.remove('atlas-fallback')
  art=scene(hero,failure)
  if(intro){mount();revealHome()}
  else{
   root.classList.add('home-pending')
   const timeout=setTimeout(()=>failure('home scene timeout'),timing.wait*1000)
   life.signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true})
   on(window,'home-ready',()=>clearTimeout(timeout),{once:true})
  }
  if(debug){
   window.vol01=debug
   const panel=document.createElement('aside')
   panel.style.cssText='position:absolute;bottom:0;background:#101010df;padding:6px;color:white;font:13px sans-serif'
   panel.innerHTML='<input type="range" min="0" max="'+timing.finish+'" step=".01" value="4.3"><output>4.30</output>'
   panel.onclick=e=>e.stopPropagation()
   panel.onpointerdown=e=>e.stopPropagation()
   panel.querySelector('input').oninput=e=>{debug.t=+e.target.value;panel.querySelector('output').value=debug.t}
   const check=document.createElement('input')
   check.type='checkbox';check.checked=true;check.onchange=()=>debug.freeze=check.checked
   panel.append(check,'冻结')
   dialog.append(panel)
   awaken()
  }
  const resize=()=>{
   const id=++generation
   try{
    if(mode!=='live')keepWidth()
    if(mode!=='live')dialog.style.setProperty('--veil',1)
    prepared=false
    waves?.resize();ready=false
    art.resize().then(current=>{
     if(!current||id!==generation)return
     if(mode==='live'){
      // Resize clears the backing store. Fill it in the same task, before paint.
      art.draw(clock)
      revealHome()
     }
     ready=true
    }).catch(e=>{if(id===generation)failure(e)})
   }catch(e){failure(e)}
  }
  on(window,'resize',resize)
  document.fonts.ready.then(()=>{if(!life.signal.aborted&&mode!=='live')keepWidth()})
  on(window,'error',()=>{if(mode!=='live')finish()})
  on(document,'visibilitychange',()=>{cancel();if(!document.hidden&&mode!=='live')resize();schedule()})
  on(window,'hashchange',()=>{if(location.hash)finish()})
  observer.observe(hero)
  resize();schedule()
 }catch(e){failure(e)}
}
start(replay||(!done&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'))
addEventListener('pagehide',e=>{
 if(e.persisted&&hero.querySelector('.live-art'))root.classList.add('home-pending')
 stop?.()
})
addEventListener('pageshow',e=>{if(e.persisted)start(false)})
reduce.addEventListener('change',()=>start(false))
