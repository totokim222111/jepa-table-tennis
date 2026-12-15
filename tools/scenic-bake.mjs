// Offline landscape textures. Fixed seeds, no external photographs or fonts.
import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
if(process.platform==='win32'&&!process.env.NODE_OPTIONS?.includes('isolate-chromium.cjs'))throw Error('BrowserStation required')
const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
async function bake(name){
 const W=4096,TAU=Math.PI*2,snow=name.startsWith('snow'),near=name.endsWith('1')
 if(name==='snow0')throw Error('Use node tools/alpine.mjs for the relief layer')
 const H=snow?384:320
 let seed=82750+Number(near)*211+Number(snow)*794
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const sat=x=>Math.min(1,Math.max(0,x)),smooth=x=>x*x*(3-2*x)
 const lerp=(a,b,t)=>a+(b-a)*t
 const colors=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],sat(t)))
 const data=Float32Array.from({length:65536},()=>random())
 function noise(x,y,n=256){
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
  const a=(i%n+n)%n,b=(a+1)%n,r=(j&255)*256,s=((j+1)&255)*256
  return lerp(lerp(data[r+a],data[r+b],u),lerp(data[s+a],data[s+b],u),v)
 }

 const sheet=document.createElement('canvas')
 sheet.width=W;sheet.height=H
 const g=sheet.getContext('2d')
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 function poly(c,...a){
  g.fillStyle=c;g.beginPath()
  for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])
  g.closePath();g.fill()
 }
 function glow(x,y,r,c,alpha=1){
  const f=g.createRadialGradient(x,y,0,x,y,r)
  f.addColorStop(0,c);f.addColorStop(.27,c+'60');f.addColorStop(1,c+'00')
  g.save();g.globalAlpha=alpha;g.globalCompositeOperation='lighter'
  rect(x-r,y-r,2*r,2*r,f);g.restore()
 }
 function grad(x,y,z,w,...colors){
  const f=g.createLinearGradient(x,y,z,w)
  for(let i=0;i<colors.length;i++)f.addColorStop(i/(colors.length-1),colors[i])
  return f
 }
 function wrap(x,fn){
  for(const dx of [0,...(x<240?[W]:x>W-240?[-W]:[])]){
   g.save();g.translate(x+dx,0);fn();g.restore()
  }
 }
 // Draw at a wrapped cell using the same random sequence for both sides.
 function loop(x,fn){
  const start=seed
  wrap(x,()=>{seed=start;fn()})
 }
 if(name==='sky'){
  const n=512;sheet.width=sheet.height=n
  const img=g.createImageData(n,n)
  function field(x,y){
   let a=0
   for(let j=0;j<7;j++){
    const scale=4*2**j,i=(x/n*scale+scale)%scale,k=(y/n*scale+scale)%scale
    const dx=smooth(i%1),dy=smooth(k%1)
    const sample=(a,b)=>data[(((i|0)+a)%scale)*256+((k|0)+b)%scale]
    a+=lerp(lerp(sample(0,0),sample(1,0),dx),lerp(sample(0,1),sample(1,1),dx),dy)*.42*.59**j
   }
   return a
  }
  for(let i=0;i<n*n;i++){
   const x=i%n,y=i/n|0,t=field(x,y)
   img.data.set([t*255,(.5+(t-field(x-1,y-4))*3.33)*255,random()<.009?55+random()*200:0,255],i*4)
  }
  g.putImageData(img,0,0)
  return sheet.toDataURL('image/png').split(',')[1]
 }
 if(!snow){
  const quay=H-11
  if(!near){
   for(let i=0;i<3;i++){
    const hill=grad(0,110,0,314,...[['#293064','#6a6095'],['#302b5c','#493c78'],['#1f2853','#294579']][i])
    g.beginPath();g.moveTo(0,H)
    for(let x=0;x<=W;x++){
     const a=x*TAU/W
     const y=H-94+22*i-26*Math.sin(6*a+i)-12*Math.sin(a*13+1.6*i)-10*Math.cos(a*22+i)-8*noise(x/16,51*i)-3*random()
     g.lineTo(x,y)
    }
    g.lineTo(W,H);g.closePath();g.fillStyle=hill;g.fill()
   }
  }
  const bases=near?['#081a39','#121832','#152444','#10274c','#151c43']:['#233864','#343971','#243762','#333364']
  const lights=['#ffb271','#5ce1ff','#ffe7b3','#6c9dec','#d591ef','#ffc380']
  function tower(x,w,h,accent,special=false){
   loop(x,()=>{
    const y=quay-h
    const c=bases[Math.floor(random()*bases.length)],d=Math.floor(w*(.18+random()*.26))
    const side=w-d
    const b=1+random()*1.25,row=b+1.1,fc=lights[Math.floor(random()*lights.length)]
    const edge=near?'#66cbee':'#719acd'
    rect(0,y,w,h+9,grad(0,y,0,quay,c,near?'#0b102c':'#222853'))
    rect(0,y,d,h,'#0609217c')
    rect(0,y,w,1.1,edge+'9c')
    if(random()>.4){
     rect(d*.5,y-4,w*.54,4,c);rect(d*.5,y-4,w*.54,.65,accent)
    }
    const aerial=h>91||random()<.14
    if(aerial){
     rect(d,y-h*.084,.83,h*.084,c)
     rect(d-.32,y-h*.084,1.44,1.48,'#ff525d')
     glow(d,y-h*.084,5,'#ff2233',.42)
    }
    const horizontal=random()>.6,pattern=random()
    for(let j=y+3;j<quay-2;j+=row){
     const on=random()
     if(on<.22)continue
     g.globalAlpha=(near?.93:.7)*(.38+.62*random())
     if(horizontal&&on>.76)rect(d+1,j,side-2,.86,fc)
     else for(let i=1;i<w-.8;i+=b+1){
      if(random()<.58)continue
      rect(i,j,b*(pattern>.7?.58:.85),.65+b*.29,i<d?'#768ec7':random()>.19?fc:'#fff7cd')
     }
     g.globalAlpha=1
    }
    if(special||h>85&&random()>.35){
     const cx=random()>.5?d:w-.7
     rect(cx,y+.6,.88,h*.94,accent)
     rect(cx-1.75,y+1,4,h*.94,accent+'24')
     rect(0,y+.72,w,.93,accent)
     if(special)for(let l=0;l<3;l++)rect(d+2,y+3+l*2.4,side-4,1.3,accent)
     glow(cx,y,12,accent,.22)
    }
    if(random()>.7&&w>13){
     const yy=y+5+random()*h*.4
     rect(d,yy,side,4.2,accent+'bb')
     for(let j=0;j<6;j++)rect(d+1+j*side/7,yy+1,.9,2.3,'#ffdfd8')
     glow(w/2,yy,10,accent,.15)
    }
   })
  }
  for(let row=0;row<2;row++){
   for(let i=0;i<(near?226:327);i++){
    const x=(i+random())/(near?226:327)*W,a=(x-W/2)*TAU/W
    const cluster=.5+.24*Math.cos(a*7+2)+.19*Math.sin(a*13-2.3)+.11*Math.sin(a*17)
    const h=(near?19:38)+(row?37:119)*(.24+.76*cluster)*random()**1.15
    tower(x,5+random()*(near?22:16),h,random()>.5?'#43d3ff':'#ff629d')
   }
  }
  if(!near){
   // Slender towers with illuminated observation galleries.
   for(const [x,height] of [[1571,197],[2212,147],[523,215],[3418,189]]){
    const y=quay-height,accent='#ff6686'
    poly('#1e2c51',x-12,quay,x-3,y+37,x+3,y+37,x+12,quay)
    poly('#56dfff',x-4,quay,x-1.3,y+36,x-.5,y+36,x-1,quay)
    rect(x-.81,y,1.62,43,accent)
    for(let i=0;i<5;i++)rect(x-.9,y+6+i*6,1.8,3,'#fee4cf')
    for(const [dy,r] of [[31,4],[43,12],[61,7]]){
     rect(x-r,y+dy,2*r,6,'#201c52');rect(x-r,y+dy,2*r,1.5,'#fff2cd')
     rect(x-r+1,y+dy+4.5,2*r-2,1,accent)
     glow(x,y+dy,19,accent,.46)
    }
    glow(x,y,7,'#ff4749',.87)
   }
  }else{
   for(const [x,h,w] of [[1747,141,34],[2375,117,35],[2421,171,26],[2464,92,28],[1038,185,38],[364,142,38],[3507,128,32]]){
    tower(x,w,h,'#3bcfff',true);tower(x+w*.63,w*.74,h*.82,'#ff72a0',true)
   }
  }
  rect(0,quay-9,W,19,grad(0,quay-8,0,H,'#08173600','#08132e','#060f25'))
  for(let x=0;x<W;x+=random()*4+.55){
   const col=random()>.34?'#ffb467':'#7aecff',y=quay-random()*4
   rect(x,y,.7+random()*2,1.4,col)
   if(random()<.28)glow(x,y,4+random()*7,col,.39)
  }
 }
 if(name==='snow1'){
   // Fir stands. Their irregular outer branches have sky openings between
   // the needles, thin snow shelves and a warm side facing the sunrise.
   for(let row=0;row<4;row++){
    const col=['#7094ae','#416b84','#245169','#103451'][row]
    const yy=x=>{
     const a=x/W*TAU
     return 219+30*row+25*Math.sin(6*a+.55+row)+31*Math.cos(a*8+.2*row)-18*noise(32*x/W,row,32)
    }
    const base=grad(0,179,0,H,col,'#95b6c8')
    for(let x=0;x<W;x++)rect(x,yy(x),1,H,base)
    for(let i=0;i<[2380,1600,900,510][row];i++){
     const x=random()*W,y=yy(x)+random()*36+2
     const h=(9+row*8+row*row*7)*(.45+random()*.83)
     const size=h*(.115+.073*random())
     loop(x,()=>{
      g.translate(0,y)
      const color=colors([[99,137,160],[69,103,132],[29,63,88],[15,42,65]][row],[129,178,197],random()*.32)
      const dark='rgb('+color.join(',')+')'
      rect(-h*.009,-h,.019*h,h+4,dark)
      poly(dark,0,-h,-size*.43,0,size*.43,0)
      for(let j=19;j>0;j--){
       const t=j/20,w=size*Math.sqrt(t)*(.57+random()*.5)
       const level=h*(t-1)
       for(let side of [-1,1]){
        const r=side*w*(.7+.38*random())
        const l=level+(.069+.066*random())*h
        poly(dark,0,level-.067*h,r,l,.65*r,l-.01*h,.4*r,l+.012*h,0,l-.028*h)
        const light=side<0&&random()<.46?'#f5e9df':random()<.5?'#afcfe0':'#729fbb'
        if(random()<.55)poly(light,0,level-.052*h,r*.92,l-h*.025,r*.63,l-.039*h,0,level+.001*h)
       }
      }
     })
    }
   }
 }
 return sheet.toDataURL('image/png').split(',')[1]
}
try{
 const page=await browser.newPage()
 fs.mkdirSync('public/scenic',{recursive:true})
 for(const name of process.argv.slice(2)){
  const canvas=await page.evaluate(bake,name)
  const info=await sharp(Buffer.from(canvas,'base64')).webp({lossless:name==='sky',quality:93,alphaQuality:96,effort:5}).toFile('public/scenic/'+name+'.webp')
  console.log(name,info.width,info.height,info.size)
 }
 await page.context().close()
}finally{await browser.close()}
