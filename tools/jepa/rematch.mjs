// Repeat a fixed, real serve in the standard match engine (no exercise flag).
// Preserve the in-match memory between points. Isolate motion from score noise.
import {pose,preset,serveShot} from '../../src/physics.js'
import {StrokeJEPA} from '../../src/stroke-model.js'
import {StrokeMemory} from '../../src/stroke-memory.js'
import {styles} from '../../src/athlete.js'
import {Match} from '../../src/game.js'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
export function series({emit=()=>{},level=4,player=2,reads=true,learn=true,jitter=0,assist=2,tilt=0,fastTilt=0,drive=.32,advance=0,model=new StrokeJEPA(),sequence=['soft','soft','soft','soft','soft','fast','fast','fast','fast','soft']}={}){
 const rows=[]
 const g=new Match({...preset(),player,level,mode:1,assist},emit,()=>.5)
 const r=g.reader
 if(reads)r.model=model
 if(learn)r.memory=new StrokeMemory()
 g.start()
 const strike=g.aiStrike.bind(g)
 g.aiStrike=serving=>{
  if(!serving)return strike(false)
  const {p,v,w}=g.ball
  const shot=serveShot(p,1,.06,0,.2)
  v.copy(shot.v);w.copy(shot.w)
  g.stroke={at:g.clock,p:p.clone(),kind:'serve',back:true};g.hit(1,true)
 }
 const bounce=g.bounce.bind(g)
 let landing
 g.bounce=()=>{if(!g.side&&!g.bounces)landing=-g.ball.p.z;bounce()}
 for(const [i,type] of sequence.entries()){
  g.score=[0,0];g.tries=0;g.round()
  landing=null
  const a=pose(),b=pose(),row={n:i+1,type}
  for(let j=0;j<440&&g.rally<3&&g.phase!=='break';j++){
   const p=g.ball.p,u=g.side===1?Math.min(1,Math.max(0,(p.z-.75)/.7)):0
   const dy=(type==='low'?0:.48+jitter*Math.sin(i*8.8))*(1-u)**2
   const change=type==='fast'?drive*Math.max(0,(u-.73)/.27)**2:advance*Math.max(0,(u-.73)/.27)
   const pitch=(type==="fast"?fastTilt:tilt)*Math.min(1,Math.max(0,(u-.66)/.2))
   b.q.set(Math.sin(pitch/2),0,0,Math.cos(pitch/2))
   b.p.set(p.x+.35*jitter*Math.cos(i*1.4),p.y+dy,1.49+(.47+jitter*Math.cos(i*5.2))*(1-u)**2-change)
   const before=g.rally
   g.update(1/72,a,b,false)
   if(before===1&&g.rally===2)Object.assign(row,{cm:(g.aiZ+styles[player].home)*100,trust:g.plan?.trust,kmh:g.ball.v.length()*3.6,read:g.plan?.read,time:g.plan?.at-g.clock})
   a.p.copy(b.p);a.q.copy(b.q)
  }
  Object.assign(row,{landing,received:g.rally===3,learned:r.learned,speed:g.rally===3?g.ball.v.length()*3.6:0,strain:g.stroke?.strain})
  rows.push(row)
 }
 return rows
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const simple=['low','soft','fast']
 const actual={assist:0,tilt:.325,advance:.10,drive:.21,fastTilt:.125}
 const standard={assist:1,tilt:.18,advance:.1,drive:.26,fastTilt:.08}
 const summary={control:series({...actual,learn:false,sequence:['soft','soft','soft','soft','soft','soft','fast','fast','fast','fast']}),unassisted:series(actual),normal:series(standard),unassistedFixed:series({...actual,learn:false}),normalFixed:series({...standard,learn:false}),off:series({reads:false,learn:false,sequence:simple}),fixed:series({learn:false}),master:series(),jitter:series({jitter:.045}),players:{}}
 for(const player of [0,1,2])for(const level of [1,2,3,4])summary.players[player+'-'+level]=series({player,level})
 const text=JSON.stringify(summary,(_,v)=>typeof v==='number'?+v.toFixed(3):v,2)
 fs.writeFileSync('qa/v5/repetition.json',text)
 for(const name of ['unassisted','normal','master'])console.table(JSON.parse(text)[name])
}
