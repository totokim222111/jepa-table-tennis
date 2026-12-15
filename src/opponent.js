import {Matrix4,Vector3 as V,Quaternion as Q,Euler,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {standard} from './dimensions.js'
import {clamp,lerp} from './physics.js'
import {portrait,expression} from './expression.js'
import {fitSkirt} from './cloth.js'
import {sampleStroke} from './strokes.js'
import {styles} from './athlete.js'
import {cast} from './game.js'
// Red face coordinates. Palm faces the red side, index lies on the black side.
const handBasis=new Q().setFromRotationMatrix(new Matrix4().makeBasis(new V(-.70710678,.70710678,0),new V(0,0,-1),new V(-.70710678,-.70710678,0)))
const face=new Q().setFromAxisAngle(new V(0,1,0),Math.PI)
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
const v=()=>new V(),q=()=>new Q()
const a=v(),b=v(),el=v(),here=v(),there=v(),to=v(),pole=v(),axis=v(),q0=q(),q1=q(),q2=q(),e=new Euler()
function pos(o,out){return out.setFromMatrixPosition(o.matrixWorld)}
function turn(o,delta){
 const parent=o.parent.getWorldQuaternion(q1)
 o.quaternion.premultiply(q2.copy(parent).invert().multiply(delta).multiply(parent))
 o.updateMatrixWorld(true)
}
function aim(o,child,goal){
 pos(o,here);pos(child,there)
 turn(o,q0.setFromUnitVectors(there.sub(here).normalize(),to.copy(goal).sub(here).normalize()))
}
function chain(B,side,leg=false){
 const [base,mid,tip]= (leg?['UpperLeg','LowerLeg','Foot']:['UpperArm','LowerArm','Hand']).map(n=>B[side+'_'+n])
 const len1=pos(base,a).distanceTo(pos(mid,b)),len2=pos(mid,a).distanceTo(pos(tip,b))
 const rest=tip.getWorldQuaternion(q())
 return function(target,hx,hy,hz){
  pos(base,a);axis.subVectors(target,a)
  // A soft reach margin avoids the square-root elbow snap at full extension.
  const max=len1+len2,delta=max-axis.length(),zone=leg?0:.028
  const l=zone&&delta<zone?max-zone*Math.exp(Math.max(-2.8,delta/zone-1)):
    clamp(axis.length(),Math.abs(len1-len2)+.005,max-.0001)
  axis.normalize();pole.set(hx,hy,hz);pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const along=(len1*len1-len2*len2+l*l)/(2*l)
  el.copy(a).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,len1*len1-along*along)))
  to.copy(axis).multiplyScalar(l).add(a)
  const end=pole.copy(to)
  aim(base,mid,el);aim(mid,tip,end)
  if(leg){
   tip.quaternion.copy(tip.parent.getWorldQuaternion(q1).invert()).multiply(rest)
   tip.updateMatrixWorld(true)
  }
  return pos(tip,b)
 }
}
function destroy(root){
 const textures=new Set()
 root?.removeFromParent()
 root?.traverse(o=>{
  if(!o.isMesh)return
  o.geometry.dispose()
  for(const t of Object.values(o.material))if(t?.isTexture)textures.add(t)
  o.material.dispose();o.skeleton?.dispose()
 })
 textures.forEach(t=>t.dispose())
}
// Calibrate once from the actual finger joints. All targets below are in metres
// relative to the blade centre. Store local rotations so the entire grip stays rigid.
function shakehand(B){
 const hand=B.R_Hand,base=hand.getWorldQuaternion(q()).multiply(handBasis.clone().invert())
 const inv=base.clone().invert()
 const origin=pos(hand,v()),wrist=pos(B.R_Middle1,v()).sub(origin).applyQuaternion(inv).negate().add(new V(-.019,-.091,-.021))
 const local=p=>pos(p,v()).sub(origin).applyQuaternion(inv).add(wrist)
 const align=(bone,child,target)=>{
  const goal=target.sub(wrist).applyQuaternion(base).add(origin)
  if(child)aim(bone,child,goal)
  else{
   const dir=v().set(1,0,0).applyQuaternion(bone.getWorldQuaternion(q()))
   turn(bone,q0.setFromUnitVectors(dir,goal.sub(pos(bone,v())).normalize()))
  }
  bone.grip=bone.quaternion.clone()
 }
 for(const f of ['Middle','Ring','Little']){
  const one=B['R_'+f+1],two=B['R_'+f+2],three=B['R_'+f+3]
  const y=local(one).y
  align(one,two,new V(-.023,y,.012))
  align(two,three,new V(.004,y,.023))
  align(three,null,new V(.022,y,.015))
 }
 align(B.R_Index1,B.R_Index2,new V(-.034,-.061,-.014))
 align(B.R_Index2,B.R_Index3,new V(-.051,-.047,-.014))
 align(B.R_Index3,null,new V(-.062,-.039,-.014))
 align(B.R_Thumb1,B.R_Thumb2,new V(.027,-.092,.015))
 align(B.R_Thumb2,B.R_Thumb3,new V(.01,-.069,.018))
 align(B.R_Thumb3,null,new V(-.01,-.061,.014))
 return wrist
}
// Solve the authored rig in its original frame, then reflect the entire
// kinetic chain. Both grips, contact points and planted feet must agree.
function leftFrame(){
 const frame={feet:[{},{}],ball:{p:v(),v:v(),w:v()}}
 const plan={p:v()},stroke={p:v()}
 function reflectShot(dst,src){
  if(!src)return null
  dst.at=src.at;dst.go=src.go;dst.read=src.read;dst.back=src.back
  dst.kind=src.kind;dst.variation=src.variation;dst.miss=src.miss
  dst.check=src.check;dst.strain=src.strain;dst.wrongSide=-(src.wrongSide||0)
  if(src.p){dst.p.copy(src.p);dst.p.x*=-1}
  return dst
 }
 return g=>{
  for(const k of ['s','court','phase','server','time','clock','tease','winner','aiZ','vz','az','brake','land','split'])frame[k]=g[k]
  frame.aiX=-g.aiX;frame.moving=-g.moving;frame.ax=-g.ax
  for(let i=0;i<2;i++){
   const f=g.feet?.[1-i],a=frame.feet[i]
   if(f){Object.assign(a,f);a.x=-f.x;a.yaw=-f.yaw;a.side=-f.side}
  }
  frame.plan=reflectShot(plan,g.plan);frame.stroke=reflectShot(stroke,g.stroke)
  for(const k of ['p','v','w'])if(g.ball[k]){frame.ball[k].copy(g.ball[k]);frame.ball[k].x*=-1}
  return frame
 }
}
export class Rival{
 constructor(scene,racket,renderer,camera){
  Object.assign(this,{scene,racket,renderer,camera,ticket:0,loaded:-1})
  this.cache=new Map()
 }
 prefetch(index){
  if(!this.cache.has(index)){
   const promise=this.prepare(index).catch(e=>{this.cache.delete(index);throw e})
   this.cache.set(index,promise)
  }
  return this.cache.get(index)
 }
 async prepare(index){
  const {scene:root}=await loader.loadAsync('/models/'+cast[index].id+'.glb')
  const unique=new Set()
  root.traverse(o=>{
   if(!o.isMesh)return
   const m=o.material,face=/face|iris|eye|cornea|mouth/i.test(m.map?.name||m.name)
   const fill=face?(index===2?.154:.30):m.vertexColors?.057:.108
   o.material=new MeshStandardMaterial({map:m.map,color:m.color.clone().multiplyScalar(face?(index===2?1.055:.86):1),vertexColors:m.vertexColors,roughness:.87,metalness:Math.min(.18,m.metalness),transparent:m.transparent,opacity:m.opacity,depthWrite:!m.transparent,alphaTest:m.alphaTest,side:m.side,emissive:m.color.clone().multiplyScalar(fill),emissiveMap:m.map})
   // Rim is evaluated in the existing material pass, with one shared key per
   // shader. Use the vertex tint for face meshes as well as the combined outfit.
   const mat=o.material;mat.name=m.name
   if(!new URLSearchParams(location.search).has('studioOff')){
    mat.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
       float edge = pow(1.0-max(0.0,dot(normal,normalize(vViewPosition))),3.0);
       float edgeSun = clamp(dot(normal,normalize(vec3(-0.83,0.48,0.08))),0.,1.);
       vec3 rim = mix(vec3(0.048,0.139,0.30),vec3(.95,.43,.19),edgeSun);
       float lightBand=smoothstep(0.09,0.23,dot(normal,vec3(-.38,.75,.54)));
       outgoingLight*=mix(vec3(.86,.88,.99),vec3(1.10,1.055,1.02),lightBand);
       outgoingLight+=edge*rim*0.86;
       #include <opaque_fragment>
     `)
    }
   }
   if(m.map)unique.add(m.map)
   m.dispose()
  })
  portrait(root,index)
  for(const tex of unique){
   this.renderer.initTexture(tex)
   await new Promise(r=>setTimeout(r,16))
  }
  await this.renderer.compileAsync(root,this.camera,this.scene)
  return root
 }
 dispose(){
  for(const pending of this.cache.values())pending.then(destroy).catch(()=>{})
  this.cache.clear()
 }
 async select(index){
  if(index===this.loaded){this.ticket++;return}
  const ticket=++this.ticket
  const root=await this.prefetch(index)
  if(ticket!==this.ticket)return
  this.root?.removeFromParent()
  const B={},parts=[],morph=[]
  root.traverse(o=>{
   if(o.isBone){
    B[o.name.replace('J_Bip_','')]=o
    if(o.origin)o.position.copy(o.origin)
    if(o.rest)o.quaternion.copy(o.rest)
    else o.rest=o.quaternion.clone()
    if(/J_Bip_|Hair_|Side_|Skirt|Drop_|FaceEye/.test(o.name))parts.push(o)
   }
   if(o.isMesh){
    o.frustumCulled=false

    if(o.morphTargetDictionary)morph.push(o)
   }
  })
  root.scale.x=Math.abs(root.scale.x)
  const scaleX=root.scale.x,mirror=index===2?leftFrame():null
  root.position.set(0,0,0);root.updateMatrixWorld(true)
  const legs=[chain(B,'R',true),chain(B,'L',true)],arms=[chain(B,'R'),chain(B,'L')]
  const ankleY=pos(B.R_Foot,a).y+[.046,.012,.004][index]
  const reach=pos(B.R_UpperArm,a).distanceTo(pos(B.R_LowerArm,b))+pos(B.R_LowerArm,a).distanceTo(pos(B.R_Hand,b))-.032
  this.root=root;this.loaded=index;this.scene.add(root)
  const goal=v(),start=v(),tip=v(),grip=v(),off=v(),foot=v(),tmp=v(),red=v()
  const predicted=v(),knuckles=v(),forearm=v()
  const u=q(),wrist=q(),blade=q(),restGrip=shakehand(B),neutral=q()
  const s=styles[index], stance=[B.R_UpperLeg,B.L_UpperLeg]
  const clavicle=B.R_Shoulder
  clavicle.origin??=clavicle.position.clone()
  // Extra room at the armhole for the fitted top, shirt and full sleeve.
  const sleeve=[.012,.024,.037][index]
  const readyGuide=[.69,.746,.837][index]
  const outerPole=new V([.70,.79,1.11][index],index===2?-.355:-.57,-.44)
  const elbowGuide=v(),thorax=q()
  const legLength=pos(B.R_UpperLeg,a).distanceTo(pos(B.R_LowerLeg,b))+pos(B.R_LowerLeg,a).distanceTo(pos(B.R_Foot,b))-.025
  const faceAct=expression(B,morph,index)
  const skirt=fitSkirt(root,B,index)
  const hair=parts.filter(o=>/(Hair|Side|Drop).*_1$/.test(o.name))
  const curl=['Middle','Ring','Little','Index'].flatMap(f=>[1,2,3].map(i=>B['L_'+f+i])).filter(Boolean)
  const rotate=(bone,x,y,z)=>turn(bone,q0.setFromEuler(e.set(x,y,z,'YXZ')))
  const leftPalm=q().setFromRotationMatrix(new Matrix4().makeBasis(v().set(0,0,-1),v().set(0,-1,0),v().set(-1,0,0)))
  const trace=new Float32Array(14)
  const freeWrist=q(),freeSpin=q(),handHold=v()
  const fingerCurl=curl.map(o=>o.name.includes('Index')?.47:o.name.includes('Little')?.84:.68)
  let sway=0,lag=0,carryX=0,carryZ=0,prevTime=-1
  this.animate=(g,t,dt,voice,menu)=>{
   if(mirror){root.scale.x=scaleX;g=mirror(g)}
   const posX=menu?0:g.aiX,run=menu?0:g.moving
   const serving=!menu&&g.server&&(g.phase==='ready'||g.phase==='aiToss')
   const toss=g.phase==='aiToss'
   // Do not reveal the opponent's corrected swing before the feet react.
   const waiting=(g.plan?.read||g.plan?.variation)&&g.clock<g.plan.go
   const shot=menu||serving?null:(waiting?null:g.plan)||g.stroke
   const reveal=shot&&(shot.read||shot.variation&&shot.go!=null)?smooth((g.clock-shot.go)/Math.min(.065,(shot.at-shot.go)*.65)):1
   const tau=serving?toss?g.time-.465:-.52:shot?g.clock-shot.at:1
   const kind=serving?'serve':shot?.kind,service=kind==='serve',back=service||!!shot?.back
   const cut=kind==='cut',high=kind==='smash',quick=index===1&&!service
   // Local impact compression only. Physics, tracking and camera never stop.
   const impact=shot&&!shot.miss&&tau>=0?Math.exp(-tau/.062)*Math.sin(Math.min(1,tau/.035)*Math.PI*.5):0
   const time=tau<=0||shot?.miss?tau:Math.max(0,tau-s.hold)
   // A large attacking windup is checked before the touch. A compact
   // drive stays in guard longer and accelerates through contact instead.
   const soft=shot?.variation==='drop',burst=shot?.variation==='burst'
   const wind=soft?(quick?.352:.415):burst?(quick?.188:.225):service?.29:high?.37:s.wind
   const finish=soft?.325:burst?(quick?.312:.368):service?.37:high?.51:s.finish
   const mask=soft?1-smooth((time+.187)/.147):0
   const build=reveal*smooth((time+wind)/(wind*(burst?.67:.59)))
   const prep=build*(soft?mask:Math.sin(clamp(-time/(wind*.35),0,1)*Math.PI*.5))
   const release=1-smooth((time-finish*.34)/(finish*.66))
   const after=Math.sin(clamp(time/(finish*(burst?.25:.32)),0,1)*Math.PI*.5)*release*(soft?.21:1)
   const motion=build*release
   const ref=motion&&!service?motion*(soft?.12*mask:burst?.8:high?.46:cut?.54:quick?.79:.88):0
   if(ref)sampleStroke(back,time,wind,finish,trace)
   else trace.fill(0)
   const hitWeight=reveal*smooth((time+wind*.61)/(wind*.46))*(1-smooth((time-.041)/.165))
   const tease=g.tease&&!menu&&g.time<1.74?smooth(g.time/.22)*(1-smooth((g.time-1.29)/.45))*(.5-.5*Math.cos(g.time*10.55)):0
   const celebrate=!menu&&g.phase==='break'&&g.winner===1&&!g.tease?Math.sin(Math.PI*clamp(g.time/1.46,0,1)):0
   const live=!menu&&g.feet
   // Brake at the hips, catch the weight and release before the ball arrives.
   const age=g.plan?g.clock-g.plan.go:0
   const wrong=g.plan?.wrongSide||0
   const shock=Math.max(g.plan?.check||0,Math.abs(wrong)*.76)*(1-hitWeight)
   const recoil=shock*smooth((age+.026)/.082)*(1-smooth((age-.087)/.153))
   const chase=shock*smooth((age-.076)/.107)*(1-smooth((age-.2)/.132))
   const split=live?g.split:0,brake=live?g.brake:0,ax=live?g.ax:0,az=live?g.az:0
   const breath=Math.sin(t*3.6+index)
   const beat=menu||serving||g.phase!=='play'?0:.5+.5*Math.sin(t*(quick?20:15))
   const load=live?g.feet[1].load-.5:0
   const weight=(back?-1:1)*(after*(quick?.035:.077)-prep*(soft?.083:high?.084:quick?.035:.066))
   const crouch=(menu?.045:[.127,.149,.167][index])+.008*breath+tease*.091+prep*(high?.027:.053)+
       .032*brake+.009*(live?g.land:0)+beat*.011-.021*split-.032*after-.024*celebrate+.013*impact+.067*recoil+.024*chase
   const turnPower=(back?.55:1)*(soft?1.15:burst?.92:quick?.74:high?1.19:1)
   const coil=(back?-1:1)*turnPower
   // Positive yaw carries the right shoulder forward. The hip leads the chest.
   const uncoil=(burst?smooth((time+.073)/.117):smooth((time+.108)/.17))*motion
   // Backhand timing keeps the hitting shoulder ahead of the ribs as
   // the elbow opens. Returning the torso too early traps the arm.
   const bh=back&&!service
   const lead=bh?reveal*smooth((time+wind*1.10)/(wind*.70))*(1-smooth((time-finish*.38)/(finish*.62))):0
   const drive=bh?reveal*smooth((time+wind*.49)/(wind*.51))*(1-smooth((time-finish*.32)/(finish*.68))):0
   const hips=bh?-.073+.093*lead+.043*drive+ref*trace[6]*.6:coil*(-.34*prep+.34*after+.15*uncoil)*(1-.32*ref)-.073+ref*trace[6]*1.8
   const strikeTurn=(back?.324:-.168)*hitWeight*(1-.66*after)
   const chest=bh?.12*lead+(quick?.185:cut?.247:.227)*drive+ref*trace[7]*.62:coil*(-.51*prep+.49*after-.045*impact)*(1-.43*ref)+strikeTurn+ref*trace[7]*2.53
   const lean=clamp(-wrong*recoil*.22-run*.044-ax*.004+weight*.56-ref*trace[9]*1.46,-.235,.235)
   const court=g.court??standard
   const baseZ=menu?-1.82-court.dz:(g.aiZ??-s.home-court.dz)
   root.position.set(posX+weight+.006*load+wrong*.045*recoil,-crouch,baseZ+.037*after-.04*prep-.060*recoil+.035*chase)
   // During the return step the trailing shoe is still carrying weight.
   // Transfer some motion to the following step before the rear knee locks.
   let cx=0,cz=0
   if(live&&!serving&&hitWeight<1){
    for(let j=0;j<2;j++){
     const f=g.feet[j],dx=f.x-root.position.x-f.side*.085,dz=f.z-root.position.z
     const d=Math.hypot(dx,dz),k=clamp((d-.295)/.158,0,1)
     const excess=d<.453?k*k*.079:d-.374
     const carry=excess*(shot&&time<0?.31:.81)/Math.max(.1,d)
     cx+=dx*carry;cz+=dz*carry
    }
   }
   if(t<=prevTime||t-prevTime>.1||menu||serving){carryX=carryZ=0}
   prevTime=t
   const transfer=1-Math.exp(-dt*(cx*cx+cz*cz>carryX*carryX+carryZ*carryZ?43:13))
   carryX=lerp(carryX,cx,transfer);carryZ=lerp(carryZ,cz,transfer)
   root.position.x+=carryX*(1-hitWeight);root.position.z+=carryZ*(1-hitWeight)
   for(const o of parts)o.quaternion.copy(o.grip||o.rest)
   const handRelease=toss?smooth(g.time/.255):serving?0:1
   for(let j=0;j<curl.length;j++)curl[j].rotateZ(.025+fingerCurl[j]*handRelease*(menu?.43:.93-.13*prep))
   B.L_Thumb1.rotateY(.327*handRelease).rotateZ(.35*handRelease)
   B.L_Thumb2.rotateY(.534*handRelease).rotateZ(.14*handRelease)
   B.L_Thumb3.rotateY(.22*handRelease)
   sway=lerp(sway,clamp(run*.074+ax*.004+chest*.09,-.184,.184),1-Math.exp(-dt*11))
   lag=lerp(lag,clamp(az*.004+prep*.062+after*.095,-.12,.165),1-Math.exp(-dt*9))
   for(const o of hair){o.rotateZ(.013*breath+sway);o.rotateX(lag)}
   root.updateMatrixWorld(true)
   rotate(B.C_Hips,0,hips,lean*.25)
   rotate(B.C_Spine,menu?.04:.226-.215*recoil+.13*chase+.122*prep+.09*tease+.003*az+ref*trace[8]*1.58,chest*.45,lean*.55)
   rotate(B.C_Chest,.035-.128*recoil+.068*chase+.016*breath-(soft?.124*mask:high?.168:0)*motion,chest*.55,lean*.2+after*.07)
   const upperTurn=lead*.071+drive*.049
   if(upperTurn)rotate(B.C_UpperChest,.034*lead,upperTurn,0)
   // The shoulder blade glides around the rib cage as the clavicle turns.
   // Use the original socket and the actual clavicle length on each rig.
   const reachShoulder=.16*(bh?1:1-motion)+.56*lead+.28*drive
   clavicle.position.copy(clavicle.origin)
   clavicle.position.x+=(sleeve+(index===2?.021:.013)*reachShoulder)*(bh?1:1-motion)
   clavicle.position.z-=(index===2?.048:.036)*reachShoulder
   clavicle.rotateY(.534*reachShoulder).rotateZ(.098*reachShoulder)
   clavicle.updateMatrixWorld(true)
   faceAct(g,t,dt,voice,menu,prep,after,celebrate,tease,hips+chest+upperTurn,rotate,serving,time,breath)
   start.set(posX-.119+.022*breath,1.086+.013*breath+celebrate*.38-.035*brake,baseZ+.503+.019*split)
   if(serving){
    const thrown=toss?smooth(g.time/.26):0
    start.lerp(tmp.set(posX-.15,1.08+.021*breath,baseZ+.405),1-thrown)
   }
   start.y+=.162*recoil-.092*chase
   start.z+=-.091*recoil+.11*chase
   start.x-=.084*recoil
   tip.copy(start)
   if(motion>0){
    goal.copy(shot?.p||tmp.set(mirror?-.317:.317,1.038+court.dy,-1.565-court.dz))
    if(shot?.miss)goal.x+=back?-.21:.21
    // Stroke length follows the player and the incoming ball.
    const size=soft?(back?.83:1.05):burst?(quick?.73:.87):service?.65:quick?.6:high?1.12:1
    tip.lerp(goal,motion)
    // Contact-relative axes, with stroke-specific lift for slice and smash.
    // Keep the larger lateral reach of the player's forehand.
    const blendY=ref*(cut||high?.12:back?.47:.79)
    const spanX=bh?.067*prep-.107*after:back?-.133*prep+.172*after:-.159*prep+(cut?.22:.29)*after
    const spanY=prep*(soft?(back?.242:.24):high?.227:cut?(back?.232:.312):back?-.078:-.181)+after*(high?-.225:cut?-.191:back?.212:.293)
    const spanZ=bh?-(cut?.03:.073)*prep+(cut?.19:.143)*after:-(back?(cut?.081:.164):.27)*prep+(cut?.27:.191)*after
    tip.x+=size*(spanX*(1-.46*ref)+ref*trace[0]*1.1)
    // Finish a topspin drive across the chest, then release the arm.
    const sweep=(!back&&!cut&&!high&&!soft)?smooth(time/.177)*release:0
    tip.x+=size*.235*sweep;tip.z-=size*.145*sweep
    tip.y+=size*.141*sweep
    tip.y+=size*lerp(spanY,trace[1]*(cut||high?-.8:1.39),blendY)
    tip.z+=size*lerp(spanZ,trace[2]*1.37,ref*(bh?.28:.78))-impact*.007*smooth(time/.04)
    if(burst){
     // Rotate out of a compact guard in the last few frames. Cross the
     // calibrated point at time zero, including on a close backhand.
     const snap=Math.sin(clamp(time/.052,-1,1)*Math.PI*.5)*motion
     tip.z+=(back?.051:.025)*snap
     tip.y+=(back?.037:.018)*snap
    }
    if(soft){
     // Short, yielding contact after the check. No change to the target
     // point. The blade carries a few centimetres instead of sweeping across.
     tip.z+=.026*Math.sin(clamp(time/.085,-1,1)*Math.PI*.5)*motion
     tip.y-=.021*after
    }
    // Keep the rim above the table when taking the ball early.
    if(Math.abs(tip.z)<court.bladeZ&&Math.abs(tip.x)<court.W+.0875)tip.y=Math.max(tip.y,court.bladeY)
   }
   if(menu)tip.set(posX-.35,1.34+.024*breath,baseZ+.338)
   neutral.setFromEuler(e.set(.08,1.302,.87,'YXZ'))
   if(menu)neutral.setFromEuler(e.set(-.18,.46,.38,'YXZ'))
   const slope=soft?lerp(-.239,.236,mask):burst?(back?.203:.262):high?.285:cut?-.402:service?-.106:back?.169:quick?.14:.226
   const yaw=clamp(-tip.x*.34,-.21,.21)+(back?-.156:.186)*motion+(back?-.36:.47)*prep+(back?-.52:.65)*after
   const roll=soft?lerp(back?.9:1.16,back?.76:.56,mask):back?.832:high?.43:cut?1.32:.99
   blade.setFromEuler(e.set(slope+.115*prep-.087*after+.015*impact+ref*trace[10]*(back?.38:-.51),yaw,(back?-1:1)*(roll+(high?-.26:soft?-.12:.244)*prep+(cut?.24:-.40)*after),'YXZ'))
   if(back)blade.multiply(face)
   u.copy(neutral).slerp(blade,motion)
   red.set(0,0,back?-.027:.027).applyQuaternion(u)
   tip.addScaledVector(red,-motion)
   grip.copy(restGrip).applyQuaternion(u)
   goal.copy(tip).add(grip)
   // Reach the low ball through hip flexion. Do not translate a planted ankle.
   if(hitWeight>0&&!shot?.miss){
    // Anticipate the reach during the backswing so low balls do not pull
    // the pelvis forward in a single frame.
    const center=shot?.p||tmp.set(mirror?-.317:.317,1.038+court.dy,-1.565-court.dz)
    const heading=clamp(-center.x*.34,-.21,.21)+(back?-.156:.186)
    blade.setFromEuler(e.set(slope,heading,(back?-1:1)*roll,'YXZ'))
    if(back)blade.multiply(face)
    predicted.copy(restGrip);predicted.z+=back?.027:-.027
    predicted.applyQuaternion(blade).add(center)
    predicted.lerp(goal,.1*smooth(time/.08))
    axis.subVectors(predicted,pos(B.R_UpperArm,here))
    const len=axis.length()
    if(len>reach){
     axis.multiplyScalar(hitWeight*(len-reach)/len)
     root.position.x+=clamp(axis.x,-.155,.155)
     root.position.y+=clamp(axis.y,-.205,.074)
     root.position.z+=clamp(axis.z,-.075,.169)
     root.updateMatrixWorld(true)
    }
   }
   let drop=0
   if(live)for(let i=0;i<2;i++){
    const hip=pos(stance[i],a),f=g.feet[i]
    const maxY=ankleY+f.lift+Math.sqrt(Math.max(0,legLength**2-(hip.x-f.x)**2-(hip.z-f.z)**2))
    const gap=hip.y-maxY
    drop=Math.max(drop,gap>=.045?gap:gap<=-.045?0:(gap+.045)**2/.18)
   }
   if(drop>0){root.position.y-=drop;root.updateMatrixWorld(true)}
   for(let i=0;i<2;i++){
    const sign=i?1:-1,f=live&&g.feet[i]
    if(f)foot.set(f.x,ankleY+f.lift,f.z)
    else foot.set(posX+sign*(menu?.165:s.width),ankleY,baseZ+.064*sign)
    legs[i](foot,sign*.29+lean*.67,.04,1)
    const ankle=i?B.L_Foot:B.R_Foot
    rotate(ankle,f?f.lift*2.12:0,f?f.yaw:sign*.14,0)
   }
   skirt?.(dt,run)
   // Bend toward the elbow implied by the handshake rather than away from it.
   axis.set(-1,0,0).applyQuaternion(handBasis).applyQuaternion(u)
   const elbowTrack=ref*(back?.51:.57-.45*hitWeight)
   elbowGuide.set(lerp(axis.x*.61-.25,trace[11],elbowTrack),
    lerp(axis.y*.56-.79,trace[12],elbowTrack),lerp(axis.z*.52-.21,trace[13],elbowTrack))
   const guide=readyGuide*(1-motion)+.92*lead
   if(guide>0){
    B.C_UpperChest.getWorldQuaternion(thorax)
    tmp.copy(outerPole).applyQuaternion(thorax)
    elbowGuide.lerp(tmp,Math.min(.94,guide))
   }
   // During a shuffle the predicted ball may still be well beyond
   // the torso. Keep the wrist in front of the chest until the feet
   // catch up, and carry it back with the body after the strike.
   if(bh&&motion>0){
    const free=time<0?smooth(-time/(wind*.23)):smooth(time/(finish*.26))
    const frame=B.C_Chest.getWorldQuaternion(thorax)
    const chestPos=pos(B.C_Chest,here)
    tmp.subVectors(goal,chestPos).applyQuaternion(frame.invert())
    const retract=smooth((time/finish-.26)/.29)
    tmp.x=Math.max(tmp.x,(cut?.079:.036)+(cut?.095:.056)*retract)
    tmp.z=clamp(tmp.z,-.405+(cut?.066:.042)*retract,cut?-.239:-.204)
    tmp.y=Math.max(tmp.y,cut?-.042:.007)
    goal.lerp(tmp.applyQuaternion(frame.invert()).add(chestPos),free*smooth(motion/.23))
   }
   const hand=arms[0](goal,elbowGuide.x,elbowGuide.y,elbowGuide.z)
   // Limit wrist extension through the preparation and recovery arcs.
   // During contact the racket normal is constrained by the selected stroke.
   forearm.subVectors(hand,pos(B.R_LowerArm,here)).normalize()
   knuckles.set(1,0,0).applyQuaternion(handBasis).applyQuaternion(u)
   const bend=knuckles.angleTo(forearm)
   if(bend>.83){
    const correct=(bend-.83)/bend*smooth((Math.abs(time)-.018)/.081)
    q0.setFromUnitVectors(knuckles,forearm)
    u.premultiply(q1.identity().slerp(q0,correct))
    grip.copy(restGrip).applyQuaternion(u)
   }
   this.racket.position.copy(hand).sub(grip)
   this.racket.quaternion.copy(u).multiply(face)
   B.R_Hand.quaternion.copy(B.R_Hand.parent.getWorldQuaternion(wrist).invert()).multiply(u).multiply(handBasis)
   B.R_Hand.updateMatrixWorld(true)
   // Follow through with a tucked counterarm. The toss and the recovery
   // use one continuous path and a single signed roll for the open palm.
   const sideReach=back?.072*motion:-.076*prep
   off.set(root.position.x+.208+.129*recoil+sideReach-.078*after+trace[3]*ref,
    1.08+.184*recoil+.012*breath+celebrate*.21+.053*prep+.033*after-tease*.084+trace[4]*ref*1.76,
    root.position.z+.32+.011*breath+.043*prep-.034*after-(back?.09*motion:0)+trace[5]*ref)
   if(serving){
    const tossY=toss?1.025+court.dy+.074*Math.sin(Math.min(g.time/.233,1)*Math.PI):g.ball.p.y
    handHold.set(mirror?-.317:.317,tossY-.036,-1.624)
    off.lerp(handHold,1-handRelease)
   }
   if(menu)off.set(posX+.205,1.016+.018*breath,baseZ+.145)
   arms[1](off,.55,-1,-.44)
   // Build the hand orientation in world space rather than interpolating
   // through the ambiguous antipode of a twisting forearm.
   const releaseHand=menu?1:handRelease
   const handDir=tmp.copy(off).sub(pos(B.L_LowerArm,a)).normalize()
   const azimuth=clamp(Math.atan2(handDir.x,Math.max(.105,handDir.z)),-1.25,.72)
   const elevation=menu?.75:clamp(-Math.asin(clamp(handDir.y,-1,1))+.22,-.57,.59)
   freeSpin.setFromEuler(e.set(elevation*releaseHand,(azimuth-.22)*releaseHand,
       (1.17+.143*breath-.154*prep)*releaseHand,'YXZ'))
   freeWrist.copy(freeSpin).multiply(leftPalm)
   B.L_Hand.quaternion.copy(B.L_Hand.parent.getWorldQuaternion(wrist).invert()).multiply(freeWrist)
   B.L_Hand.updateMatrixWorld(true)
   if(mirror){
    root.position.x*=-1;root.scale.x=-scaleX
    this.racket.position.x*=-1
    this.racket.quaternion.y*=-1;this.racket.quaternion.z*=-1
    root.updateMatrixWorld(true)
   }
  }
 }
}
