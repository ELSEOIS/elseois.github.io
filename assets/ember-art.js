import {timing as T} from './vol01-time.js'
export const clamp=x=>Math.max(0,Math.min(1,x))
export const ease=x=>clamp(x)**2*(3-2*clamp(x))
const {sin,cos,PI}=Math, tau=PI*2
const asset=file=>new URL(file,import.meta.url).href
function surface(canvas,w,h){
 const ratio=Math.min(devicePixelRatio,w<=760?1.5:2)
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 const c=canvas.getContext('2d')
 c.scale(canvas.width/w,canvas.height/h)
 return c
}
function glow(c,x,y,r,color,alpha=1,aspect=1){
 c.save();c.translate(x,y);c.scale(1,aspect);c.globalAlpha*=alpha
 const g=c.createRadialGradient(0,0,0,0,0,r)
 g.addColorStop(0,color);g.addColorStop(1,'transparent')
 c.fillStyle=g;c.fillRect(-r,-r,2*r,2*r);c.restore()
}
function spark(c,x,y,r){
 glow(c,x,y,r*6,'#ff4800',.7)
 glow(c,x,y,r*1.6,'#ffdd74')
 c.fillStyle='#fff4c9';c.beginPath();c.arc(x,y,r*.46,0,tau);c.fill()
}
// Deterministic variation shared by water, flame and the three burn fronts.
const noise=(x,y=0)=>.5*sin(x*1.13+y*.76)+.32*sin(x*2.27-y*1.93+2)+.18*cos(x*5.1+y*3.42)
const grain=(x,y)=>noise(x*.087,y*.065)+.45*noise(y*.54,x*.63)
const tile=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
export function water(canvas){
 let w,h,c,origin,mouse,ripples=[],last=-5,vanes=[],ink,frame
 const logo=new Image()
 logo.onload=()=>{
  const tmp=document.createElement('canvas');tmp.width=144;tmp.height=220
  const ctx=tmp.getContext('2d')
  ctx.drawImage(logo,0,0,144,220)
  const pixels=ctx.getImageData(0,0,144,220).data
  for(let y=0;y<220;y++)for(let x=0;x<144;x++){
   const index=(y*144+x)*4,alpha=pixels[index+3]
   if(!alpha)continue
   const d=Math.abs(x-72+(.15*(y-110))),n=grain(x,y)
   const birth=T.logo+(220-y)*.00255+d*.002+n*.038
   const death=T.dissolve+(220-y)*.00212+d*.0019+n*.074+.036*sin(.1*y+(x<72?2:0))
   vanes.push({index,alpha,birth,death,x,y})
  }
  ink=ctx;frame=ctx.createImageData(144,220);stamp=tmp
 }
 let stamp
 logo.src=asset('logo.svg')
 function resize(){w=canvas.clientWidth||innerWidth;h=canvas.clientHeight||innerHeight;c=surface(canvas,w,h)}
 resize()
 function ripple(x,y,t){ripples.push({x,y,t});if(ripples.length>5)ripples.shift();last=t}
 function pool(t){
  c.clearRect(0,0,w,h)

  ripples=ripples.filter(p=>t-p.t<2.4)
  for(const p of ripples){
   for(let i=0;i<3;i++){
    const age=t-p.t-i*.123
    if(age<0)continue
    const r=3+Math.sqrt(age)*(origin?157:76)
    const energy=(origin?.64:.23)*clamp(1-age/2.2)**2/(1+i*1.7)
    c.save();c.translate(p.x,p.y);c.scale(1,.54)
    for(let j=0;j<86;j++){
     const a=j*tau/86,b=a+.078
     const light=clamp(.36+.76*noise(5*cos(a)+age,6*sin(a)-age)+.2*cos(a*2))
     if(light<.1)continue
     const radius=u=>r+2.3*noise(3*cos(u)-age,4*sin(u)+i)
     c.beginPath();c.moveTo(radius(a)*cos(a),radius(a)*sin(a))
     c.lineTo(radius(b)*cos(b),radius(b)*sin(b))
     c.lineWidth=3+i*1.9;c.strokeStyle='rgba(0,0,0,'+energy+')';c.stroke()
     c.lineWidth=.6+light+i*1.6;c.strokeStyle='rgba(188,202,213,'+light*energy+')';c.stroke()
    }
    c.restore()
   }
   if(origin&&t<.83){
    for(let j=0;j<15;j++){
     const q=j/15
     glow(c,p.x+noise(j,t*4)*9,p.y+q*72,5+q*12,'#ec7432',(1-q)*(.8-t)*.66,.13)
    }
   }
  }
 }
 return {resize,move(x,y,t){mouse=[x,y];if(t-last>.18)ripple(x,y,t)},
  wait(t){if(mouse&&t-last>1.8)ripple(...mouse,t);pool(t)},
  launch(x,y){origin=[x/w,y/h];ripples=[];ripple(x,y,0);pool(0);spark(c,x,y,4)},
  clear(){c.clearRect(0,0,w,h)},
  play(t){
   canvas.style.opacity=1-ease((t-(T.black-.14))/.14)
   if(t>=T.black){
    c.clearRect(0,0,w,h)
    canvas.style.opacity=1
    const bottom=w*(w<=760?1.4:.63)
    if(t<T.land&&bottom<h){
     const shade=c.createLinearGradient(0,bottom*.78,0,bottom*.98)
     shade.addColorStop(0,'transparent');shade.addColorStop(1,'black')
     c.globalAlpha=1-ease((t-T.pull)/(T.land-T.pull));c.fillStyle=shade;c.fillRect(0,0,w,h);c.globalAlpha=1
    }
    return
   }
   const mid=w/2,cy=h/2,s=Math.min(1,h/650,w/550)
   pool(t)
   if(t<T.logo){
    for(let i=19;i>=0;i--){
     const u=clamp((t-i*.008)/T.logo),a=sin(PI*u)
     const x=mid+(origin[0]*w-mid)*(1-ease(u))+a*cos(tau*u)*s*93
     const y=cy+110*s*ease(u)+(origin[1]*h-cy)*(1-ease(u))-a*s*(130+46*sin(tau*u))
     c.globalAlpha=1-i/20;spark(c,x,y,i?1.6:5)
     if(i%4===2)spark(c,x+sin(i)*12,y+i*1.4,1)
    }
    c.globalAlpha=1;return
   }
   
   if(!stamp)throw Error('logo unavailable')
   c.save();c.translate(mid,cy);c.scale(s,s);c.translate(-72,-110)
   const data=frame.data
   glow(c,72,110,165,'#9c2008',.22*ease((T.black-t)/.45))
   for(const {index:i,alpha,birth,death,x,y} of vanes){
    const heat=Math.max(1-(t-birth)/.11,1-(death-t)/.07,0)
    data[i+3]=alpha*ease((t-birth)/.035)*ease((death-t)/.022)
    data[i]=204+heat*51;data[i+1]=44+heat*171;data[i+2]=19+heat*81
    const age=t-death
    if(age>0&&age<.36&&(x*57+y*17)%93===0){
     c.globalAlpha=(1-age/.36)*.84;c.fillStyle='#ffa14b'
     c.fillRect(x+sin(x+t*4)*age*45,y-age*(95+60*cos(y)),1.3,1.9)
    }
   }
   ink.putImageData(frame,0,0);c.globalAlpha=1
   c.shadowColor='#ea430b';c.shadowBlur=10;c.drawImage(stamp,0,0);c.restore()
  }}
}


