// The same recording can fit more than one exchange. Each character keeps
// a separate bag for each cue, plus a short history shared across cues.
export const events=['start','serve','effort','smash','rally','rescue','exhale','taunt','breath','win','wow','lose','fooled','read','short','blocked','match']
const scripts={
 chatjip:{
  warm:'start 16 13 10 11 15 rally2 serve2 43 45 46',
  serve:'serve serve2 16 10 11 15 12 13 43 46 37',
  attack:'smash2 10 11 12 rally rally2 13 15 effort win2 36 37',
  point:'win win2 35 36 37 13 12 32 10 rally2 11',
  surprise:'fooled 00 02 04 07 23 24 27 short wow breath',
  pressure:'breath breath2 exhale1 05 06 04 13 effort 23 rally2 12',
  read:'read 37 32 36 35 win2 23 10 12 13 11',
  praise:'wow wow2 07 20 24 25 27 lose 23 breath 06',
  end:'match 07 20 24 25 27 wow breath 06 lose'
 },
 gemhwang:{
  warm:'start 16 11 13 10 33 15 serve2 smash2 smash 41 43 45',
  serve:'serve serve2 16 11 13 10 33 15 smash2 smash 43',
  attack:'smash smash2 10 11 12 13 15 effort effort2 rally rally2 36',
  point:'win 30 31 33 35 36 37 14 12 15 rally',
  surprise:'fooled 01 02 short wow wow2 24 25 breath2 breath3 32',
  pressure:'breath breath2 breath3 exhale2 24 13 14 rally2 effort2 12 33',
  read:'read 30 31 32 36 37 35 10 13 11 smash2',
  praise:'wow wow2 24 25 lose 02 33 breath3 breath 12 15',
  end:'match 24 25 wow lose 33 breath3 breath 12 14'
 },
 claude:{
  warm:'start say68253 say74961 say74964 say68255 46 10 42 04 effort',
  serve:'10 12 14 46 03 32 smash effort say74964 say68255',
  attack:'smash 10 12 14 effort rally 32 03 30 read',
  point:'30 14 12 10 32 03 read taunt 50 effort rally',
  surprise:'fooled 51 00 02 03 04 short 50 lose lose2 breath 32',
  pressure:'breath 04 00 03 14 12 50 effort rally wow2 54',
  read:'read 30 32 03 10 12 14 smash effort rally',
  praise:'wow wow2 wow3 wow4 50 54 lose lose2 breath 03',
  end:'match wow wow2 wow3 50 54 lose lose2 breath 03'
 }
}
export function options(id,event,pool){
 const bank=scripts[id]
 const preferred={start:'warm',serve:'serve',smash:'attack',effort:'attack',rally:'attack pressure',win:'point',
  read:'read',fooled:'surprise',short:'surprise read',blocked:'praise',lose:'praise surprise',wow:'praise',
  taunt:'point read',breath:'pressure',rescue:'pressure',exhale:'pressure',match:'end'}[event]
 if(!bank||!preferred)return []
 const direct={blocked:id==='claude'?'wow4':'wow2',exhale:id==='chatjip'?'exhale1':id==='gemhwang'?'exhale2':'breath',rescue:id==='gemhwang'?'breath2':'breath'}[event]||event
 const lines=new Set([direct])
 if(id==='claude'){
  if(['lose','blocked','fooled','short'].includes(event))lines.add('say58251')
 }
 if(['win','read','rally','effort','taunt','match','breath','wow','rescue','lose','blocked'].includes(event)){
   const extra=event==='match'||event==='lose'||event==='wow'||event==='blocked'?'0124567':'0136'
   for(const n of extra)lines.add('say4'+(id==='claude'?'496':'123')+n)
  }
 for(const key of preferred.split(' ')){
  if(id==='claude'){
   if(['point','read','warm','serve','attack','end'].includes(key))lines.add('say58252')
   if(['pressure','praise','end','surprise'].includes(key))lines.add('say58255')
  }
  for(const tag of bank[key].split(' ')){
   lines.add(/^\d\d$/.test(tag)?'say'+tag[0]+(tag[0]==='5'?'372':id==='claude'?'496':'123')+tag[1]:tag)
  }
 }
 return [...lines].filter(k=>pool[k]&&(event==='taunt'||k!=='taunt')&&(event==='start'||k!=='start'))
}
export class Dialogue{
 constructor(random=Math.random){
  this.random=random;this.used=new Map();this.recent=new Map()
 }
 pick(id,event,pool){
  if(this.random()<.5)return null
  const all=options(id,event,pool)
  if(!all.length)return null
  const key=id+'/'+event
  const used=this.used.get(key)||new Set(),recent=this.recent.get(id)||[]
  let available=all.filter(k=>!used.has(k))
  if(!available.length){used.clear();available=all}
  // A different cue may have just spoken the last unused line.
  for(let i=0;i<=recent.length;i++){
   const fresh=available.filter(k=>!recent.slice(i).includes(k))
   if(fresh.length){available=fresh;break}
  }
  if(available[0]===recent.at(-1)&&available.length===1&&all.length>1){
   used.clear()
   available=all.filter(k=>!recent.includes(k))
   if(!available.length)available=all.filter(k=>k!==recent.at(-1))
  }
  const k=available[Math.floor(this.random()*available.length)]
  used.add(k);this.used.set(key,used)
  recent.push(k);if(recent.length>6)recent.shift()
  this.recent.set(id,recent)
  return k
 }
}
