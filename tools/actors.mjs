import {bakeKit} from './atlas.mjs'
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {prune, dedup, textureCompress, simplifyPrimitive, meshopt, weld} from '@gltf-transform/functions'
import {MeshoptEncoder,MeshoptDecoder,MeshoptSimplifier} from 'meshoptimizer'
import sharp from 'sharp'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready])
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder})
const report={}
for(const [id,path] of Object.entries(JSON.parse(fs.readFileSync('art-source/paths.json')))){
 const doc=await io.read(path), root=doc.getRoot()
 root.listAnimations().forEach(x=>{
  x.listChannels().forEach(c=>c.dispose())
  x.listSamplers().forEach(c=>c.dispose())
  x.dispose()
 })
 delete root.getAsset().extras
 for(const n of [...root.listNodes(),...root.listMaterials(),...root.listSkins()])n.setExtras({})
 for(const n of root.listNodes()){
  if(/Folio/i.test(n.getName()))n.dispose()
  else n.setWeights([])
 }
 for(const m of root.listMeshes()){
  // Two disconnected orange islands in the Gem hair asset pass through
  // the mouth and collar. Drop only whole triangles on those two islands.
  if(id==='gemhwang'&&m.getName()==='hair')for(const p of m.listPrimitives()){
   const a=p.getAttribute('POSITION'),ii=p.getIndices(),src=ii.getArray(),keep=[]
   const stray=i=>{
    const [x,y,z]=a.getElement(i,[])
    return (Math.abs(x)<.023&&y>1.469&&y<1.477&&z>.063&&z<.079)||
           (Math.abs(x)<.038&&y>1.414&&y<1.426&&z>-.074&&z<.005)
   }
   for(let k=0;k<src.length;k+=3){
    const t=src.subarray(k,k+3)
    if(!t.every(stray))keep.push(...t)
   }
   console.log('Removed hair artifacts', (src.length-keep.length)/3)
   ii.setArray(new src.constructor(keep))
  }
  const names=m.getExtras().targetNames||[]
  const keep=names.map((n,i)=>/^(blink|aa|ih|ou|ee|oh|fun|joy|sorrow|angry|eyeWide|browUpLeft|browUpRight|mouthSmileLeft|mouthSmileRight)$/.test(n)?i:-1).filter(i=>i>=0)
  for(const p of m.listPrimitives()){
   p.listTargets().forEach((t,i)=>{if(!keep.includes(i))p.removeTarget(t);else if(m.getName()!=='Face')t.setAttribute('NORMAL',null)})
   p.setAttribute('TANGENT',null)
  }
  m.setExtras(keep.length?{targetNames:keep.map(i=>names[i])}:{}).setWeights(keep.map(()=>0))
 }
 for(const m of root.listMaterials()){
  for(const ext of m.listExtensions())m.setExtension(ext.extensionName,null)
  m.setMetallicRoughnessTexture(null).setNormalTexture(null).setOcclusionTexture(null)
 }
 for(const ext of root.listExtensionsUsed())ext.dispose()
 // Face contours and visemes share the source topology; reducing it changes
 // the lip seal and leaves gaps at the lash and iris boundaries.
 await doc.transform(prune(),dedup(),weld())
 for(const m of root.listMeshes()){
  if(m.getName()==='Face')continue
  for(const p of m.listPrimitives())simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio:id==='claude'?.49:.64,error:0.002,lockBorder:true})
 }
 await doc.transform(prune(),textureCompress({encoder:sharp, targetFormat:'webp', resize:[1024,1024],quality:90}))
 if(id==='claude')fitArmhole(root)
 await bakeKit(doc)
 await doc.transform(prune(),meshopt({encoder:MeshoptEncoder,level:'medium'}),prune())
 const file='public/models/'+id+'.glb'
 await io.write(file,doc)
 const check=(await io.read(file)).getRoot(),ps=check.listMeshes().flatMap(m=>m.listPrimitives())
 report[id]={source:path.split('/').pop(),size:fs.statSync(file).size,hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),tris:ps.reduce((n,p)=>n+p.getIndices().getCount()/3,0),draws:ps.length,joints:check.listSkins()[0].listJoints().length,textureMiB:check.listTextures().reduce((n,t)=>n+t.getSize()[0]*t.getSize()[1]*4*1.33/1048576,0)}
 console.log(id,report[id])
 fs.writeFileSync('qa/actors.json',JSON.stringify(report,null,2))
}



// The inner edge of the vest was following the upper arm when the player
// reached forward. Let the ribs hold the side seam and the clavicle carry
// the yoke. All distances are in the source garment's bind space (metres).
function fitArmhole(root){
 const fade=(x,a,b)=>(x=Math.max(0,Math.min(1,(x-a)/(b-a))),x*x*(3-2*x))
 for(const node of root.listNodes()){
  const name=node.getName()
  if(name!=='vest'&&name!=='blouse')continue
  const bones=node.getSkin().listJoints().map(j=>j.getName())
  const chest=bones.indexOf('J_Bip_C_UpperChest'),collar=bones.indexOf('J_Bip_R_Shoulder'),arm=bones.indexOf('J_Bip_R_UpperArm')
  if(Math.min(chest,collar,arm)<0)throw Error('Missing garment joints')
  for(const p of node.getMesh().listPrimitives()){
   const v=p.getAttribute('POSITION'),w=p.getAttribute('WEIGHTS_0'),s=p.getAttribute('JOINTS_0')
   for(let k=0;k<v.getCount();k++){
    const [u,y]=v.getElement(k,[]),x=-u
    const mask=fade(x,.062,.103)*fade(y,1.29,1.347)*(1-fade(y,1.446,1.518))*(1-fade(x,.129,.167))
    if(!mask)continue
    const blend=new Map()
    const add=(bone,t)=>blend.set(bone,(blend.get(bone)||0)+t)
    const weights=w.getElement(k,[])
    s.getElement(k,[]).forEach((bone,j)=>add(bone,weights[j]))
    const high=fade(y,1.363,1.493)
    const follow=blend.get(arm)||0
    if(name==='vest'){
     const transfer=mask*follow*.92
     add(arm,-transfer);add(chest,transfer*(1-high));add(collar,transfer*high)
    }else{
     const transfer=mask*4*follow*(1-follow)*.54
     for(const [bone,t] of blend)blend.set(bone,t*(1-transfer))
     add(collar,transfer*(.32+.52*high))
     add(chest,transfer*(.68-.52*high))
    }
    const best=[...blend].sort((a,b)=>b[1]-a[1]).slice(0,4)
    while(best.length<4)best.push([0,0])
    const total=best.reduce((sum,b)=>sum+b[1],0)
    s.setElement(k,best.map(b=>b[0]))
    w.setElement(k,best.map(b=>b[1]/total))
   }
  }
 }
}
