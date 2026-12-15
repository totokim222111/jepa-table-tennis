// Isolated snapshot of the initial shipping candidate. Do not load user profiles.
import fs from 'node:fs'
import {Rules} from './rules.mjs'
import {Vector3 as V} from 'three'
const base='qa/v5/ablation'
const final=process.argv.includes('--final')
const dir=final?'../../src/':'../../'+base+'/'
const load=name=>import(dir+name+'.js')
const {Match}=await load('game')
const {moveAthlete,resetAthlete}=await load('athlete')
const {pose,preset,STEP}=await load('physics')
const {StrokeJEPA}=await load('stroke-model')
const source=fs.readFileSync(final?'src/stroke-model.js':base+'/stroke-model.js','utf8')
const models={off:null}
for(const name of ['supervised','variance']){
 fs.writeFileSync(base+'/'+name+'.js',source.replace('stroke-jepa.json',name+'.json'))
 models[name]=new (await import('../../'+base+'/'+name+'.js')).StrokeJEPA()
}
const w=JSON.parse(fs.readFileSync(base+'/linear.json','utf8'))
const helper=new StrokeJEPA()
models.linear={infer(f){
 const input=helper.prepare(f),v=w[54].slice()
 for(let i=0;i<54;i++)for(let j=0;j<3;j++)v[j]+=input[i]*w[i][j]
 return {x:Math.min(1.15,Math.max(-1.15,v[0])),depth:Math.min(1.37,Math.max(0,v[1])),eta:Math.max(.14,Math.min(1.65,v[2])),uncertainty:.25}
}}
models.joint=new StrokeJEPA()
if(!final)models.ship=new StrokeJEPA()
else models.rules=new Rules()
function data(name){const b=fs.readFileSync('qa/v5/'+name+'.f32');return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)}
const missing=pose();missing.p.x=5
const a=pose(),z=new V(0,0,1),n=new V(),b=new V()
function run(test,impacts,model,player,level){
 const g=new Match({...preset(),mode:1,level,player},()=>{},()=>.5)
 const r=g.reader
 r.model=models[model]
 const accept=r.accept.bind(r)
 if(!final&&model!=='ship')r.accept=(m,q)=>{q.windup=0;accept(m,q)}
 const N=test.length/320
 let returned=0,turned=0,quick=0,safe=0,steps=0,high=0,behind=0,short=0
 let returnSpeed=0,wrongWay=0,nFeint=0,feintReturns=0,work=0
 const result=new Uint8Array(N)
 for(let i=0;i<N;i++){
  const k=i*320
  g.start();g.server=0;resetAthlete(g);const home=g.aiZ;g.set('play');g.serve=false;g.side=1
  let peak=0
  if(r.model)for(let frame=0;frame<22;frame++){
   const j=k+5+frame*9
   a.p.fromArray(test,j);n.fromArray(test,j+3).normalize()
   a.q.setFromUnitVectors(z,n);b.fromArray(test,j+6)
   r.sample(g.clock,a,b,g.skill,player)
   peak=Math.max(peak,a.p.y)
   for(let s=0;s<5;s++){g.clock+=STEP;moveAthlete(g,STEP)}
  }
  if(test[k+4]<.55&&peak-test[k+5+22*9+1]>.29){
   short++;behind+=100*(home-g.aiZ)
  }
  if(Math.abs(g.aiX)>.025){steps++;if(g.aiX*test[k]<0)turned++}
  g.ball.p.fromArray(impacts,9*i)
  g.ball.v.fromArray(impacts,9*i+3)
  g.ball.w.fromArray(impacts,9*i+6)
  g.hit(0,false)
  const fast=test[k+3]>=9
  if(fast)quick++
  for(let f=0;f<140&&g.plan&&g.phase==='play';f++)g.update(1/72,missing,missing,false)
  if(test[k+2])nFeint++
  if(g.stroke&&!g.stroke.miss){
   returned++;result[i]=1;if(fast)safe++
   if(test[k+2])feintReturns++
   returnSpeed+=g.ball.v.length()*3.6;work+=g.stroke.strain||0
  }
 }
 return {model,player,level,N,returned,returnSpeed:returnSpeed/returned,load:work/returned,nFeint,feintReturns,turned,steps,quick,safe,short,backCm:short?+(behind/short).toFixed(3):null,result}
}
const report=[]
for(const [set,src] of [['test','impacts'],['feed-test','feed-impacts']]){
 const rows=data(set),imp=data(src)
 for(const [player,level] of [[2,4],[0,4],[1,4],[2,2],[2,1],[2,3]]){
  let ref
  const details={}
  for(const m of Object.keys(models)){
   const {result,...r}=run(rows,imp,m,player,level)
   details[m]=result
   if(m==='supervised')ref=result
   if(ref){
    r.won=result.reduce((s,v,j)=>s+Number(v>ref[j]),0)
    r.lost=result.reduce((s,v,j)=>s+Number(v<ref[j]),0)
   }
   report.push({set,...r})
   fs.writeFileSync(base+(final?'/current.json':'/play.json'),JSON.stringify(report,null,2))
   console.log(set,player,level,m,r.returned,r.turned,r.short,r.backCm,r.won,r.lost)
  }
  if(final&&player===2&&level===4){
   const names=Object.keys(details)
   const lines=Array.from(details.off,(_,i)=>[i,...names.map(key=>details[key][i])].join(','))
   fs.writeFileSync(base+'/'+set+'-returns.csv',[["id",...names].join(","),...lines].join("\\n").replaceAll("\\n","\n")+"\n")
  }
 }
}
