import fs from 'node:fs'
import assert from 'node:assert/strict'
const file=process.argv[2]||'intersections'
const tests=JSON.parse(fs.readFileSync('qa/v2/'+file+'.json'))
assert.deepEqual(tests.map(x=>x.i),[1,2])
for(let r of tests){
 const a=r.records.filter(t=>t.cross)
 const total=a.reduce((n,t)=>n+t.cross,0)
 console.log('player',r.i,'triangles',r.cloth,r.legs,'frames',r.records.length,'with intersections',a.length,'triangle pairs',total)
 assert.ok(r.cloth>5000&&r.legs>1000,'mesh selection')
 if(a.length)console.log(a.sort((x,y)=>y.cross-x.cross).slice(0,3))
 if(file==='stress'){
  assert.equal(r.records.length,1373)
  if(total>0)process.exitCode=1
 }
}
