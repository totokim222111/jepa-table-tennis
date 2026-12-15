import {clamp} from './physics.js'

// Trigger the attack from the swept collision before return assistance.
// Velocities are m/s at the contact patch, spin is rad/s.
export function impactProfile(d){
 const edge=d.edge||d.radius>1
 const strength=clamp(((d.power??d.speed*.65)-.4)/10,0,1)
 const brush=clamp((d.slip??0)/8,0,1)
 const lift=d.lift??0,travel=d.swing??0
 const radius=d.radius??0, off=radius>.74
 const kind=edge?'edge':off?'outside':d.serve?'serve':d.kind==='touch'?'touch':
  d.kind==='smash'||(d.rawSpeed>9&&travel>3.65&&strength>.60&&lift<2.1)?'smash':
  d.kind==='cut'||lift<-.75&&brush>.15?'cut':
  d.kind==='drive'||(lift>.91&&travel>1.28&&brush>.14)?'drive':
  d.rawSpeed<3.8&&travel<1.65?'touch':
  travel<.95&&strength>.25?'block':'flat'
 const rubber=d.rubber??0
 const hard=clamp(((d.hardness??45)-43)/20, -.6,.6)
 const stiffness=[1,1.03,1.06,1.09,.94][d.blade??0]
 const stiff=stiffness*(1+hard*.12+.05*(2-(d.sponge??2)))
 const grip=[1,1.08,1.15,.79,.65,.54][rubber]??1
 // Each pair is an amplitude and a duration in ms. Later lobes model
 // the short aftershock at the rim and the longer brush along the rubber.
 let peak=.17+.69*Math.sqrt(strength),length=13+strength*10,tail=0,tailMs=0,gap=0
 switch(kind){
  case 'touch':peak*=.54;length=12;break
  case 'block':peak*=.95;length=15;break
  case 'serve':peak*=.83;length=17;tail=peak*.26;tailMs=9;break
  case 'smash':peak=.85+.15*strength;length=23;tail=peak*.39;tailMs=15;gap=4;break
  case 'drive':peak*=.89;length=14;tail=peak*(.32+.24*brush)*grip;tailMs=18+12*brush;break
  case 'cut':peak*=.71;length=11;tail=peak*.58*grip;tailMs=25+11*brush;break
  case 'outside':peak*=.82;length=14;tail=peak*.53;tailMs=14;gap=7;break
  case 'edge':peak=.46+.5*strength;length=13;tail=peak*.7;tailMs=18;gap=12;break
 }
 const haptic=[clamp(peak*stiff,0,1),Math.round(length/stiff),clamp(tail,0,1),Math.round(tailMs),gap]
 const pitch=clamp((.94+strength*.14+radius*.04)*stiff,.83,1.24)
 const gain=(.52+.48*Math.sqrt(strength))*(kind==='touch'?.55:kind==='smash'?1.08:1)
 return {kind,strength,brush,grip,pitch,gain,haptic}
}

function pulse(pad,amplitude,duration){
 try{
  const h=pad?.hapticActuators?.[0]??pad?.vibrationActuator
  const op=h?.pulse?h.pulse(amplitude,duration):h?.playEffect?.('dual-rumble',
   {duration,startDelay:0,strongMagnitude:amplitude,weakMagnitude:amplitude*.77})
  op?.catch?.(()=>{})
 }catch{} // Tracking can disappear between the hit and the device call.
}
export class Haptics{
 constructor(s){this.s=s;this.tasks=new Map()}
 stop(){
  for(const [pad,delay] of this.tasks){clearTimeout(delay);pulse(pad,0,1)}
  this.tasks.clear()
 }
 play(pad,[peak,ms,tail,tailMs,gap]){
  if(!pad)return
  clearTimeout(this.tasks.get(pad))
  this.tasks.delete(pad)
  if(!this.s.haptic)return
  const scale=clamp(this.s.haptic/100,0,1)
  pulse(pad,peak*scale,ms)
  if(!tail)return
  const due=performance.now()+ms+gap
  const handle=setTimeout(()=>{
   if(this.tasks.get(pad)!==handle)return
   this.tasks.delete(pad)
   if(performance.now()-due>20||pad.connected===false||!this.s.haptic)return
   pulse(pad,tail*scale,tailMs)
  },ms+gap)
  this.tasks.set(pad,handle)
 }
}
