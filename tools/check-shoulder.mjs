import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const files=['shouldercheck','shoulderwide']
for(const file of files){
 const data=JSON.parse(readFileSync('qa/v2/'+file+'.json','utf8'))
 assert.deepEqual(data.map(row=>row.i),[0,1,2])
 for(const {i,arm,body,rows} of data){
  const count=file==='shouldercheck'?5:6
  assert.ok(arm>1000&&body>7000,'check skin weight classification')
  const contact=rows.filter(r=>r.f===0)
  assert.equal(contact.length,count)
  assert.ok(contact.every(r=>r.contact<1&&r.sh[2]>45),'contact must line up with a forward clavicle')
  assert.ok(rows.every(r=>Number.isFinite(r.bend)&&r.bend<65&&r.deg<10&&r.jump<14),'wrist or shoulder discontinuity')
  const bad=rows.filter(r=>r.cross>0)
  assert.equal(bad.length,0,JSON.stringify(bad[0]))
  for(const {x} of contact){
   const pass=rows.filter(r=>r.x===x)
   assert.ok(pass.length>40&&pass[0].sh[2]<16&&pass.at(-1).sh[2]<16)
   assert.ok(pass.some(r=>r.f<=-4&&r.sh[2]>26),'lead with the shoulder')
   assert.ok(pass.some(r=>r.f>=4&&r.sh[2]>40),'hold through follow-through')
  }
  console.log(file,i,contact.length,rows.length,'overlaps',bad.length,'max mm',Math.max(...contact.map(r=>r.contact)))
 }
}
