import fs from 'node:fs'
for(const r of JSON.parse(fs.readFileSync('qa/v2/drills.json'))){
 const {shots,...rest}=r
 const round=t=>JSON.parse(JSON.stringify(t,(_,n)=>typeof n==='number'?+n.toFixed(3):n))
 console.log(round(rest))
 console.table(round(shots.filter(s=>s.valid||s.kind)))
}
