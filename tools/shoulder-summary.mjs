import fs from 'node:fs'
for(const {i,arm,body,rows} of JSON.parse(fs.readFileSync(process.argv[2]))){
 const hit=rows.filter(r=>!r.f),bad=rows.filter(r=>r.cross)
 console.log(i,arm,body,'total',rows.length,'cross',bad.length,'pairs',bad.reduce((a,b)=>a+b.cross,0),'jump',Math.max(...rows.map(r=>r.jump)),'deg',Math.max(...rows.map(r=>r.deg)),'bend',Math.max(...rows.map(r=>r.bend)),'hit',hit.map(r=>[r.x,r.sh[2],r.bend,r.contact?.toFixed(2)]))
 if(bad.length)console.log('worst',bad.sort((a,b)=>b.cross-a.cross)[0])
}
