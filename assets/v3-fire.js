import {area,crown} from './v3-layout.js'
const vertex=`
attribute vec2 pos;
varying vec2 uv;
void main(){uv=vec2(pos.x,-pos.y)*.5+.5;gl_Position=vec4(pos,0.,1.);}
`
const arc=crown.map(([x,y],i)=>i?Math.hypot(x-crown[i-1][0],y-crown[i-1][1]):0)
for(let i=1;i<arc.length;i++)arc[i]+=arc[i-1]
const fragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D sourceA,sourceB;
uniform float age,wind,phase,spread,stage;
void main(){
 vec2 p=uv*vec2(540.,360.)+vec2(490.,-210.);
 float lip=108.,distanceAlong=-${arc[3]};
 ${crown.slice(1).map(([x,y],i)=>'lip+=float('+(y-crown[i][1])+')*clamp((p.x-'+crown[i][0]+'.)/'+(x-crown[i][0])+'. ,0.,1.);distanceAlong+='+ (arc[i+1]-arc[i]).toFixed(6)+'*clamp((p.x-'+crown[i][0]+'.)/'+(x-crown[i][0])+'. ,0.,1.);').join('\n')}
 float d=abs(distanceAlong)/(distanceAlong<0.?${arc[3]}:${arc.at(-1)-arc[3]});
 float h=max(0.,lip-p.y);
 float q=smoothstep(8.,185.,h);
 // Flow follows the brush, with a stationary band at the crown.
 float a=sin(.067*p.x+age*2.6+p.y*.051);
 float b=sin(.143*p.x-age*3.11+p.y*.08+1.2*a);
 float c=sin(p.y*.134+age*5.1+.73*b+p.x*.032);
 float motion=.75*q+.38*smoothstep(8.,62.,h);
 vec2 st=uv+motion*vec2((2.8*a+1.4*b-10.*wind)/540.,(2.3*b+1.3*c)/360.);
 float k=4.*phase*(1.-phase);
 vec2 oldUV=st,newUV=st;
 float order;
 if(stage<.5){
  float side=clamp((p.x-668.)/120.,-1.,1.);
  oldUV.x+=side*motion*k*.047;
  newUV.y-=k*q*.075;
  order=.12+.46*d+.29*q;
 }else if(stage<1.5){
  float response=smoothstep(.03,.8,q);
  oldUV.x-=response*k*.102;
  newUV.x+=response*k*.057;
  order=.21+.56*uv.x-.12*q+.035*a;
 }else{
  float tail=smoothstep(735.,1010.,p.x);
  oldUV+=k*motion*vec2(.055*tail,-.071);
  order=.79-.37*q-.24*tail+.045*b;
  order=mix(.13,order,smoothstep(7.,42.,h));
 }
 float m=smoothstep(order-.14,order+.14,phase*1.3-.15+.022*b+.013*c);
 vec4 src=texture2D(sourceA,oldUV),dst=texture2D(sourceB,newUV);
 // Retain opaque pigment at the seam without adding premultiplied colors.
 float coverage=m*(1.-m)*(dst.a-src.a);
 vec4 col=mix(src,dst,m+.74*coverage);
 float reach=d*.68+.26*q+.043*a+.032*b+.018*c;
 col*=smoothstep(reach-.08,reach+.08,spread);
 col.rgb*=1.+motion*(.032*b+.022*c);
 gl_FragColor=col;
}`
export function burner(images,mobile){
 const canvas=document.createElement('canvas')
 canvas.width=mobile?450:702;canvas.height=canvas.width*2/3
 const gl=canvas.getContext('webgl',{premultipliedAlpha:true,antialias:false,depth:false,failIfMajorPerformanceCaveat:true})
 if(!gl)return
 const release=()=>gl.getExtension('WEBGL_lose_context')?.loseContext()
 try{
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,src);gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
  const pos=gl.getAttribLocation(program,'pos')
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
  const loc=name=>gl.getUniformLocation(program,name)
  const uniforms=['age','wind','phase','spread','stage'].map(loc)
  gl.uniform1i(loc('sourceA'),0);gl.uniform1i(loc('sourceB'),1)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
  const tex=images.map(img=>{
   const t=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,t)
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
   return t
  })
  if(gl.getError())throw Error('texture upload')
  return {release,draw(ctx,i,j,...values){
   if(gl.isContextLost())return false
   for(const [unit,index] of [i,j].entries()){
    gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex[index])
   }
   uniforms.forEach((u,k)=>gl.uniform1f(u,values[k]))
   gl.drawArrays(gl.TRIANGLES,0,3)
   if(gl.getError())return false
   ctx.drawImage(canvas,...area)
   return true
  }}
 }catch(error){console.warn('VOL.01 Canvas fallback',error);release()}
}



