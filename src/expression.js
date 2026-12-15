import {Vector3 as V,Float32BufferAttribute,Quaternion as Q} from 'three'
import {clamp,lerp} from './physics.js'

const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x))
const fade=(a,b,t)=>smooth((t-a)/(b-a))
const update=(x,target,dt,hz)=>lerp(x,target,1-Math.exp(-dt*hz))

// Work in the original face's own proportions. Shader coordinates remain
// attached to the skin as the head turns, including in each stereo eye.
export function portrait(root,index){
 root.updateMatrixWorld(true)
 const nodes=[],v=new V(),left=root.getObjectByName('J_Adj_L_FaceEye')
 const right=root.getObjectByName('J_Adj_R_FaceEye')
 if(!left||!right)return
 const mid=left.getWorldPosition(new V()).lerp(right.getWorldPosition(v),.5)
 let dist=mid.distanceTo(v)
 root.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary)nodes.push(o)})
 for(const o of nodes){
  const name=o.material.name,mat=o.material
  const section=name==='FaceMouth'?'mouth':name==='Face'?'skin':
    name==='EyeHighlight3D'?'glint':name==='EyeWhite'||name==='EyeIris'?
    (o.skeleton.bones[o.geometry.attributes.skinIndex.getX(0)]?.name.includes('FaceEye')?'iris':'white'):'other'
  if(section==='other')continue
  if(section==='mouth')mat.alphaTest=0
  const size=o.geometry.attributes.position.count,data=new Float32Array(size*2)
  const min=[Infinity,Infinity],max=[-Infinity,-Infinity]
  for(let i=0;i<size;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).sub(mid)
   data[i*2]=v.x;data[i*2+1]=v.y
   min[0]=Math.min(min[0],Math.abs(v.x));max[0]=Math.max(max[0],Math.abs(v.x))
   min[1]=Math.min(min[1],v.y);max[1]=Math.max(max[1],v.y)
  }
  for(let j=0;j<size;j++){
   const x=data[2*j],y=data[2*j+1]
   if(section==='iris'||section==='mouth'){
    data[2*j]=(Math.abs(x)-min[0])/(max[0]-min[0])*(x>0?1:-1)+(x>0?0:1)
    data[2*j+1]=(y-min[1])/(max[1]-min[1])
   }else{
    data[2*j]=x/dist;data[2*j+1]=y/dist
   }
  }
  o.geometry.setAttribute('portraitUV',new Float32BufferAttribute(data,2))
  const ink={
   skin:`
    vec2 cheekXY=vec2(abs(fxy.x)-1.13,fxy.y+.59);
    float cheek=exp(-dot(cheekXY*vec2(1.65,3.05),cheekXY*vec2(1.65,3.05)));
    float light=smoothstep(-.48,.38,dot(normal,normalize(vec3(-.38,.57,.78))));
    float fringe=smoothstep(.18,1.34,fxy.y);
    float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    vec3 pigment=diffuseColor.rgb;
    pigment*=mix(vec3(.916,.743,.832),vec3(1.07,1.02,.984),light);
    pigment*=1.-fringe*.174;
    pigment=mix(pigment,pigment*vec3(1.13,.64,.62),cheek*.64);
    outgoingLight=mix(pigment,outgoingLight,.24)+rim*vec3(.097,.05,.08);
   `,
   mouth:`
    // Keep the interior dark even under the studio lights.
    float lip=smoothstep(.18,.78,1.-fxy.y);
    outgoingLight=mix(vec3(.136,.012,.032),vec3(.55,.095,.12),lip);
    outgoingLight*=.86+.16*diffuseColor.r;
   `,
   white:`outgoingLight=diffuseColor.rgb*vec3(.98,.947,1.)*(.865+.115*smoothstep(-.25,.46,-fxy.y));`,
   iris:`
    vec3 dye=diffuseColor.rgb;
    vec2 center=fxy-vec2(.5,.5);
    dye*=mix(1.26,.68,smoothstep(.24,.92,fxy.y));
    dye*=.98-.23*(1.-smoothstep(.08,.24,length(center)));
    dye=mix(dye,dye*vec3(.92,1.04,1.36),.41);
    float spark=1.-smoothstep(.062,.108,length(fxy-vec2(.335,.705)));
    float bead=1.-smoothstep(.024,.061,length(fxy-vec2(.690,.312)));
    outgoingLight=mix(dye,vec3(1.,.984,.928),max(spark,.86*bead));
   `,
   glint:`outgoingLight=vec3(1.,.98,.96);`
  }[section]
  mat.customProgramCacheKey=()=>'player-face-'+section
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute vec2 portraitUV; varying vec2 fxy;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfxy=portraitUV;')
   shader.fragmentShader='varying vec2 fxy;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',ink+'\n#include <opaque_fragment>')
  }
 }
}

