// Offline cylindrical relief render. Read the RGB triplets as Terrarium
// elevations, in metres. No terrain lookup or terrain mesh ships to Quest.
import sharp from 'sharp'
import fs from 'node:fs'
const n=1536,W=4096,H=704,tau=Math.PI*2
const field=new Float32Array(n*n),occluder=new Float32Array(n*n)
for(let tile=0;tile<36;tile++){
 const x=tile%6,y=tile/6|0
 const bytes=await sharp('art-source/terrain/'+(2133+x)+'-'+(1454+y)+'.png').removeAlpha().raw().toBuffer()
 for(let i=0;i<65536;i++)field[x*256+(i&255)+n*(y*256+(i>>8))]=bytes[3*i]*256+bytes[3*i+1]-32768+bytes[3*i+2]/256
}
const rad=Math.PI/180,res=40075016.7*Math.cos(46.0207*rad)/1048576
const cx=(2136.167538-2133)*256,cy=(1456.861128-1454)*256
const sat=x=>Math.max(0,Math.min(1,x))
function sample(data,x,y){
 const a=x|0,b=y|0,i=b*n+a,u=x-a,v=y-b
 return (data[i]*(1-u)+data[i+1]*u)*(1-v)+(data[i+n]*(1-u)+data[i+n+1]*u)*v
}
// Add small-scale relief below the effective resolution of the DEM. Keep
// large landforms fixed and leave the valley floor smooth.
let seed=42367
const cells=Float32Array.from({length:65536},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5)
function crease(x,y){
 const u=x%1,v=y%1,a=x|0,b=y|0
 const v0=cells[(a&255)+256*(b&255)],v1=cells[(a+1&255)+256*(b&255)]
 const v2=cells[(a&255)+256*(b+1&255)],v3=cells[(a+1&255)+256*(b+1&255)]
 return Math.abs((v0+(v1-v0)*u)*(1-v)+(v2+(v3-v2)*u)*v)
}
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const k=x+n*y,j=field[k]
 const u=x+j*.0041,v=y+j*.0054
 const fracture=crease(u*.099,v*.083)*148+crease(v*.237,u*.24)*82+crease(u*.51,v*.451)*48+crease(u*.966,v*.89)*24
 field[k]+=sat((j-1750)/1020)*(47-fracture)*1.34
}
const lightY=.31,sun=.265
for(let x=n-1;x>=0;x--)for(let y=0;y<n;y++){
 const k=y*n+x
 const next=x<n-1&&y<n-1?occluder[k+1]*(1-lightY)+occluder[k+n+1]*lightY-sun*res:0
 occluder[k]=Math.max(field[k],next)
}
const raw=Buffer.alloc(W*H*4)
const yaw=+(process.argv[2]??-148),eye=+(process.argv[3]??1930)
console.log('valley',sample(field,cx,cy),'eye',eye)
for(let u=0;u<W;u++){
 const a=tau*(u/W-.5)+rad*yaw,dx=Math.sin(a),dy=-Math.cos(a)
 let filled=H
 // Ease the foreground down to a valley apron. Starting at a fixed
 // distance on a hillside would smear a single sample down the frame.
 for(let d=41;d<653&&filled>0;d+=.34){
  const x=cx+d*dx,y=cy+d*dy
  const f=sat((d-41)/106)
  const z=1660+(sample(field,x,y)-1660)*f*f*(3-2*f)
  const v=Math.max(0,Math.round(582-(z-eye)*W/(res*d*tau)))
  if(v>=filled)continue
  const sx=(sample(field,x+.6,y)-sample(field,x-.6,y))/(1.2*res)
  const sy=(sample(field,x,y+.6)-sample(field,x,y-.6))/(1.2*res)
  const steep=Math.hypot(sx,sy)
  const direct=sat((sun-sx-lightY*sy)/Math.sqrt(1+steep**2)*1.37+.07)
  const shade=sat(1-(sample(occluder,x,y)-sample(field,x,y))/77)*(.38+.62*f)
  const light=direct*shade
  const snow=sat(1+(z-2660)/1060-(steep-.36)*2.76)
  const trees=sat((2520-z)/350)
  const haze=sat(.095+d*.00046+.34*sat((3100-z)/1100))
  const tint=[0,0,0]
  for(let i=0;i<3;i++){
   const ice=[116,155,209][i]+[184,101,14][i]*light
   const stone=[38,57,99][i]+[217,129,68][i]*light
   const pine=[20,53,77][i]+[120,89,45][i]*light
   const color=(ice*snow+stone*(1-snow))*(1-trees)+pine*trees
   tint[i]=Math.min(255,Math.round(color*(1-haze)+[194,203,229][i]*haze+[16,5,0][i]*shade))
  }
  for(let j=v;j<filled;j++){
   const k=(j*W+u)*4
   raw[k]=tint[0];raw[k+1]=tint[1];raw[k+2]=tint[2];raw[k+3]=255
  }
  filled=v
 }
}
fs.mkdirSync('public/scenic',{recursive:true})
await sharp(raw,{raw:{width:W,height:H,channels:4}}).webp({quality:95,effort:5}).toFile('public/scenic/snow0.webp')
