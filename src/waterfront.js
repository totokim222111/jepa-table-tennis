import * as T from 'three'

// Vertex-lit batches. Highlights, edge darkening and light from the
// underside of the handrail are baked when the scene is constructed.
const V=(x,y,z)=>new T.Vector3(x,y,z)
function build(parent,draw){
 const points=[],colors=[],shade=new T.Color()
 const quad=(a,b,c,d,color,k=1,base=k,right=k,far=base)=>{
  shade.setHex(color)
  for(const p of [a,b,c,a,c,d]){
   const f=p===a?k:p===b?right:p===c?far:base
   points.push(p.x,p.y,p.z);colors.push(shade.r*f,shade.g*f,shade.b*f)
  }
 }
 const beam=(start,end,width,depth,color,hot=false)=>{
  const a=V(...start),b=V(...end),axis=b.clone().sub(a).normalize()
  const u=axis.clone().cross(Math.abs(axis.z)>.95?V(1,0,0):V(0,0,1)).normalize()
  const v=axis.clone().cross(u).normalize()
  const corner=(p,i,j)=>p.clone().addScaledVector(u,width*i/2).addScaledVector(v,depth*j/2)
  const corners=p=>[corner(p,1,1),corner(p,-1,1),corner(p,-1,-1),corner(p,1,-1)]
  const lo=corners(a),hi=corners(b)
  for(let j=0;j<4;j++){
   const k=(j+1)%4,f=hot?1:[.57,.84,.42,.69][j]
   quad(lo[j],lo[k],hi[k],hi[j],color,f*(hot||Math.abs(axis.y)<.06?1:.5),f)
  }
  quad(...lo,color,.39);quad(...hi,color,1.2)
 }
 const box=(x,y,z,w,h,d,c,lit=false)=>beam([x,y-h/2,z],[x,y+h/2,z],w,d,c,lit)
 draw({box,beam,quad,count:()=>points.length/3})
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}))
 parent.add(m)
 return m
}

function terrace({box,beam,quad},snow){
 const enamel=snow?0x86452c:0x264172,trim=snow?0xffb86c:0x4aeaff
 const dark=snow?0x432237:0x101636,steel=snow?0xcf8053:0x8395bc
 const beamColor=snow?0xb55f3a:0x204060
 const flake=0xf5fbff
 for(const s of [-1,1]){
  // A perimeter that still lets you see down to the water.
  for(let dir=0;dir<2;dir++){
   const rail=(x,y,z,w,h,d,c,l)=>dir?box(s*z,y,x,d,h,w,c,l):box(x,y,s*z,w,h,d,c,l)
   rail(0,.072,5.41,11,.144,.22,dark)
   rail(0,.145,5.41,11,.029,.17,steel)
   rail(0,.16,5.37,11,.016,.09,trim,true)
   rail(0,.672,5.41,11,.081,.12,enamel)
   rail(0,.717,5.41,11,.016,.119,snow?flake:0x9acbff,true)
   for(let j=-3;j<=3;j++){
    const x=j*1.8
    rail(x,.401,5.41,.069,.67,.087,steel)
    rail(x,.207,5.41,.13,.113,.141,dark)
    rail(x,.611,5.41,.108,.087,.101,dark)
    if(j&&Math.abs(j)!==3){
     rail(x,.802,5.41,.155,.204,.14,dark)
     rail(x,.835,5.41,.14,.103,.155,snow?0xffda91:0x63eaff,true)
     rail(x,.912,5.41,.214,.045,.197,steel)
     if(snow)rail(x,.952,5.41,.215,.056,.212,flake)
    }
   }
   if(snow)for(let j=-14;j<=14;j++)rail(j*.36,.39,5.41,.053,.545,.065,beamColor)
   else rail(0,.385,5.41,10.8,.012,.028,0x5e87b9)
   // Dark contact bands where deck and posts meet.
   rail(0,.006,5.21,11,.004,.2,dark)
   rail(0,.005,4.99,10,.004,.023,trim,true)
  }
  // Four deep corner trusses, with an open view above the playing area.
  for(const j of [-1,1]){
   const x=s*4.91,z=j*3.15
   box(x,2.357,z,.255,4.715,.26,beamColor)
   box(x,.38,z,.34,.724,.36,dark)
   box(x,.073,z,.55,.14,.54,steel)
   box(x,.025,z,.72,.05,.66,dark)
   for(const y of [.66,.76,2.94,3.12,3.89,4.22])box(x,y,z,.317,.063,.295,steel)
   box(x-s*.126,1.801,z,.021,1.935,.056,trim,true)
   beam([x,3.09,z],[x-s*1.12,4.41,z],.163,.17,enamel)
   beam([x,3.09,z],[x,4.41,z-j*1.2],.153,.15,enamel)
  }
  box(0,4.51,s*3.15,10.41,.286,.341,beamColor)
  box(0,4.38,s*2.98,9.82,.052,.045,trim,true)
  box(s*4.91,4.52,0,.349,.287,10.2,beamColor)
  box(s*4.74,4.403,0,.05,.048,9.7,trim,true)
  for(let i=-5;i<=5;i++){
   const z=.814*i
   box(s*4.23,4.55,z,1.61,.175,.153,steel)
   box(s*4.23,4.43,z,1.21,.044,.061,snow?0xffdaa0:0x9bdeff,true)
  }
  box(s*4.93,4.716,0,3.33,.163,10.32,dark)
  if(snow)box(s*4.93,4.87,0,3.41,.166,10.36,flake)
  // Pools of light along the apron, out of the playing lane.
  for(const j of [-1,1]){
   const x=3.45*s,z=j*3.92
   for(const offset of [0,.049,.098])box(x+s*offset,.013,z,.022,.005,1.45,offset?steel:trim,true)
  }
 }
 box(-1.54,3.28,-1.63,1.05,.114,.16,steel)
 for(const x of [-2.002,-1.077])beam([x,3.29,-1.63],[x,4.55,-1.63],.047,.05,enamel)
 box(0,4.63,-1.63,9.7,.167,.22,beamColor)
 // Edge lighting and high cross-members supporting the score display.
 box(0,4.535,-1.63,7.12,.015,.075,trim,true)
}