import {layout,crown,edge} from './v3-layout.js'
const rocks=Object.entries(layout).filter(([,l])=>l.depth)
const lerp=(a,b,p)=>a+(b-a)*p
export function camera(w,h,mobile,z){
 const flat=w/1086*(mobile?1.79:1)
 const close=Math.max(flat,Math.min(w/470,h/372))
 const s=lerp(flat,close,z)
 // Frame the face itself. Keep both eyes and the laurel inside the opening shot.
 const dx=lerp(mobile?-.65*w:0,w/2-702*close,z)
 const dy=lerp(Math.max(mobile?65:66,w*.061),Math.max(8,(h-322*close)*.35),z)
 return {s,dx,dy,x:dx+crown[3][0]*s,y:dy+crown[3][1]*s}
}
function orbit([id,{rect:[x,y,w,h],depth}],i,time){
 const side=depth==='side',dir=x>800?1:-1
 const angle=tau*time/(side?155+i*7:69+i*5)+(dir>0?0:PI)+i*.13
 const center=side?x:747
 const left=center+(side?17:Math.abs(x-center))*cos(angle)
 const top=y+(side?7:36)*sin(angle)+(side?0:Math.max(0,305-y)*sin(angle)**2)+5*sin(time*.53+i*2)
 return {id,left,top,right:left+w,bottom:top+h,front:!side&&sin(angle)>0,alpha:1}
}
export function sample(mobile,step){return rocks.map((r,i)=>orbit(r,i,step*(r[1].depth==='side'?155+i*7:69+i*5)))}
function paper(c,img,p){
 if(p>=1)return
 const path=new Path2D()
 for(let x=0;x<1086;x++){
  const start=.49*Math.min(Math.abs(x-565)/560,.16+Math.abs(x-855)/490,.28+Math.abs(x-212)/520)
  const depth=clamp((p-start)/.62)
  const y=edge[x]-72+depth*89+grain(x,p*32)*5
  path.lineTo(x,y)
 }
 c.save()
 const fill=new Path2D(path)
 fill.lineTo(1086,740);fill.lineTo(0,740);fill.closePath()
 c.clip(fill)
 c.globalAlpha*=1-ease((p-.81)/.17)
 c.drawImage(img,0,0,1086,1448)
 for(const [lineWidth,strokeStyle] of [[7,'#51240d88'],[3,'#ba4317'],[1.5,'#ffda79']]){
  c.lineWidth=lineWidth;c.lineJoin='round';c.strokeStyle=strokeStyle;c.stroke(path)
 }
 c.restore()
}
async function load(file){
 const img=new Image();img.src=asset(file);await img.decode();return img
}
async function layers(mobile){
 const prefix='v3-'+(mobile?'m':'d')+'-'
 const entries=Object.keys(layout).filter(id=>id!=='lower-mist')
 const [art]=await Promise.all([
  Promise.all(entries.map(async id=>[id,await load(prefix+id+'.webp')])),
  load(mobile?'atlas-small.webp':'atlas.webp')
 ])
 return Object.fromEntries(art)
}
export function scene(hero,failure){
 const box=document.createElement('div'),canvas=document.createElement('canvas')
 box.className='live-art';box.setAttribute('aria-hidden','true')
 box.append(canvas);hero.prepend(box)
 canvas.addEventListener('contextlost',failure)
 let c,w,h,mobile,state,pending,epoch=0
 const cam=z=>camera(w,Math.min(h,innerHeight),mobile,z)
 return {remove(){
   epoch++;box.remove();canvas.width=0
  },
  async resize(){
   const id=++epoch
   w=hero.clientWidth;h=hero.clientHeight
   const small=matchMedia('(max-width:760px)').matches
   if(mobile!==small){
    mobile=small
    pending=layers(small)
   }
   const data=await pending
   if(epoch!==id)return false
   state=data
   if(!w||!h)throw Error("empty scene")
   c=surface(canvas,w,h)
   return true
  },
  draw(time,t=T.finish,z=0,p=1,debug){
   const {s,dx,dy}=cam(z)
   const art=state
   c.fillStyle='#09090a';c.fillRect(0,0,w,h)
   c.save();c.translate(dx,dy);c.scale(s,s)
   function draw(id,x=0,y=0){
    const [a,b,width,height]=layout[id].rect
    c.drawImage(art[id],a+x,b+y,width,height)
   }
   const moving=rocks.map((r,i)=>orbit(r,i,time))
   const stones=front=>{
    for(const o of moving)if(o.front===front){
     const [,,width,height]=layout[o.id].rect
     c.drawImage(art[o.id],o.left,o.top,width,height)
    }
   }
   draw('sky-clean')
   c.drawImage(art['sky-clean'],0,0,art['sky-clean'].width,1,0,-320,1086,321)
   draw('cloud-far',sin(time*.038)*5)
   draw('cloud-mid',sin(time*.064)*8)
   for(const id of ['ruins','valley-detail','orbit-back','rings','ticks','cross','guides'])draw(id)
   stones(false);draw('statue');draw('orbit-front');stones(true)
   draw('raven-left');draw('raven-right')
   c.save();c.globalAlpha=.28;draw('mist-front',sin(time*.084)*9);c.restore()
   c.translate(0,-(1-z)*(mobile?Math.min(36,dy/s):dy/s))
   draw('paper-shadow');draw('map');draw('tear-rim')
   if(p<1&&t>T.pull){
    c.save();c.globalAlpha=ease((t-T.pull)/.72)
    paper(c,art['paper-intact'],p);c.restore()
   }
   c.restore()
   if(t<T.pull){
    const shade=1-ease((t-T.reveal)/(T.pull-T.reveal))
    const g=c.createRadialGradient(dx+665*s,dy+148*s,65*s,dx+665*s,dy+148*s,359*s)
    g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(0,0,0,'+shade+')')
    c.fillStyle=g;c.fillRect(0,0,w,h)
   }
   if(debug)debug.camera=cam(z)
  }}
}

