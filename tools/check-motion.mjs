import assert from 'node:assert/strict'
import fs from 'node:fs'
const data=JSON.parse(fs.readFileSync('qa/v2/drills.json'))
for(const s of data){
 assert.equal(s.shots.length,16)
 assert.ok(s.slides>600&&s.slipMM<1&&s.jumps===0&&s.lift>.03)
 assert.ok(s.grip[0]>7&&s.grip[1]<-7)
 assert.ok(Math.abs(Math.min(...s.sole)-4)<=2)
 assert.ok(s.shots.every(a=>a.valid&&a.mm<1&&a.facing>.7&&a.bend<65))
 assert.ok(s.worst[0]<70)
 const v=s.shots.filter(a=>a.kind!=='serve')
 console.log({player:s.i,meanDepth:-v.reduce((sum,a)=>sum+a.z,0)/v.length,frames:s.samples,shots:s.shots.length,maxMm:Math.max(...s.shots.map(a=>a.mm)),locked:s.slides,worstDegrees:s.worst[0]})
}
assert.equal(data.length,3)
