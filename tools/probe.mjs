import {chromium} from 'playwright'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await b.newPage()
 p.on('pageerror',err=>console.log(err))
 await p.goto(process.argv[3]||'http://127.0.0.1:5237/')
 await p.waitForFunction(()=>window.__qaHook?.rival.loaded===0 && document.querySelector('#start span').textContent.includes('PRESS'))
 const r=await p.evaluate(async key=>{
  const h=__qaHook,g=h.game
  await h.screen('')
  h.freeze(true)
  if(key!=='rig')return (await import('/tools/'+key+'.js')).measure(h)
  const r=[]
  for(let i=0;i<3;i++){
   await h.rival.select(i)
   const root=h.rival.root, v=root.position.clone(),bones={},mats=[]
   root.updateMatrixWorld(true)
   root.traverse(o=>{
    if(o.isMesh)mats.push([o.material.name,o.material.vertexColors,o.material.map?.name,o.geometry.attributes.position.count])
    if(o.isBone&&/R_|Hips|C_Spine|C_Head/.test(o.name)&&!/Hair|Side|Skirt|J_Sec/.test(o.name)){
      bones[o.name.replace('J_Bip_','')]=[...o.getWorldPosition(v).toArray().map(n=>Math.round(n*1000)),...o.getWorldQuaternion(root.quaternion.clone()).toArray().map(n=>+n.toFixed(2))]
    }
   })
   r.push({i,bones,mats})
  }
  return r
 },process.argv[2]||'rig')
 fs.writeFileSync('qa/v2/'+(process.argv[2]||'rig')+'.json',JSON.stringify(r,null,2))
} finally {await b.close()}
