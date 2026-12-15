import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {landscapes} from './scenery.js'
import {landscapes as classic} from './classic-scenery.js'
import {cats} from './cats.js'
import {standard,batScale} from './dimensions.js'
export function canvas(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 if(fn)fn(c.getContext('2d'),w,h)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
export const basic=(color,opt={})=>new T.MeshBasicMaterial({color,...opt})
let env
function paint(color,roughness=.65,metalness=.06,opt={}){
 return new T.MeshStandardMaterial({color,metalness,roughness,envMap:env,envMapIntensity:.43,...opt})
}
export function mesh(parent,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m
}
function block(parent,m,x,y,z,w,h,d,bevel=0){
 return mesh(parent,bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function plane(parent,m,x,y,z,w,h,rx=0,ry=0){
 const o=mesh(parent,new T.PlaneGeometry(w,h),m,x,y,z)
 o.rotation.set(rx,ry,0);return o
}
function merge(from,to,tableStart=Infinity,hall=null,ranges=[]){
 const adjustable=[]
 let index=0
 const mats=new Map(),solid=new T.MeshBasicMaterial({vertexColors:true})
 for(const o of hall?from.children.concat(hall.children):from.children){
  o.updateMatrix()
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
  geo.applyMatrix4(o.matrix)
  if(o.material.isMeshBasicMaterial&&!o.material.map&&!o.material.transparent){
   const c=new Float32Array(geo.attributes.position.count*3)
   for(let j=0;j<c.length;j+=3)o.material.color.toArray(c,j)
   geo.setAttribute('color',new T.BufferAttribute(c,3))
   o.material=solid
  }
  if(!mats.has(o.material))mats.set(o.material,[])
  if(index>=from.children.length)geo.userData.roof=true
  else if(index>=tableStart)geo.userData.table=true
  index++
  mats.get(o.material).push(geo)
 }
 for(const [m,gs] of mats){
  const geometry=mergeGeometries(gs)
  const batch=mesh(to,geometry,m)
  // Shared surfaces, adjustable table, then rooftop-only architecture.
  // Switching courts changes the draw range without splitting materials.
  const roof=gs.findIndex(part=>part.userData.roof)
  const end=roof<0?geometry.attributes.position.count:gs.slice(0,roof).reduce((n,g)=>n+g.attributes.position.count,0)
  if(roof>=0)ranges.push({batch,end})
  const first=gs.findIndex(part=>part.userData.table)
  if(first<0)continue
  // Keep the roof outside the mutable range when changing the table scale.
  const offset=gs.slice(0,first).reduce((n,g)=>n+g.attributes.position.array.length,0)
  adjustable.push({geometry,offset,base:geometry.attributes.position.array.slice(offset,end*3)})
 }
 return ({scale,dy})=>{
  for(const {geometry,base,offset} of adjustable){
   const attr=geometry.attributes.position
   for(let i=0;i<base.length;i+=3){
    const y=base[i+1],j=offset+i
    attr.array[j]=base[i]*scale
    attr.array[j+1]=y+dy*Math.min(1,y/.61)
    attr.array[j+2]=base[i+2]*scale
   }
   attr.needsUpdate=true;geometry.computeBoundingSphere()
   if(geometry.boundingBox)geometry.computeBoundingBox()
  }
 }
}
function reflection(renderer){
 const stage=new T.Scene()
 stage.background=new T.Color(.038,.045,.061)
 for(const [x,y,z,w,h,r,g,b] of [[0,4,1,8,1,3.4,3.6,4.2],[-4,1,1,3,3,3.9,2.7,1.57],[4,1,-2,4,3,.7,1.1,2],[0,1,-5,7,1,3,1.32,.78],[0,0,5,4,3,1,1.4,2]]){
  plane(stage,basic(new T.Color(r,g,b)),x,y,z,w,h).lookAt(0,0,0)
 }
 const pm=new T.PMREMGenerator(renderer),out=pm.fromScene(stage,.006,.1,25,{size:128})
 pm.dispose();return out.texture
}
export function paddle(){
 const p=new T.Group(),root=new T.Group()
 const rubber=paint(0xffffff,.56,.01,{vertexColors:true})
 const timber=paint(0xffffff,.43,.07,{vertexColors:true})
 const pips={value:new T.Vector2()}
 rubber.onBeforeCompile=shader=>{
  shader.uniforms.pimpleType=pips
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 pimpleType;').replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 xy=vUv*49.;
   float type=vColor.r>vColor.b?pimpleType.x:pimpleType.y;
   float r=length(fract(xy)-.5);
   float emboss=1.-smoothstep(.26,.42,r);
   float fade=1.-smoothstep(.28,.73,fwidth(xy.x)+fwidth(xy.y));
   diffuseColor.rgb*=1.+mix(.038,.32,type)*fade*(emboss-.5);
  `)
 }
 // Surface grain is local to the two rubber sheets. The same bat is used in VR and flatscreen.
 rubber.defines={USE_UV:''}
 root.setSheets=(a,b)=>pips.value.set(a===3||a===4?1:0,b===3||b===4?1:0)
 function tint(part,c,mat=timber){
  const colors=new Float32Array(part.geometry.attributes.position.count*3),col=new T.Color(c)
  for(let i=0;i<colors.length;i+=3)col.toArray(colors,i)
  part.geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  part.material=mat;return part
 }
 const disk=(r,d,z,c,mat)=>{
  const o=tint(mesh(p,new T.CylinderGeometry(r,r,d,56),mat,0,0,z),c,mat)
  o.rotation.x=Math.PI/2;o.scale.z=1.08
 }
 disk(.075,.006,0,0xffd496,timber)
 for(const s of [-1,1]){
  disk(.0752,.00065,s*.0019,0x69311e,timber)
  disk(.0749,.0017,s*.00385,s<0?0xff9a38:0xc09662,timber)
  disk(.0747,.0021,s*.00575,s<0?0xf7142b:0x121522,rubber)
 }
 const ridge=(c,x,y,z,w,h,d,b=0)=>tint(block(p,timber,x,y,z,w,h,d,b),c)
 ridge(0xe1a667,0,-.114,0,.029,.117,.023,.004)
 for(const s of [-1,1]){
  ridge(0x173051,0,-.116,s*.011,.017,.109,.0028,.001)
  ridge(0xe6ca86,0,-.133,s*.0124,.002,.071,.0008)
  for(const k of [-1,1]){
   const wing=ridge(0xb36c3c,.013*k,-.146,s*.0049,.006,.054,.012,.002)
   wing.rotation.z=k*.09
  }
 }
 ridge(0x13233e,0,-.171,0,.036,.008,.026,.002)
 ridge(0xfca130,0,-.166,0,.035,.002,.025,.0005)
 const mark=canvas(512,104,g=>{
  g.fillStyle='#ffddaa';g.font='italic 900 52px Arial';g.fillText('JEPA TABLE TENNIS',92,55,361)
  g.fillRect(94,68,313,3)
  g.fillStyle='#ffefce';g.font='bold 20px Arial';g.fillText('SS  /  COMPETITION        40+',111,96)
  for(let i=0;i<3;i++)g.fillRect(40+14*i,22,8,39)
 })
 const ink=basic(0xffffff,{map:mark,alphaTest:.34})
 for(const side of [-1,1])plane(p,ink,0,-.039,.00698*side,.08,.016,0,side<0?Math.PI:0)
 merge(p,root);return root
}
const down=-Math.PI/2
export function world(scene,renderer,flat){
 let seed=18
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 env=flat?null:reflection(renderer)
 scene.add(new T.HemisphereLight(0xfff7ff,0xadabc8,1.69))
 const key=new T.DirectionalLight(0xffeed9,2.17);key.position.set(-4,7,3);scene.add(key)
 const rim=new T.DirectionalLight(0xff9964,1.48);rim.position.set(-5,2,-6);scene.add(rim)
 const core=new T.Group(),hall=new T.Group(),classicMode=new URLSearchParams(location.search).get('sky')==='old'
 let geo=core
 const box=(...a)=>block(geo,...a)
 const navy=paint(0x10213a,.37,.28),steel=paint(0xb7c1d7,.3,.91),blue=paint(0x1746a5,.55),amber=basic(0xffc246),lamp=basic(0xfff9db),led=basic(0x68deff)
 const original=new T.Group()
 scene.add(original)
 scene.background=new T.Color(0x8baee2)
 if(!flat){
 const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:`
 varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
 varying vec3 v;void main(){vec3 d=normalize(v);float t=smoothstep(.015,.34,d.y);
 vec3 c=mix(vec3(1.,.338,.13),vec3(.029,.105,.53),t);
 c+=vec3(.196,.04,.1)*smoothstep(.04,.18,d.y)*(1.-smoothstep(.18,.33,d.y));
 float cloud=sin(39.*d.y+1.3*sin(6.*d.x+4.*d.z))+0.52*sin(135.*d.y+2.1*sin(17.*d.x)+cos(d.z*9.));
 cloud+=.13*sin(d.y*432.+3.*sin(32.*d.x+17.*d.z));
 c+=vec3(.34,.12,.045)*smoothstep(.83,1.1,cloud)*smoothstep(.02,.16,d.y);
 c+=vec3(.8,.53,.28)*pow(max(dot(d,normalize(vec3(-.575,.177,-1.))),0.),26.);
 float haze=.5+.5*sin(d.y*173.+3.*sin(8.*d.x)+sin(d.x*22.+d.z*9.));
 c+=.085*vec3(1.,.72,.66)*smoothstep(.4,.99,haze)*smoothstep(.62,1.,sin(13.*d.x+4.*d.z+37.*d.y));
 c+=vec3(1.,.98,.71)*(1.-smoothstep(.031,.033,length(d-normalize(vec3(-.575,.177,-1.)))));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 mesh(original,new T.SphereGeometry(68,48,18),sky)
 for(let i=0;i<2;i++){
  const map=new T.TextureLoader().load('/bay'+i+'.webp');map.colorSpace=T.SRGBColorSpace
  const r=i?26:45
  const city=basic(0xffffff,{map,side:T.BackSide,alphaTest:.5})
  if(i)city.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float haze=0.21+0.09*smoothstep(.36,.64,vMapUv.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.147,.222),haze);
   `)
  }
  mesh(original,new T.CylinderGeometry(r,r,r*.52,128,1,true),city,0,i?.58:.53,0)
 }
 }
 const grain=canvas(1024,1024,(g,w,h)=>{
  g.fillStyle='#382c3a';g.fillRect(0,0,w,h)
  for(let y=0;y<h;y+=38){
   for(let x=-Math.floor(rand()*210);x<w;x+=257){
    g.fillStyle='hsl('+(17+rand()*7)+' 44% '+(47+rand()*13)+'%)';g.fillRect(x,y,256,37)
    for(let i=0;i<64;i++){g.fillStyle=rand()>.5?'#ffe6a01a':'#52202112';g.fillRect(x+rand()*129,y+rand()*36,rand()*120,.7)}
   }
  }
 })
 grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(4,4)
 const wood=paint(0xe6c1ab,.46,.08,{map:grain})
 plane(geo,wood,0,0,0,15,15,down)
 const floor=canvas(1024,1024,(g,w,h)=>{
  g.fillStyle='#234c80';g.fillRect(0,0,w,h)
  const glow=g.createRadialGradient(512,512,60,512,512,670);glow.addColorStop(0,'#247ac5');glow.addColorStop(.61,'#184591');glow.addColorStop(1,'#0a133b')
  g.fillStyle=glow;g.fillRect(0,0,w,h);g.strokeStyle='#74cbee';g.lineWidth=4;g.strokeRect(15,15,994,994)
  g.save();g.globalCompositeOperation='screen'
  for(let i=0;i<7;i++){
   const c=g.createLinearGradient(0,0,340,330)
   c.addColorStop(0,'#ff854a66');c.addColorStop(1,'#ff8d4300');g.fillStyle=c
   g.beginPath();g.moveTo(-830+i*247,0);g.lineTo(-615+i*247,0);g.lineTo(650+i*247,1024);g.lineTo(400+i*247,1024);g.fill()
  }
  g.restore()
  g.fillStyle='#8bdfff33';g.font='italic 1000 106px Arial';g.textAlign='center';g.fillText('JEPA TABLE TENNIS',512,152,905)
  g.translate(512,512);g.rotate(Math.PI);g.fillText('JEPA TABLE TENNIS',0,-360,905)
  for(let i=0;i<29000;i++){g.fillStyle='#e5fbff14';g.fillRect(rand()*1024-512,rand()*1024-512,1.6,1.6)}
 })
 const mat=paint(0xffffff,.68,0,{map:floor})
 plane(geo,mat,0,.004,0,5.7,8.6,down)
 const shadow=canvas(128,128,g=>{let c=g.createRadialGradient(64,64,1,64,64,64);c.addColorStop(0,'#000621ec');c.addColorStop(.52,'#0008257a');c.addColorStop(1,'#00031000');g.fillStyle=c;g.fillRect(0,0,128,128)})
 const shade=basic(0xffffff,{map:shadow,transparent:true,depthWrite:false,opacity:.77})
 plane(geo,shade,0,.007,0,3.65,5,down)
 const foot=new T.InstancedMesh(new T.PlaneGeometry(1,1),shade,3),oval=new T.Object3D()
 foot.frustumCulled=false;scene.add(foot)
 const contactPatch=(i,x,z,yaw,w,h)=>{
  oval.position.set(x,.009+i*.0005,z)
  oval.rotation.set(down,yaw,0,'YXZ');oval.scale.set(w,h,1)
  oval.updateMatrix();foot.setMatrixAt(i,oval.matrix)
 }
 if(!classicMode)geo=hall
 // Open training pavilion with a wraparound glass rail and roof trusses.
 const board=canvas(1024,192,(g,w,h)=>{
  g.fillStyle='#0b2051';g.fillRect(0,0,w,h)
  g.transform(1,0,-.24,1,0,0)
  for(let i=0;i<6;i++){g.fillStyle=i<3?'#ff693f':'#ffd940';g.fillRect(84+i*31,38,21,116)}
  g.fillStyle='#f2f8ff';g.font='italic 1000 104px Arial';g.fillText('JEPA TABLE TENNIS',315,134,612)
  g.fillStyle='#238ddd';g.fillRect(970,0,32,192)
 })
 const sponsor=basic(0xf3fbff,{map:board})
 const strip=canvas(1024,192,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#114473');grad.addColorStop(.18,'#142f5c');grad.addColorStop(1,'#0a1738');g.fillStyle=grad;g.fillRect(0,0,w,h)
  for(let y=4;y<h;y+=9)for(let x=0;x<w;x+=9){g.fillStyle='#37adff22';g.fillRect(x,y,4,4)}
  for(let i=0;i<22;i++){
   g.strokeStyle=i===21?'#fbb054':'#2876ad';g.lineWidth=i===21?5:2
   g.beginPath();g.moveTo(i*12-68,0);g.lineTo(i*12+32,96);g.lineTo(i*12-68,192);g.stroke()
   g.beginPath();g.moveTo(w-i*12+68,0);g.lineTo(w-i*12-32,96);g.lineTo(w-i*12+68,192);g.stroke()
  }
  g.save();g.translate(511,92);g.transform(1,0,-.29,1,0,0)
  for(let i=0;i<5;i++){
   g.fillStyle=['#f6472d','#fc792d','#ffc334','#ffe564','#fff6b0'][i]
   g.fillRect(-88+i*37,-39,24,78)
  }
  g.restore()
  g.fillStyle='#79b7cd';g.fillRect(0,1,1024,5)
 })
 const ad=basic(0xffffff,{map:strip})
 const plain=navy
 const frame=paint(0x25527d,.32,.63)
 for(const s of [-1,1]){
  box(navy,0,3.87,6*s,12,.32,.22)
  box(amber,0,3.71,5.88*s,12,.038,.02)
  box(navy,0,.42,s*4.94,12,.83,.15)
  box(led,0,.854,s*4.94,12,.028,.17)
  for(let i=-1;i<2;i++)plane(geo,plain,i*3.96,.43,s*4.853,3.88,.73,0,s<0?0:Math.PI)
  for(const sign of [-1,1]){
   for(let i=0;i<6;i++){
    const x=sign*(2.14+.172*i)
    for(const y of [-1,1])box(i===0?amber:frame,x,.427+y*.124,s*4.823,i===0?.018:.043,.318,.018).rotation.z=sign*y*.66
   }
   box(frame,sign*2.981,.094,s*4.82,5.85,.032,.034)
   box(frame,sign*2.981,.761,s*4.82,5.85,.032,.034)
  }
  for(let i=-3;i<=3;i++){
   box(frame,i*1.98,.433,s*4.84,.042,.81,.035)
   box(steel,i*1.98,.91,s*4.88,.025,.18,.04)
   box(navy,i*1.98,1.025,s*4.89,1.982,.04,.04)
   box(steel,i*1.98,1.048,s*4.89,1.982,.009,.038)
  }
  for(let i=-2;i<=2;i++){
   for(const j of [-1,1]){
    box(frame,i*2.94+.39*j,3.44,s*5.91,.069,1.15,.081).rotation.z=-j*.78
   }
  }
  box(navy,s*5.9,.47,0,.2,.94,12)
  box(steel,s*5.9,1.35,0,.045,.06,12)
  box(navy,s*5.89,3.81,0,.25,.38,12)
  for(let i=-2;i<=2;i++){
   box(navy,i*2.94+(i===0?1.61:0),1.96,s*5.94,.13,3.92,.13)
   box(navy,s*5.93,1.96,i*2.95,.13,3.92,.13)
   box(steel,i*2.94+.065+(i===0?1.61:0),2.4,s*5.93,.025,2.64,.13)
   box(amber,s*5.81,2.17,i*2.95,.05,1.56,.052)
  }
  for(let i=-1;i<2;i++){
   const x=s*3.88,z=i*2.87
   box(navy,x,.39,z,.1,.73,2.78)
   plane(geo,i===0?sponsor:ad,x-.054*s,.4,z,2.72,.52,0,-s*Math.PI/2)
   box(blue,x,.742,z,.12,.04,2.79)
   for(let j of [-1,1])box(steel,x,.044,z+1.22*j,.48,.06,.08)
  }
 }
 box(navy,0,4.32,0,12.6,.12,12.6)
 for(let z=-6;z<=6;z+=1.5){
  box(navy,0,4.08,z,12,.26,.12)
  box(steel,0,3.934,z,12,.04,.19)
  for(let x of [-3,0,3])box(lamp,x,3.91,z,2.63,.03,.125)
 }
 geo=core
 // Suspended score housing, side slats and markers use the stadium batches.
 function fixture(mat,x,y,z,w,h,d){
  box(mat,-1.46+x*Math.cos(.28)+z*Math.sin(.28),1.52+y,-1.56-x*Math.sin(.28)+z*Math.cos(.28),w,h,d).rotation.y=.28
 }
 fixture(navy,0,0,-.059,1.231,.606,.098)
 fixture(frame,0,0,-.022,1.204,.576,.035)
 for(const j of [-1,1]){
  fixture(amber,.54*j,.285,.002,.112,.007,.01)
  fixture(steel,.478*j,.998,-.063,.021,1.41,.032)
  fixture(navy,.493*j,.475,-.06,.045,.379,.052)
  fixture(led,.493*j,.424,-.031,.014,.171,.008)
  fixture(steel,0,.283*j,-.028,1.221,.013,.064)
  fixture(navy,.482*j,.742,-.061,.044,.024,.038)
 }
 if(!classicMode)geo=hall
 for(const side of [-1,1]){
  for(let k=-5;k<=5;k++){
   const x=.925*k
   box(navy,x,3.674,side*5.41,.765,.195,.155)
   box(lamp,x,3.65,side*5.315,.713,.122,.02)
   for(const j of [-1,1])box(navy,x+j*.118,3.65,side*5.295,.018,.13,.024)
  }
  for(let i=-2;i<=2;i++){
   const x=i*2.94+(i===0?1.61:0)
   box(navy,x,1.79,5.81*side,.195,2.99,.158)
   box(frame,x,2.58,5.71*side,.128,1.85,.062)
   box(amber,x,2.47,5.669*side,.048,1.45,.022)
   for(let j of [1.03,1.22,3.28,3.51])box(steel,x,j,5.812*side,.232,.045,.242)
   for(let j of [-1,1]){
    box(navy,x+.375*j,3.36,5.76*side,.079,1.12,.095).rotation.z=-j*.76
    box(led,x+.375*j,3.36,5.703*side,.018,1.0,.013).rotation.z=-j*.76
   }
  }
 }
 geo=core
 // Table top, line widths, net and legs share the collision frame.
 const tableStart=geo.children.length
 const top=canvas(1024,2048,(g,w,h)=>{
  const base=g.createRadialGradient(422,945,205,512,1024,1220)
  base.addColorStop(0,'#0862ad');base.addColorStop(.64,'#084b96');base.addColorStop(1,'#092e70')
  g.fillStyle=base;g.fillRect(0,0,w,h)
  // Soft light from the west windows and a broad overhead strip reflection.
  g.save();g.globalCompositeOperation='screen'
  g.transform(1,0,.42,1,0,0)
  const glaze=g.createLinearGradient(-450,0,80,0)
  glaze.addColorStop(0,'#ffae6c00');glaze.addColorStop(.43,'#ffae6c2a');glaze.addColorStop(1,'#ffcda200')
  g.fillStyle=glaze;g.fillRect(-450,0,540,h)
  g.restore()
  for(let i=0;i<42000;i++){g.fillStyle='#bbfaff0c';g.fillRect(rand()*w,rand()*h,2,2)}
  g.fillStyle='#eafaff';g.fillRect(0,0,13,h);g.fillRect(w-13,0,13,h);g.fillRect(0,0,w,15);g.fillRect(0,h-15,w,15);g.fillRect(511,0,2,h)
  const ao=g.createLinearGradient(0,965,0,1083);ao.addColorStop(0,'#00000000');ao.addColorStop(.5,'#00133278');ao.addColorStop(1,'#00000000')
  g.fillStyle=ao;g.fillRect(0,965,w,118)
 })
 box(navy,0,.738,0,1.525,.043,2.74,.002)
 plane(geo,paint(0xffffff,.61,.04,{map:top}),0,.76,0,1.525,2.74,down)
 for(const s of [-1,1]){
  box(blue,0,.69,s*1.341,1.515,.064,.05)
  box(led,0,.718,s*1.368,1.51,.006,.004)
  plane(geo,sponsor,0,.688,s*1.367,.312,.055,0,s>0?0:Math.PI)
  box(navy,s*.726,.664,0,.05,.075,2.67)
  box(steel,s*.522,.21,0,.032,.043,1.85)
  box(navy,s*.842,.81,0,.025,.226,.035,.002)
  box(steel,s*.796,.708,0,.128,.048,.046)
  box(amber,s*.843,.916,0,.03,.022,.04)
  for(const t of [-1,1]){
   box(navy,s*.542,.365,t*.93,.061,.69,.071,.003)
   box(steel,s*.542,.09,t*.93,.069,.12,.079)
   box(navy,s*.542,.035,t*.93,.14,.057,.155)
   plane(geo,shade,s*.542,.008,t*.93,.53,.51,down)
  }
 }
 for(let j of [-1,1]){
  box(steel,j*.84,.802,0,.039,.044,.043,.002)
  box(navy,j*.839,.676,0,.054,.051,.079,.003)
  box(blue,j*.845,.874,0,.039,.071,.043,.002)
  box(led,j*.845,.879,0,.041,.009,.045)
  box(steel,j*.845,.656,0,.016,.056,.016)
  box(navy,j*.845,.628,0,.057,.012,.018,.002)
  for(const k of [-1,1]){
   box(navy,j*.743,.696,k*1.342,.042,.086,.064,.005)
   box(amber,j*.729,.694,k*1.376,.013,.057,.007)
   box(steel,j*.421,.706,k*1.369,.534,.005,.004)
   for(let t=0;t<4;t++)box(k>0?amber:led,j*(.634+t*.019),.685,k*1.37,.012,.028,.006).rotation.z=-.35
  }
 }
 const net=canvas(1024,96,(g,w,h)=>{
  g.fillStyle='#051128'
  for(let x=0;x<w;x+=8)g.fillRect(x,0,2,h)
  for(let y=0;y<h;y+=8)g.fillRect(0,y,w,2)
  g.fillStyle='#10274a';g.fillRect(0,h-3,w,3)
  for(let i of [0,w-15]){
   g.fillRect(i,0,15,h);g.fillStyle='#e2f4ff'
   for(let y=9;y<h;y+=6)g.fillRect(i+2,y,1,3)
   g.fillStyle='#10274a'
  }
 })
 plane(geo,basic(0xf4fdff,{map:net,transparent:true,side:T.DoubleSide,depthWrite:false}),0,.833,0,1.68,.148)
 box(lamp,0,.906,0,1.685,.013,.008)
 const ranges=[],resizeTable=merge(geo,scene,tableStart,hall,ranges)
 let placed=standard
 // Trim the boards to the balcony edge on the two open-air courts.
 const boards=scene.children.find(o=>o.material===wood)
 const switchVenue=classicMode?classic(scene,original,key,rim,mat,navy):landscapes(scene,original,key,rim,mat,wood,renderer)
 const venue=i=>{
  if(switchVenue.available?.(i)===false)i=0
  for(const {batch,end} of ranges){
   batch.visible=i===0||end>0
   batch.geometry.setDrawRange(0,i===0?Infinity:end)
  }
  if(!classicMode)boards.scale.set(i===0?1:.733,1,i===0?1:.733)
  switchVenue(i)
 }
 venue.tick=switchVenue.tick;venue.ready=switchVenue.ready
 const pets=cats(scene,shade)
 const ball=mesh(scene,new T.SphereGeometry(.02,18,12),paint(0xffeee0,.42,0,{emissive:0x695648}))
 mesh(ball,new T.SphereGeometry(.0214,14,10),basic(0x923818,{side:T.BackSide}))
 const shadowBall=plane(scene,shade,0,.762,0,.06,.06,down)
 const target=mesh(scene,new T.RingGeometry(.185,.205,48),basic(0xffdc1d));target.rotation.x=down
 mesh(target,new T.RingGeometry(.058,.078,24),target.material)
 const fx=new T.Group();scene.add(fx)
 const bursts=mesh(fx,new T.RingGeometry(.89,1,24),basic(0xffda32,{side:T.DoubleSide,transparent:true,depthWrite:false}))
 const trail=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(24),3)),new T.LineBasicMaterial({color:0xffd362,transparent:true,opacity:.56}))
 trail.frustumCulled=false;scene.add(trail)
 // World-space height cue. It is never attached to the viewer or the camera.
 const cue=new T.Group()
 scene.add(cue);cue.visible=false
 const cueMat=basic(0xffdf32,{transparent:true,opacity:.93,side:T.DoubleSide,depthWrite:false})
 const line=mesh(cue,new T.BoxGeometry(.46,.005,.004),cueMat)
 const arrow=mesh(cue,new T.ConeGeometry(.013,.026,3),cueMat)
 const progress=mesh(cue,new T.RingGeometry(.049,.055,48,1,Math.PI/2,2*Math.PI),cueMat)
 const ghost=mesh(cue,new T.RingGeometry(.064,.067,48),cueMat)
 const player=paddle(),other=paddle();scene.add(player,other)
 let life=0
 const sparkGeo=new T.BufferGeometry()
 const sparks=new T.LineSegments(sparkGeo,new T.LineBasicMaterial({color:0xffe973,transparent:true,depthWrite:false}))
 const verts=[]
 for(let i=0;i<16;i++){
  const a=i*2.4,r=rand()+.55
  verts.push(Math.cos(a)*r*.48,Math.sin(a)*r*.48,0,Math.cos(a)*r,Math.sin(a)*r,.08)
 }
 sparkGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));fx.add(sparks)
 return {player,other,ball,foot,pets,venue,coach(g,hidden){
  const e=g.exercise
  cue.visible=!!(!hidden&&e?.guided&&g.phase!=='review'&&!e.hit&&g.phase!=='done'&&g.rally<=1)
  if(!cue.visible)return
  const down=e.lifted&&g.rally===1&&g.ball.p.z>.16
  const goalY=down?(g.desktop?.875:.91)+g.court.dy:e.height
  const goalZ=(down?(g.desktop?1.49:1.4):1.34)+g.court.dz
  const {p,v}=g.ball
  const aimX=p.x+v.x*Math.max(0,(goalZ-p.z)/Math.max(v.z,.5))
  cue.position.set(down?aimX:.115*g.s.hand,goalY,goalZ)
  line.visible=!down;ghost.visible=!down
  arrow.position.set(0,down?.115:-.112,0)
  arrow.rotation.z=down?Math.PI:0
  cueMat.color.setHex(down?0x65fff0:e.lifted||e.held>0?0x54ffd1:0xffdf32)
  progress.geometry.setDrawRange(0,down||e.lifted?288:Math.max(6,Math.floor(e.held*240)*6))
  cueMat.opacity=down?.58:e.lifted?.52:.93
 },impact(p,isMine){
  fx.position.copy(p);life=.15;bursts.material.color.setHex(isMine?0xffdb26:0x76e6ff)
 },update(g,dt,panel){
  venue.tick?.(dt)
  const court=g.court??standard,{H,W,L,top}=court
  if(placed!==court){
   if(placed.scale!==court.scale||placed.top!==top)resizeTable(court)
   placed=court
  }
  ball.position.copy(g.ball.p)
  ball.visible=!panel&&g.phase!=='break'&&!(g.phase==='ready'&&g.manual&&!g.server&&!g.hand.held)
  pets.update(g,dt,panel,ball)
  const {x,y,z}=g.ball.p
  shadowBall.visible=g.phase!=='break'&&ball.visible&&Math.abs(x)<W&&Math.abs(z)<L&&y>H-.02
  shadowBall.position.set(x,top+.002,z);shadowBall.scale.setScalar(1+Math.abs(y-H)*1.65)
  const f=panel?null:g.feet
  const home=panel?-1.82-court.dz:g.aiZ??-1.93
  contactPatch(0,panel?0:g.aiX,home+.055,.1,1.28,.72)
  for(let k=0;k<2;k++){
   const step=f?.[k],fade=step?1-.62*step.lift/.078:1
   contactPatch(1+k,step?.x??(k?.16:-.16),(step?.z??home)+.036,step?.yaw??0,.28*fade,.46*fade)
  }
  foot.instanceMatrix.needsUpdate=true
  const size=batScale(g.s)
  player.scale.set(size,size,1)
  player.setSheets(g.s.fh?.[0],g.s.bh?.[0])
  other.setSheets(g.s.player===1?3:1,g.s.player===2?4:0)
  target.visible=g.arc&&!panel;target.position.copy(g.target||g.ball.p);target.position.y=top+.003
  target.scale.setScalar(1+.045*Math.sin(g.clock*5))
  life-=dt;fx.visible=life>0&&!panel;sparks.visible=g.arc;sparks.material.opacity=life/.15;fx.scale.setScalar(.03+(.15-life)*.91);bursts.material.opacity=life/.15
  trail.visible=ball.visible&&g.arc&&g.phase==='play'
  const pos=trail.geometry.attributes.position
  for(let i=0;i<8;i++){const k=i*.0032;pos.setXYZ(i,x-g.ball.v.x*k,y-g.ball.v.y*k,z-g.ball.v.z*k)}
  pos.needsUpdate=true
 }}
}
