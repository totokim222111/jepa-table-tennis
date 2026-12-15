import {Vector3 as V,Quaternion as Q,Matrix4,BufferGeometry,Float32BufferAttribute} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {incoming,tick,bones,err} from './drills.js'
import {styles} from '../src/athlete.js'
import {cast} from '../src/game.js'
const at=(root,n)=>root.getObjectByName('J_Bip_'+n)
const point=(root,n)=>at(root,n).getWorldPosition(new V())
const timeMarks=[-.71,-.42,-.2,0,.30]
const milliseconds=(n,i)=>n<0?n*styles[i].wind:n*styles[i].finish
function nextFrame(g,r,t){
 while(g.clock+1e-7<t)tick(g,r,Math.min(1/72,t-g.clock))
}
export async function display(mode='side',url){
 const {rival:r,arena:a,scene,renderer:d,camera:c,ui,screen,freeze}=window.__qaHook
 await screen('');await document.fonts.ready;freeze(true)
 a.other.visible=true;ui.board.visible=ui.info.visible=a.player.visible=false
 const grid=document.createElement('canvas'),ctx=grid.getContext('2d'),video=!!url
 grid.width=innerWidth;grid.height=innerHeight
 grid.style.cssText='position:fixed;inset:0;z-index:9999'
 document.body.append(grid)
 const w=innerWidth/(video?2:5),height=video?innerHeight-62:innerHeight/3
 d.setSize(w,height,false);c.aspect=w/height
 const paint=(x,y,mid,offset,angle)=>{
  c.position.copy(mid).add(offset);c.lookAt(mid);c.fov=angle;c.near=.10;c.updateProjectionMatrix()
  d.render(scene,c);ctx.drawImage(d.domElement,x,y,w,height)
 }
 for(let i=0;i<3;i++){
  await r.select(i)
  const g=incoming(i,.49,5.4),contact=g.plan.at
  for(let j=0;j<(video?81:5);j++){
   const tau=video?j/72-.485:milliseconds(timeMarks[j],i)
   nextFrame(g,r,contact+tau);a.update(g,1/72,false)
   const mid=point(r.root,'C_Chest')
   mid.y-=.04;mid.z+=.158
   const side=new V(-1.18,.43,.72),front=new V(-.15,.11,1.43),top=new V(-.26,1.45,.38)
   if(!video)paint(j*w,i*height,mid,mode==='side'?side:mode==='top'?top:front,40)
   else{
    paint(0,0,mid,front,43);paint(w,0,mid,side,43)
    ctx.fillStyle='#081438';ctx.fillRect(0,height,innerWidth,62)
    ctx.font='29px "Black Han Sans"';ctx.fillStyle=cast[i].color
    ctx.fillText(cast[i].name+'    '+cast[i].style,20,height+41)
    ctx.fillStyle='#ffdf26';ctx.fillText('백핸드',w+24,height+41)
    ctx.fillStyle='#ffffff';ctx.font='bold 22px monospace';ctx.fillText('0.33x   '+(tau>=0?'+':'')+Math.round(tau*1000)+' ms',innerWidth-232,height+40)
    const body=await new Promise(resolve=>grid.toBlob(resolve,'image/jpeg',.95))
    const res=await fetch(url,{method:'POST',body})
    if(!res.ok)throw Error('frame export')
   }
  }
 }
}


