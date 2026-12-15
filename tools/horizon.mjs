// Two parallax rings, made offline at the headsets' texture-width budget.
import sharp from 'sharp'
let seed=541,rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const w=4096,h=512
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v*(1-t)+b[i]*t))
for(let layer=0;layer<2;layer++){
 const data=Buffer.alloc(w*h*4)
 function at(x,y,c){
  if(y<0||y>=h)return
  const i=4*((y|0)*w+((x|0)+w)%w)
  for(let k=0;k<3;k++)data[i+k]=c[k]
  data[i+3]=255
 }
 const box=(x,y,l,r,c)=>{for(let i=0;i<l;i++)for(let j=0;j<r;j++)at(x+i,y+j,c)}
 if(!layer){
  for(let x=0;x<w;x++){
   const u=x*2*Math.PI/w
   for(let l=0;l<4;l++){
    const low=[[246,169,148],[206,123,144],[153,96,137],[96,72,121]][l]
    const top=146+l*31+22*Math.sin(6*u+l)+13*Math.sin(15*u)+9*Math.cos(23*u+2*l)+2*Math.sin(130*u)+22*Math.cos(2*u-l)+rand()*1.7
    for(let y=Math.floor(top);y<h;y++)at(x,y,mix(low,[255,177,139],Math.min(.38,(y-top)*.004)))
   }
  }
 }else{
  for(let l=0;l<3;l++){
   const base=311+l*6
   for(let x=0;x<w;){
    const dx=x-2048
    const far=1-Math.exp(-(dx*dx)/15500)
    const wide=Math.floor(9+l*7+rand()*(15+l*8))
    const block=26+Math.sin(x/71)*11+Math.cos(x/99)*9
    const high=30+Math.floor((block+rand()*55+rand()**5*78)*far*(1.07-l*.17))
    const tint=rand()*.21
    const color=mix([[126,91,134],[72,67,116],[32,49,91]][l],[158,123,145],tint)
    const warm=mix(color,[255,147,91],.30+.11*rand())
    const edge=wide*(dx< -285?.72:.23)
    const y=base-high
    box(x,y,wide,high,color)
    box(x+(dx< -285?edge:0),y,dx< -285?wide-edge:edge,high,warm)
    box(x+3,y-5,wide*.52,6,color)
    if(high>80){
     box(x+wide*.62,y-19,1,20,color);box(x+wide*.62,y-19,2,2,[255,112,102])
     box(x+1,y,wide-2,1,[254,194,127])
    }
    for(let j=y+5;j<base-3;j+=5){
     let on=rand()<.065
     for(let i=2;i<wide-2;i+=4){
      const lit=on||rand()<.29
      const c=lit?rand()<.47?[255,204,137]:[169,185,228]:[32,33,73]
      box(x+i,j,2,2,mix(color,c,lit?.43+l*.155:.32))
     }
    }
    x+=wide+Math.floor(rand()*5)
   }
  }
  // Suspension bridge over the bay. Lights are baked, with no per-frame point lights.
  for(const start of [220,1290,2133,2950,3470]){
   const dark=[54,44,84],light=[255,210,139],span=273
   for(let n=0;n<=span;n++){
    const top=259-116*((n-span/2)/(span/2))**2
    if(n%13===0)box(start+n,top,1,284-top,dark)
    box(start+n,top,2,3,dark)
    if(n%8===0)box(start+n,top,2,2,light)
    box(start+n,283,1,7,dark)
    if(n%11<4)box(start+n,284,1,2,light)
   }
   for(let i of [0,span]){
    const x=start+i
    box(x-5,140,11,164,dark);box(x-5,142,2,154,[211,130,110])
    box(x-2,131,4,10,dark);box(x-2,130,4,3,[255,78,88])
    box(x-8,149,17,4,dark);box(x-7,157,15,2,light)
   }
  }
  for(let y=323;y<h;y++)for(let x=0;x<w;){
   const n=3+Math.round(rand()*26)
   const t=rand()*.16+.68*Math.exp(-(((x-1730)/(85+rand()*137))**2))
   box(x,y,n,1,mix([50,66,122],[255,162,108],t));x+=n
  }
 }
 await sharp(data,{raw:{width:w,height:h,channels:4}}).webp({quality:96}).toFile('public/bay'+layer+'.webp')
}
