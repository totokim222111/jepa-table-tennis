import {Vector3 as V} from 'three'
import {incoming,tick} from './drills.js'
export async function display(mode='expression'){
 const h=window.__qaHook,{rival:r,arena:a,camera:c,renderer:d,scene,ui}=h
 await h.screen('');h.freeze(true)
 const grid=document.createElement('canvas'),ctx=grid.getContext('2d'),cols=5,rows=3
 grid.width=innerWidth;grid.height=innerHeight;grid.style.cssText='position:fixed;inset:0;z-index:9999'
 document.body.append(grid)
 let j=0
 const w=innerWidth/cols,height=innerHeight/rows
 d.setSize(w,height,false);c.aspect=w/height
 function paint(off,at,angle){
  c.position.copy(off).add(at);c.lookAt(at);c.fov=angle;c.updateProjectionMatrix()
  d.render(scene,c);ctx.drawImage(d.domElement,j%cols*w,Math.floor(j/cols)*height);j++
 }
 for(let i=0;i<3;i++){
  await r.select(i)
  const g=incoming(i,.45)
  a.other.visible=true
  a.player.visible=ui.info.visible=ui.board.visible=false
  const head=r.root.getObjectByName('J_Bip_C_Head')
  for(let k=0;k<5;k++){
   const action=mode==='action'||mode==='left'
   let voice=0,menu=false
   if(action){
    const m=incoming(i,k===4?.51:-.49)
    const until=m.plan.at+[-.31,-.138,0,.14,0][k]
    while(m.clock+1e-6<until)tick(m,r,Math.min(1/72,until-m.clock))
    a.update(m,1/72,false)
   }else{
    g.plan=g.stroke=null;g.serve=false;g.server=0;g.set(k>=2?'break':'ready')
    g.winner=k===3?0:1;g.tease=k===4
    menu=k===0
    g.ball.p.set(k===1?.49:0,.91,k===1?-.75:.72)
    voice=k===1?.48:k===4?.66:0
    for(let n=0;n<=24;n++){
     g.time=(k===4?.64:.55)+n/72;g.clock=g.time
     r.animate(g,1.55+n/72,1/72,voice,menu)
    }
    a.update(g,0,true)
   }
   if(mode==='keys'||mode==='vowels'){
    r.animate(g,1.55,1/72,0,true)
    r.root.traverse(m=>{
     if(!m.morphTargetDictionary)return
     const name=(mode==='keys'?['','fun','joy','blink','sorrow']:['aa','ih','ou','ee','oh'])[k]
     m.morphTargetInfluences.fill(0)
     if(name)m.morphTargetInfluences[m.morphTargetDictionary[name]]=mode==='keys'?[0,.85,.55,1,.55][k]:.65
    })
   }
   if(mode==='layers'){
    r.animate(g,1.55,1/72,.39,true)
    r.root.traverse(m=>{
     if(!m.isMesh)return
     const name=m.material.name
     m.visible=k===0||k===1&&name!=='Outfit'||k===2&&name==='Face'||
       k===3&&name!=='FaceMouth'||k===4&&name!=='Face'&&name!=='FaceMouth'
    })
   }
   const mid=head.getWorldPosition(new V())
   if(action){mid.y=1.106;mid.x=mix(mid.x,0,.46);mid.z=r.root.position.z+.11}
   else mid.y+=mode==='layers'?.016:.048
   if(mode==='left'){
    const palm=r.root.getObjectByName('J_Bip_L_Hand').getWorldPosition(mid)
    palm.y+=.025
    paint(new V(.188,.056,.346),palm,31)
    continue
   }
   paint(action?new V(-.28,.086,1.67):new V(k===1?.09:0,.044,.675),mid,action?44:mode==='layers'?13:31)
  }
 }
}
function mix(a,b,t){return (1-t)*a+t*b}
export async function measure(h){
 const out=[]
 for(let i=0;i<3;i++){
  const r=h.rival;await r.select(i);const o=[]
  r.root.traverse(m=>{
   if(!m.isSkinnedMesh||!m.morphTargetDictionary)return
   const a=m.geometry.attributes,weights=new Map()
   for(let k=0;k<a.position.count;k++)for(let j=0;j<4;j++)if(a.skinWeight.getComponent(k,j)>.02){
    const name=m.skeleton.bones[a.skinIndex.getComponent(k,j)].name
    weights.set(name,(weights.get(name)||0)+1)
   }
   o.push([m.name,m.material.map?.name,a.position.count,Object.fromEntries(weights),m.morphTargetDictionary])
  })
  out.push(o)
 }
 return out
}