// The head follows the stroke with a short delay. Eye bones acquire the
// incoming ball first, and the head settles toward the opponent at a point.
export function expression(B,meshes,index){
 const left=B.J_Adj_L_FaceEye,right=B.J_Adj_R_FaceEye
 const target=new V(),head=new V(),dir=new V(),q=new Q(),inv=new Q()
 const vowel=[0,0,0,0,0],weights=new Float32Array(5)
 let stamp=-1,focusY=0,focusX=0,gazeX=0,gazeY=0,happy=0,effort=0,loss=0,blinkTime=-1,blinkAt=0
 let seed=67+index*139
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const names=['aa','ih','ou','ee','oh']
 return function face(g,t,dt,voice,menu,prep,after,celebrate,tease,twist,rotate,serving,tau,breath){
  const point=!menu&&(g.phase==='break'||g.phase==='done')
  const reset=stamp<0||t<stamp||t-stamp>.35
  if(reset){blinkAt=t+1.23+random()*2.6;blinkTime=-1}
  stamp=t
  const win=point&&g.winner===1,lose=point&&g.winner===0
  const relax=menu?1:point?fade(.14,.73,g.time):0
  B.C_Head.getWorldPosition(head)
  target.copy(g.ball.p)
  if(!menu&&!point&&g.phase==='play')target.addScaledVector(g.ball.v,.026)
  if(relax>0)target.lerp(dir.set(0,1.52,2),relax)
  dir.subVectors(target,head)
  const distance=Math.max(.32,Math.hypot(dir.x,dir.z))
  const yaw=clamp(Math.atan2(dir.x,Math.max(.36,dir.z)),-.68,.68)
  const tilt=clamp(Math.atan2(head.y+.052-target.y,distance),-.31,.64)
  const wantX=yaw*(serving?.58:.63)
  const wantY=tilt*(serving?.42:.385)+.015*breath+loss*.09
  focusX=reset?wantX:update(focusX,wantX,dt,14)
  focusY=reset?wantY:update(focusY,wantY,dt,12)
  const nod=win?Math.sin(g.time*6.15)*.056*Math.sin(Math.min(1,g.time/1.45)*Math.PI):0
  const down=(menu?-.084:-.29-.111*prep)+focusY+nod
  const turn=focusX-twist*.96
  rotate(B.C_Neck,down*.62,turn*.61,.008*breath)
  rotate(B.C_Head,down*.38,turn*.39,-.019*breath-.064*celebrate+.022*tease)

  if(t>=blinkAt&&(point||menu||Math.abs(tau)>.24)&&!serving){
   blinkTime=t;blinkAt=t+2.6+random()*2.8
  }
  const age=t-blinkTime
  const blink=fade(0,.058,age)*(1-fade(.068,.163,age))
  gazeX=reset?0:update(gazeX,clamp(yaw-focusX,-.077,.077),dt,31)
  gazeY=reset?0:update(gazeY,clamp(tilt-focusY,-.046,.039),dt,29)
  for(const eye of [left,right])if(eye){
   q.setFromAxisAngle(dir.set(0,1,0),gazeX*(1-blink))
   q.multiply(inv.setFromAxisAngle(dir.set(1,0,0),gazeY*(1-blink)))
   const parent=eye.parent.getWorldQuaternion(inv)
   q.multiply(parent).premultiply(parent.invert())
   eye.quaternion.premultiply(q);eye.updateMatrixWorld()
  }
  const smile=menu?[.51,.36,.42][index]:win?.16+.66*celebrate+.39*tease:lose?0:.042
  happy=reset?smile:update(happy,smile,dt,9)
  loss=update(loss,lose?1:0,dt,6)
  effort=update(effort,Math.max(prep*.28,after*.092),dt,14)
  const level=typeof voice==='number'?voice:voice.level
  const tone=typeof voice==='number'?null:voice.tone
  // Co-articulation is bounded. A smile never adds a second open jaw.
  let total=0
  for(let k=0;k<5;k++){
   const demand=level*(tone?.[k]??[.44,.08,.08,.23,.17][k])
   vowel[k]=update(vowel[k],demand,dt,demand>vowel[k]?28:17)
   weights[k]=vowel[k];total+=vowel[k]
  }
  const cap=total>.49?.49/total:1
  const grin=smooth((happy-.49)/.35)*(1-blink)
  const lift=grin*(index===1?.212:index===0?.155:.085)
  for(const m of meshes){
   const d=m.morphTargetDictionary,w=m.morphTargetInfluences
   w[d.blink]=blink+lift-(index===0?.18:0)*(1-blink)
   w[d.fun]=(happy*(1-.64*total)-loss*(index===1?.36:.122))*(1-blink)
   w[d.joy]=grin*(index===1?.137:.097)*Math.max(0,1-2*total)
   w[d.sorrow]=loss*(index===2?.185:.267)*(1-blink)
   w[d.angry]=effort*(1-blink)
   for(let k=0;k<5;k++)w[d[names[k]]]=weights[k]*cap
   if(d.eyeWide!==undefined){
    w[d.eyeWide]=(.22+.064*prep-.145*grin)*(1-blink)
    w[d.browUpLeft]=(.09*happy+.124*loss);w[d.browUpRight]=.065*happy+.11*loss
    w[d.mouthSmileLeft]=happy*.16;w[d.mouthSmileRight]=happy*.11
   }
  }
 }
}
