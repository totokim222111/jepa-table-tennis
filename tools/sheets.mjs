import sharp from 'sharp'
for(const n of ['base','final']){
 const file=m=>'qa/v2/'+n+'-'+m+'.png'
 const layers=[]
 for(const [m,left,top,width] of [['court',0,0,1440],['hands',0,900,706],['pose',710,900,730]]){
  const input=await sharp(file(m)).resize(width).png().toBuffer()
  layers.push({input,left,top})
 }
 await sharp({create:{width:1440,height:1506,channels:3,background:'#081438'}}).composite(layers).png().toFile('qa/v2/'+n+'.png')
}
