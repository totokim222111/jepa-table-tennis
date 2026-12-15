import test from 'node:test'
import assert from 'node:assert/strict'
import {Haptics,impactProfile} from '../src/feedback.js'
import {pose,preset,state,STEP,contact} from '../src/physics.js'
import {Match} from '../src/game.js'
import foley from '../src/foley.json' with {type:'json'}
const sleep=t=>new Promise(resolve=>setTimeout(resolve,t))
test('measured motion and impact geometry select nine distinct envelopes',()=>{
 const d={power:6,slip:4,swing:2,rawSpeed:6,radius:.2}
 const types={touch:{rawSpeed:3,swing:.5},serve:{serve:true},flat:{},block:{swing:.1},cut:{lift:-2},drive:{lift:2},smash:{power:10,swing:5,rawSpeed:12},outside:{radius:.82},edge:{radius:1.04}}
 const effects=new Set()
 for(const [kind,params] of Object.entries(types)){
  const p=impactProfile({...d,...params})
  assert.equal(p.kind,kind)
  const [a,b,c,e,g]=p.haptic
  assert.ok(a>0&&a<=1&&b>0&&c>=0&&c<=1&&e>=0&&b+g+e<65)
  effects.add(p.haptic.join())
 }
 assert.equal(effects.size,9)
 assert.ok(impactProfile({...d,hardness:50,blade:3}).pitch>impactProfile({...d,hardness:38,blade:4}).pitch)
 assert.equal(Object.values(foley).flat().length,32)
})
test('actual swept contacts preserve blade speed, slip, and off-centre information',()=>{
 for(const batSize of [100,120,160])for(const [dx,kind] of [[0,'drive'],[.06,'outside'],[.08,'edge']]){
  const b=state(),a=pose(),c=pose()
  const s={...preset(),batSize}
  b.v.set(0,0,5);b.p.set(dx*batSize/100,1,1.48)
  a.p.set(0,.996,1.51);c.p.set(0,1.004,1.505)
  const result=contact(b,b.p.clone().addScaledVector(b.v,-STEP),a,c,STEP,s)
  assert.equal(impactProfile(result).kind,kind)
  assert.equal(result.rubber,s.fh[0])
 }
})
test('empty swings have air only, auto serves have no physical impact',()=>{
 const events=[]
 const g=new Match(preset(),(k,v)=>events.push([k,v]))
 g.start();g.set('play');g.side=1
 const a=pose(),b=pose();a.p.set(-.5,1,1.6);b.p.set(-.5,1,1.49)
 g.update(1/72,a,b,false)
 assert.ok(events.some(([k])=>k==='swing')&&!events.some(([k])=>k==='hit'))
 g.feedback(0,true,{sweet:1,side:'fh'})
 assert.equal(events.at(-1)[1].physical,false)
})
test('haptic tails cancel on pause, support rumble fallback and respect mute',async()=>{
 const s={haptic:50},h=new Haptics(s),events=[]
 const pad={hapticActuators:[{pulse:(a,ms)=>events.push([a,ms])}]}
 h.play(pad,[.9,14,.6,18,5]);h.stop()
 await sleep(48)
 assert.deepEqual(events,[[.45,14],[0,1]])
 h.play({vibrationActuator:{playEffect:(k,v)=>events.push([k,v.strongMagnitude])}},[1,17,0,0,0])
 assert.deepEqual(events.at(-1),['dual-rumble',.5])
 s.haptic=0;h.play(pad,[.9,14,.6,18,5])
 assert.equal(events.length,3)
})