function bridge({box,beam}){
 const z=-19,cable=0x84cdff
 // The access road turns away to meet the far shore. Keep the middle of
 // the skyline dark and clear even at a seated player's eye height.
 for(const side of [-1,1]){
  const offset=z+side*.42
  for(const x of [10.5,23.5]){
   box(x,1.66,offset,.45,6.43,.35,0x354893)
   box(x,-.45,offset,.69,1.93,.6,0x182255)
   box(x,3.14,offset+.18,.155,3.49,.028,0x388aff,true)
   box(x,4.99,offset,.16,.16,.2,0xff386a,true)
   if(side===1)for(const h of [1.72,2.32,3.62,4.6])box(x,h,z,.26,.14,.95,0x4c7bb3)
  }
  box(18,.622,offset,28,.159,.07,0x213473)
  box(18,.665,offset+.037,28,.022,.033,0xffc791,true)
  for(let i=-12;i<37;i++){
   const x=10.5+i*.52
   const height=x=>x<10.5?4.8-(10.5-x)*.644:x>23.5?4.8-(x-23.5)*.644:1.36+3.44*((x-17)/6.5)**2
   beam([x,height(x),offset],[x+.52,height(x+.52),offset],.043,.044,cable,true)
   if(i%2===0)box(x,(height(x)+.69)*.5,offset,.025,height(x)-.69,.028,0x578edc,true)
   box(x,.74,offset,.062,.063,.06,0xffde93,true)
  }
 }
 box(18,.51,z,28,.17,1.12,0x263465)
 beam([4.36,.51,-18.77],[3,.51,-36],.17,1.12,0x263465)
 for(const x of [4.18,17,29])box(x,-.56,z,.348,2.07,.74,0x1f2852)
 for(const d of [25,31])box(4.36-(d-19)*.08,-.56,-d,.69,2.07,.34,0x1f2852)
}
function wheel({beam,box,count},mounts){
 const p=(t,r,z=0)=>[Math.cos(t)*r,Math.sin(t)*r,z]
 for(let i=0;i<64;i++){
  const t=i*Math.PI/32,next=t+Math.PI/32
  const hue=[0xff67ac,0xff8885,0xffea9e,0x91e9ff,0x51b1ff,0xc588ff][i*6/64|0]
  for(const radius of [2.65,2.33,1.3])beam(p(t,radius),p(next,radius),.041,.058,hue,true)
  if(i%2===0){
   beam(p(t,.13),p(t,2.65),.024,.023,hue,true)
   const [x,y]=p(t,2.72)
   const start=count()
   box(x,y,0,.235,.222,.257,0x85577f)
   box(x,y,.14,.175,.134,.018,0xffdf9a,true)
   box(x,y+.123,0,.272,.05,.29,hue,true)
   mounts.push({x,y,start,end:count()})
  }
 }
}
// Each venue has two moving objects. Upload only their transforms instead
// of streaming vertices or issuing one draw per car, cabin or wheel spoke.
function vehicles(parent,first,second){
 const mounts=[],pivots=[new T.Object3D(),new T.Object3D()]
 let split
 const batch=build(parent,k=>{
  first(k,mounts)
  split=k.count()
  second(k)
 })
 const pos=batch.geometry.getAttribute('position'),local=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 for(let k=split;k<pos.count;k++)local.setZ(k,1)
 // Cabins stay upright while their suspension points follow the wheel.
 for(const {x,y,start,end} of mounts){
  for(let k=start;k<end;k++)local.setXY(k,pos.getX(k)-x,pos.getY(k)-y)
 }
 batch.geometry.setAttribute('cabin',local)
 batch.frustumCulled=false
 batch.material.onBeforeCompile=shader=>{
  shader.uniforms.frames={value:pivots.map(o=>o.matrix)}
  shader.vertexShader='attribute vec3 cabin;uniform mat4 frames[2];\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 center=vec3(cabin.xy,0.);
   vec3 transformed=(frames[int(cabin.z)]*vec4(position-center,1.)).xyz+center;`)
 }
 return pivots
}
function ferry({box}){
 box(0,.16,0,3.83,.34,.84,0x13264a)
 box(0,.35,0,3.74,.056,.86,0xff995f,true)
 for(let j=0;j<2;j++){
  const y=.53+j*.334,w=3.24-j*.63
  box(-.15,y,0,w,.32,.73,0x7197b7);box(-.15,y+.177,0,w+.2,.048,.812,0xe1ddcb)
  for(let i=0;i<12-j*2;i++)for(const s of [-1,1])box(i*.24-w*.5+.16,y,s*.37,.169,.151,.013,i%3?0xe2c588:0xff9761,true)
 }
 box(-.35,1.3,0,.046,.667,.042,0xc78685);box(-.35,1.65,0,.075,.056,.064,0xff5066,true)
}
function chalet({box,beam,quad},x,z,k){
 const wall=x<0?0x6d5063:0x945445,snow=0xfff6e9,brown=0x502746,light=x<0?0xfea95f:0xffca77
 const b=(a,y,t,w,h,d,c,l)=>box(x+a*k,y*k-.83,z+t*k,w*k,h*k,d*k,c,l)
 const pos=(a,y,t)=>V(x+a*k,y*k-.83,z+t*k)
 b(0,1.27,0,4.52,3.14,3.46,wall)
 for(let i=0;i<17;i++){
  const y=.08+i*.169
  b(0,y,0,4.56,.023,3.49,i%3?0x673446:0xc4693f)
 }
 for(const s of [-1,1]){
  b(0,2.62,s*1.739,4.73,.097,.104,brown)
  b(0,1.79,s*1.92,4.71,.139,.47,brown)
  b(0,2.062,s*2.12,4.79,.092,.086,snow)
  for(let i=-9;i<=9;i++)b(i*.243,1.94,s*2.12,.049,.185,.039,brown)
  b(0,3.11,s*1.76,.53,.47,.084,brown)
  b(0,3.11,s*1.81,.327,.313,.031,light,true)
  b(0,3.11,s*1.84,.041,.343,.039,brown)
  for(const dir of [-1,1])b(dir*2.192,1.26,s*1.731,.14,2.7,.165,brown)
  const t=s*1.739
  quad(pos(0,3.89,t),pos(2.29,2.69,t),pos(-2.29,2.69,t),pos(0,3.89,t),wall)
 }
 for(const side of [-1,1]){
  const e=side*2.61
  for(const [y,c] of [[3.81,0xbb6241],[3.93,brown],[4.09,snow]]){
   const a=pos(0,y,0),d=pos(e,y-1.38,0)
   beam(a.toArray(),d.toArray(),.155*k,(c===snow?4.36:4.21)*k,c,c===snow)
  }
  for(const s of [-1,1]){
   const t=s*1.739
   for(const [a,y] of [[.55,2.2],[1.51,2.2],[1.51,1.1],[.55,1.1]]){
    b(a*side,y,t,.616,.629,.095,brown)
    b(a*side,y,t*1.034,.46,.495,.047,light,true)
    b(a*side,y,t*1.05,.039,.54,.044,brown)
    b(a*side,y,t*1.05,.464,.041,.044,brown)
   }
  }
  for(let j=0;j<5;j++){
   b(2.27*side,1.28,j*.63-1.26,.08,1.45,.46,brown)
   b(2.32*side,1.28,j*.63-1.26,.044,1.21,.349,j===1?0x6c4945:light,true)
   b(2.349*side,1.42,j*.63-1.26,.035,.059,.39,brown)
   b(2.349*side,1.27,j*.63-1.26,.032,1.28,.045,brown)
  }
 }
 b(-1.3,3.48,-.47,.392,1.44,.374,0x665366);b(-1.3,4.21,-.47,.52,.112,.51,snow)
}
const liftY=x=>4.14+x*.036+.0021*x*x
function cableCar({box,beam}){
 const red=0xff4939,rim=0x381937
 box(0,-.23,0,.065,.47,.081,0x313b51)
 box(0,-.03,0,.41,.075,.105,0x172340)
 box(0,-.487,0,1.02,.125,.755,rim)
 box(0,-.424,0,1.012,.046,.763,0xf5faff)
 box(0,-.81,0,.912,.542,.69,0x28557c)
 box(0,-1.213,0,.962,.31,.724,red,true)
 box(0,-1.38,0,.875,.067,.632,rim)
 for(const s of [-1,1]){
  box(0,-1.124,.367*s,.959,.046,.012,0xffeaaf,true)
  for(let j=-1;j<=1;j++)box(j*.436,-.812,.337*s,.05,.539,.054,rim)
  beam([-.38,-.967,s*.352],[-.082,-.577,s*.352],.035,.019,0xb6e5fb,true)
 }
}
function woods({quad,box},shadow){
 let seed=541
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Snow caps follow the branches, with small gaps between their tips.
 for(let i=0;i<40;i++){
  const a=(i+rand())*Math.PI*2/40
  if(Math.cos(a)>.642)continue
  const r=10+rand()*9,x=Math.sin(a)*r,z=-Math.cos(a)*r,h=3+rand()*4.1
  shadow.push([x,z,1.68,1.38])
  box(x,-1,z,.19,3.4,.185,0x3c2530)
  for(let j=0;j<15;j++){
   const y=-.96+h*(.27+j*.051),rad=h*(1-.057*j)*.187
   const point=(i,height,width)=>V(x+rad*width*Math.sin(i),y+height*h,z+rad*width*Math.cos(i))
   for(let n=0;n<9;n++){
    const l=(n+j*.37)*Math.PI*2/9,mid=l+.35,r=l+.7
    const tip=.81+rand()*.33,level=(.57+rand()*.74)*(-.145+j*.006)
    const top=point(mid,.065,.05)
    quad(top,point(l,level+.034,.67),point(mid,level,tip),point(r,level+.033,.76),0x194963,.89,.42)
    if(rand()<.82)quad(top,point(l+.09,level+.053,.64),point(mid,level+.019,tip*.96),point(r-.14,level+.052,.68),Math.sin(mid)<0?0xfff4e8:0xc8ecff,.33+rand()*.35,.77+rand()*.31)
   }
  }
 }
}
// A snow bank, tracks and blue contact shadows under the chalets. This
// surface is part of the static village batch, including the shadow colors.
function snowfield({quad},shadow){
 const rows=[]
 for(let j=0;j<=48;j++){
  const row=[],z=j-24
  for(let i=0;i<=48;i++){
   const x=i-24
   const edge=Math.min(1,Math.max(0,(Math.hypot(x,z)-8)/13))
   const y=-.93+edge*(.4+.37*Math.sin(x*.51+z*.23)+.31*Math.sin(z*.83)+.12*Math.cos(x*1.5+z*.9))
   const d=Math.abs(Math.hypot(x,z)-8.8-.6*Math.sin(z*.92))
   const shade=shadow.reduce((k,[cx,cz,w,h])=>Math.min(k,1-.66*Math.exp(-(((x-cx)/w)**2+((z-cz)/h)**2))),1)
   const lit=(.84+.09*Math.sin(.72*x-.25*z)+.04*Math.cos(2.21*z+x*1.23))*(d<.78?.71:1)
   row.push({p:V(x,y,z),value:shade*lit})
  }
  rows.push(row)
 }
 for(let j=0;j<48;j++)for(let i=0;i<48;i++){
  const [a,b]=[rows[j][i],rows[j][i+1]],c=rows[j+1][i+1],d=rows[j+1][i]
  quad(a.p,b.p,c.p,d.p,0xb5d4f2,a.value,d.value,b.value,c.value)
 }
}
function alpine(parent){
 const cars=vehicles(parent,cableCar,cableCar)
 const flakes=[],vel=[]
 for(let i=0;i<220;i++){
  const phi=i*2.39996,r=9+3*Math.cos(i*.61)
  if(Math.cos(phi)>.873)continue
  flakes.push(r*Math.sin(phi),i*2.784%7,-r*Math.cos(phi))
  vel.push(.26+.13*Math.sin(i*.233))
 }
 const g=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(flakes,3)
 g.setAttribute('position',pos)
 const snow=new T.Points(g,new T.PointsMaterial({color:0xeafaff,transparent:true,depthWrite:false,opacity:.67,size:.047}))
 parent.add(snow)
 return t=>{
  for(let i=0;i<cars.length;i++){
   const car=cars[i],phase=(t*.46+(i?59.6:21.44))%68
   const x=phase<34?phase-17:51-phase
   car.position.set(x,liftY(x),phase<34?-13.5:-12.72)
   car.rotation.z=.039*Math.sin(t*1.25+i)
   car.updateMatrix()
  }
  for(let i=0;i<vel.length;i++){
   pos.setX(i,flakes[i*3]+.49*Math.sin(t*.69+i*4))
   pos.setY(i,6.13-((flakes[i*3+1]+vel[i]*t)%7))
  }
  pos.needsUpdate=true
 }
}
function lamps(parent,snow){
 const pixels=new Uint8Array(64*64*4)
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const r=Math.hypot(x-31.5,y-31.5)/32
  pixels.set([255,255,255,Math.round(255*Math.max(0,1-r)**3)],(x+y*64)*4)
 }
 const map=new T.DataTexture(pixels,64,64)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const xyz=[],rgb=[],c=new T.Color()
 function dot(x,y,z,color,k=1){
  c.setHex(color)
  xyz.push(x,y,z);rgb.push(c.r*k,c.g*k,c.b*k)
 }
 const light=snow?0xff9d35:0x41c8ff
 for(const s of [-1,1])for(const x of [-3.6,-1.8,1.8,3.6]){
  dot(x,.835,5.28*s,light)
  dot(5.28*s,.835,x,light)
 }
 if(!snow){
  for(const x of [10.5,23.5])dot(x,4.99,-18.38,0xff2444,2)
  dot(-10.15,1.68,-13.72,0xffce9b,1.8)
  for(let j=4;j<30;j+=1.04)dot(j,.74,-18.48,0xffce82,.64)
 }else{
  for(const [x,z,k] of chalets){
   for(const side of [-1,1])for(const j of [-1.5,-.55,.55,1.5])dot(x+j*k,2.2*k-.83,z+1.96*k*side,0xff9842,.71)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 parent.add(new T.Points(g,new T.PointsMaterial({map,transparent:true,opacity:.64,size:2.34,vertexColors:true,depthWrite:false,blending:T.AdditiveBlending})))
}
const chalets=[[9.16,-12.35,.81],[-10.35,-14.55,.788],[13.4,-2,.92],[-4.52,10,1.33],[5.89,12,1.04]]
export function promenade(parent,snow){
 lamps(parent,snow)
 build(parent,k=>{
  terrace(k,snow)
  if(snow){
   const shadow=[]
   woods(k,shadow)
   for(const [x,z,size] of chalets){
    chalet(k,x,z,size)
    shadow.push([x,z,3.18*size,2.88*size])
   }
   snowfield(k,shadow)
   for(const z of [-13.5,-12.72])for(let x=-17;x<17;x+=2)k.beam([x,liftY(x),z],[x+2,liftY(x+2),z],.027,.027,0x2a324a)
   for(const x of [-17,17]){
    const y=liftY(x)
    k.box(x,y/2-1,-13.11,.31,y+2,.38,0x384866)
    // Hide the change from outbound to inbound cable inside the station.
    k.box(x,y-.91,-13.11,2.86,2.14,2.68,0x4d303a)
    k.box(x,y+.28,-13.11,3.19,.29,2.94,0xf4faff,true)
    k.box(x,y-.57,-11.74,2.9,.54,.081,0xffc476,true)
    for(let j=-2;j<=2;j++)k.box(x+j*.62,y-.57,-11.67,.079,.59,.095,0x502538)
   }
  }else{
   bridge(k)
   for(const s of [-1,1])k.beam([-10.15+1.6*s,-1.5,-14.05],[-10.15,1.68,-14.05],.21,.25,0x8272bb)
  }
 })
 if(snow)return alpine(parent)
 const [ride,boat]=vehicles(parent,wheel,ferry)
 ride.position.set(-10.15,1.68,-14)
 return t=>{
  ride.rotation.z=t*.041
  ride.updateMatrix()
  const a=.539+t*.035
  boat.position.set(12.6*Math.sin(a),-1.47+.034*Math.sin(t*1.8),-16.73*Math.cos(a))
  boat.rotation.y=-Math.atan2(16.73*Math.sin(a),12.6*Math.cos(a))
  boat.rotation.z=.009*Math.sin(t*1.37)
  boat.updateMatrix()
 }
}
