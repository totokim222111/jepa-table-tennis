import {pose,preset} from '../../src/physics.js'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {Match} from '../../src/game.js'
import {styles} from '../../src/athlete.js'
import fs from 'node:fs'
const results=[]
for(const player of [0,1,2])for(const stage of [0,1,2]){
 const g=new Match({...preset(),player},()=>{},()=>.5)
 g.reader.model=new StrokeJEPA()
 if(player===2&&stage===1){let old=g.reader.accept.bind(g.reader);g.reader.accept=(m,r)=>{old(m,r);console.log('max',g.reader.raised.toFixed(2),'height',b.p.y.toFixed(2),'drop',r.windup.toFixed(2),'pred',m.eta.toFixed(2),'push',g.reader.push.toFixed(3),'sq',g.reader.confidence.toFixed(2), 'ai',g.aiZ.toFixed(3))}};g.start(false,.31,{stage})
 const a=pose(),b=pose()
 let behind=0,approach=0,front=0,brake=0
 for(let j=0;j<600&&g.phase!=='done';j++){
  const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
  b.p.set(p.x,p.y+(stage?.48*(1-u)**2:0),1.49+(stage?.47:.16)*(1-u)**2)
  if(stage===2){
   const yaw=u>.79?-.22:.18
   b.q.set(0,Math.sin(yaw/2),0,Math.cos(yaw/2))
  }
  if(stage===0)b.p.z-=.085*u*u
  g.update(1/72,a,b,true)
  a.p.copy(b.p);a.q.copy(b.q)
  if(g.rally===1)behind=Math.min(behind,g.aiZ+styles[player].home)
  if(g.rally===2){approach=Math.max(approach,g.vz);front=Math.max(front,g.aiZ+styles[player].home);brake=Math.max(brake,g.brake)}
 }
 const h=g.exercise.hit
 results.push({player,stage,reason:g.reason,ready:h?.ready,side:h?.x,net:h?.z,push:h?.push,bounce:h?.bounce,landingX:h?.landed,behind,front,approach,brake})
}
const tidy=JSON.parse(JSON.stringify(results,(k,v)=>typeof v==='number'?+v.toFixed(3):v,2))
console.table(tidy)
fs.writeFileSync('qa/v5/lessons.json',JSON.stringify(tidy,null,2))
