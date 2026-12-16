import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Quaternion,Vector3} from 'three'
import {CourtAnchor} from '../src/anchor.js'
import {pose,preset} from '../src/physics.js'
import {standard} from '../src/dimensions.js'
import {StrokeReader} from '../src/anticipation.js'
import {BodyJEPA} from '../src/body-model.js'
import {BODY,WIDTH,bodyFrame,combine} from '../src/body-observation.js'
import vectors from './body-vectors.json' with {type:'json'}

test('body JS, offline EMA model and uncertainty agree on held-out samples',()=>{
 const net=new BodyJEPA()
 for(const ref of vectors){
  const guess=net.infer(new Float32Array(ref.raw))
  assert.ok(Math.abs(guess.forecast-ref.pressure)<1e-5)
  assert.ok(Math.abs(guess.forecastError-ref.sigma)<1e-5)
  assert.ok(Math.abs(guess.speedForecast-ref.speed)<1e-5)
 }
})
test('HMD is in court coordinates and expires without a viewer pose',()=>{
 const anchor=new CourtAnchor(new Group(),preset())
 anchor.bind({addEventListener(){},removeEventListener(){}})
 const position=new Vector3(.4,1.64,-.7),orientation=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.54)
 anchor.sample({getViewerPose:()=>({transform:{position,orientation}})},true)
 assert.ok(anchor.tracked&&anchor.head.q.angleTo(new Quaternion())<1e-6)
 assert.ok(anchor.head.p.distanceTo(new Vector3(0,1.64,1.79))<1e-6)
 anchor.sample({getViewerPose:()=>null},false)
 assert.equal(anchor.tracked,false)
})
test('wrist roll, off hand and handedness remain distinguishable',()=>{
 const head=pose(),grip=pose(),free=pose()
 head.p.set(.12,1.64,1.79);free.p.set(-.24,1.15,1.46)
 grip.q.setFromAxisAngle(new Vector3(0,0,1),.5)
 const v=new Float32Array(BODY*6),out=new Float32Array(WIDTH*6)
 assert.ok(bodyFrame(v,0,head,grip,free,standard))
 assert.ok(Math.abs(v[15]+Math.sin(.5))<1e-5)
 assert.ok(Math.abs(v[18]+.36)<1e-5)
 combine(out,new Float32Array(54),v,-1)
 assert.ok(Math.abs(out[27]-.36)<1e-5)
 free.p.x=NaN
 assert.ok(!bodyFrame(v,0,head,grip,free,standard))
})
function stream(missing,forecast){
 const r=new StrokeReader(),blade=pose()
 r.model={infer:()=>({x:.4,uncertainty:.12,depth:.8,eta:.435})}
 r.bodyModel={infer:x=>{assert.equal(x.length,216);return {forecast,forecastError:.11}}}
 const xr={head:pose(),grip:pose(),free:pose()}
 for(let i=0;i<12;i++){
  blade.p.set(.1,1,1.52)
  r.sample(i/72,blade,new Vector3(.1,1,.91+i*.044),.95,2,1,i===missing?null:xr,standard,1)
 }
 return r
}
test('only a complete pre-contact window changes the fore/aft step',()=>{
 const a=stream(-1,1),b=stream(-1,-1),c=stream(6,1)
 assert.ok(a.bodyReads>0&&a.push<0&&b.push>0)
 assert.equal(a.step,b.step)
 assert.equal(c.bodyReads,0)
 assert.equal(stream(5,1).bodyReads,0)
 assert.ok(Math.abs(c.push)<1e-7)
 a.clear();assert.equal(a.bodyWeight,0)
})
test('conflicting forecasts shorten the first step without instantly reversing it',()=>{
 for(const style of [0,1,2]){
  const r=new StrokeReader()
  const read=(t,depth,eta)=>r.accept({x:0,depth,eta,uncertainty:.25,forecast:-.735,forecastError:.276},
   {t,d:.95,lateral:.1,style,bodyValid:true})
  read(1,1,.21)
  const first=r.push
  assert.ok(first<0&&r.support>.15)
  read(1.08,.3,.8)
  assert.equal(r.push,first)
  read(1.3,.3,.8)
  assert.ok(r.push>0)
 }
})
