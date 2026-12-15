// Fetch elevation samples only when rebuilding the alpine panorama.
// Attribution and data licence links are in public/LICENSES.txt.
import fs from 'node:fs'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import sharp from 'sharp'
const run=promisify(execFile)
const folder='art-source/terrain'
fs.mkdirSync(folder,{recursive:true})
const queue=Array.from({length:36},(_,i)=>[2133+i%6,1454+(i/6|0)])
await Promise.all(Array.from({length:4},async()=>{
 while(queue.length){
  const [x,y]=queue.shift(),dest=folder+'/'+x+'-'+y+'.png'
  if(!fs.existsSync(dest))await run(process.platform==='win32'?'curl.exe':'curl',['-fsSL','--retry','3','--max-time','35','https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/'+x+'/'+y+'.png','-o',dest])
  const {width,height}=await sharp(dest).metadata()
  if(width!==256||height!==256)throw Error(dest)
 }
}))
console.log('Terrain samples ready')
