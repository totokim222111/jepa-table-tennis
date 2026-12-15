// Metres inside the simulation, percentages and centimetres in saved settings.
// Only the playing surface changes size. Tracked metres stay 1:1.
export const R=.02
export const ranges={tableSize:[85,130,5],tableHeight:[60,90,1],batSize:[80,160,5]}
export const defaults={tableSize:100,tableHeight:76,batSize:120,offset:0,rebound:100,acceleration:100}
function value(s,key){
 const [lo,hi,step]=ranges[key],x=s?.[key]
 return Number.isFinite(x)?Math.max(lo,Math.min(hi,step*Math.round(x/step))):defaults[key]
}
export function resizeSetting(s,key,dir){
 s[key]=value({[key]:value(s,key)+dir*ranges[key][2]},key)
}
export function restoreSizes(s,old){
 // Version 2 had a single world scale and a 100% racket by default.
 if(old.courtVersion!==3){
  s.tableSize=old.s?.worldSize??defaults.tableSize
  s.tableHeight=defaults.tableHeight
  if(s.batSize===100)s.batSize=defaults.batSize
 }
 delete s.worldSize
 for(const key of Object.keys(ranges))s[key]=value(s,key)
}
export const batScale=s=>value(s,'batSize')*.01
export function measure(s){
 const scale=value(s,'tableSize')/100,top=value(s,'tableHeight')/100
 const L=1.37*scale,W=.7625*scale,H=top+R
 return Object.freeze({scale,top,L,W,H,NET:top+.1525,dy:top-.76,dz:L-1.37,
  bladeZ:L+.07,bladeY:H+.066})
}
export const standard=measure()
