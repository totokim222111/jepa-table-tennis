import fs from 'node:fs'
import assert from 'node:assert/strict'

const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const tracks=read(process.argv[2]??'qa/v2/continuity.json')
const poses=read(process.argv[3]??'qa/pose.json')
assert.equal(tracks.length,3)
assert.equal(poses.length,30)
assert.ok(poses.every(p=>Number.isFinite(p.mm)&&p.mm<1))
for(const group of tracks){
 for(const [key,stats] of Object.entries(group)){
  assert.ok(stats.peak[0]<22,key+' rotation exceeded 22 degrees in 1/72 s')
  assert.ok(stats.shift[1]<95,key+' travelled over 95mm in 1/72 s')
 }
 assert.ok(group.C_Hips.shift[1]<55)
 assert.ok(group.L_Hand.peak[0]<14)
}
const maximum=(key,name,column)=>Math.max(...tracks.map(row=>row[key][name][column]))
console.log({
 count:poses.length,poseErrorMm:Math.max(...poses.map(p=>p.mm)),
 freeHandDegrees:maximum('L_Hand','peak',0),
 pelvisMm:maximum('C_Hips','shift',1),
 kneeMm:Math.max(...['R','L'].map(side=>maximum(side+'_LowerLeg','shift',1)))
})