// Unambiguous arm and trunk triangles only. Don't count shared underarm
// skin, hair or a fabric edge connected to the sleeve as self-intersection.
function regions(root){
 const groups=[[],[]]
 root.traverse(m=>{
  if(!m.isSkinnedMesh||m.material.name!=='Outfit')return
  const {skinWeight:w,skinIndex:s}=m.geometry.attributes,ids=m.geometry.index.array
  const tag=m.skeleton.bones.map(o=>{
   if(/^J_Bip_R_(UpperArm|LowerArm|Hand|Middle|Little|Index|Ring|Thumb)/.test(o.name))return 1
   if(/^J_Bip_C_(UpperChest|Chest|Spine|Hips)$|^J_Sec_[RL]_Bust/.test(o.name))return 2
   return 0
  })
  const kind=new Uint8Array(w.count)
  for(let i=0;i<w.count;i++){
   let arm=0,body=0
   for(let j=0;j<4;j++){
    const k=tag[s.getComponent(i,j)],wt=w.getComponent(i,j)
    if(k===1)arm+=wt
    if(k===2)body+=wt
   }
   kind[i]=arm>=.8?1:body>=.8?2:0
  }
  const triangles=[[],[]]
  for(let k=0;k<ids.length;k+=3){
   const a=ids[k],b=ids[k+1],c=ids[k+2],id=kind[a]
   if(id&&id===kind[b]&&id===kind[c])triangles[id-1].push(a,b,c)
  }
  for(let j=0;j<2;j++)if(triangles[j].length)groups[j].push({m,idx:triangles[j]})
 })
 return groups.map(group=>{
  const verts=[],indices=[],v=new V()
  for(const {m,idx} of group){
   const map=new Map()
   for(const k of idx){
    if(!map.has(k)){map.set(k,verts.length);verts.push([m,k])}
    indices.push(map.get(k))
   }
  }
  const geo=new BufferGeometry(),pos=new Float32BufferAttribute(new Float32Array(verts.length*3),3)
  geo.setAttribute('position',pos);geo.setIndex(indices)
  const update=()=>{
   for(let j=0;j<verts.length;j++){
    const [m,i]=verts[j]
    m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
    pos.setXYZ(j,v.x,v.y,v.z)
   }
  }
  update()
  const tree=new MeshBVH(geo,{maxLeafTris:5})
  return {tree,count:indices.length/3,refresh(){update();tree.refit()}}
 })
}
const axes=['R_Shoulder','R_UpperArm','R_LowerArm','R_Hand']
const identity=new Matrix4()
const round=n=>Math.round(n*1000)
export async function measure(h,full=false){
 const reports=[]
 for(let i=0;i<3;i++){
  const r=h.rival;await r.select(i)
  const root=r.root,base=at(root,'C_Chest'),inv=new Q(),origin=new V()
  const [arm,body]=regions(root),rows=[]
  const local=p=>p.sub(origin).applyQuaternion(inv).multiply(new V(1,1,-1))
  const extra=[[.6,8.8,.46],[.39,7.8,1.16],[.03,3.6,1.16],[.37,3.3,.61],[.48,4.1,.48],[.07,7.8,.54]]
  for(const [x,speed,depth] of (full===2?extra:full?[[.49,5.4],[.075,4.1],[.55,7.8],[.27,6.7],[-.04,5.4]]:[[.49,5.4],[.075,4.1]])){
   const g=incoming(i,x,speed,depth),atTime=g.plan.at,kind=g.plan.kind
   if(!g.plan.back)throw Error('expected backhand')
   let prev,prevAngle
   for(let f=-Math.ceil((kind==='smash'?.37:styles[i].wind)*72)-1;f<=Math.ceil(((kind==='smash'?.51:styles[i].finish)+.036)*72);f++){
    const tau=f/72
    if(atTime+tau<0)continue
    nextFrame(g,r,atTime+tau)
    if(!full&&f%2)continue
    origin.copy(point(root,'C_Chest'));base.getWorldQuaternion(inv).invert()
    const [collar,shoulder,elbow,wrist]=axes.map(n=>local(point(root,n)))
    const angle=at(root,'R_Shoulder').getWorldQuaternion(new Q())
    const sh=shoulder.clone().sub(collar)
    const rec={x,kind,f,ms:round(tau),sh:sh.toArray().map(round),upper:shoulder.toArray().map(round),
      elbow:elbow.toArray().map(round),hand:wrist.toArray().map(round),
      bend:+bones(r).bend.toFixed(2),jump:prev?round(shoulder.distanceTo(prev)):0,deg:prevAngle?+(angle.angleTo(prevAngle)*180/Math.PI).toFixed(2):0,cross:0}
    if(!f&&g.stroke)rec.contact=err(g,r).mm
    prev=shoulder;prevAngle=angle
    arm.refresh();body.refresh()
    arm.tree.bvhcast(body.tree,identity,{intersectsTriangles(a,b){
     if(a.intersectsTriangle(b)){
      rec.cross++
      if(!rec.site)rec.site=local(a.a.clone().add(a.b).add(a.c).divideScalar(3)).toArray().map(round)
     }
    }})
    rows.push(rec)
   }
  }
  reports.push({i,arm:arm.count,body:body.count,rows})
 }
 return reports
}
