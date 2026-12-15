import fs from 'node:fs'
let data=JSON.parse(fs.readFileSync('qa/v2/continuity.json'))
for(let n of Object.keys(data[0]))console.log(n,data.map(r=>r[n].peak[0]+'° / '+r[n].shift[1]+'mm').join('  '))
for(let r of data)console.log(Object.entries(r).filter(([k,v])=>v.peak[0]>42).map(([k,v])=>[k,...v.peak]))
