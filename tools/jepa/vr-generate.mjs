// Offline synthetic VR receives. The opponent sends a ball first. A motor
// plan targets a noisy estimate of its arrival, never a prescribed collision.
import fs from 'node:fs'
import {Euler,Vector3 as V,Quaternion} from 'three'
import {pose,preset,aim,clamp,fly,state,surface,STEP,predict,kits} from '../../src/physics.js'
import {mapping} from '../../src/controls.js'
import {Match} from '../../src/game.js'
import {observe} from '../../src/observations.js'
import {bodyFrame,WIDTH} from '../../src/body-observation.js'

const folder='qa/vr-motion',fps=72,dt=1/fps
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t))
const profileCount=Number(process.argv[2]||144),attempts=Number(process.argv[3]||160)
if(!Number.isInteger(profileCount)||!Number.isInteger(attempts)||profileCount%24||attempts%8||profileCount<24||attempts<8)throw Error('Use multiples of 24 profiles and 8 attempts')
fs.mkdirSync(folder,{recursive:true})
let seed
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const rand=(l,h)=>l+(h-l)*rnd()
const jitter=()=>rnd()+rnd()+rnd()-1.5
const e=new Euler(),dir=new V(),tmp=new V(),identity=pose()
const local=new V(),inverse=new Quaternion()
const eye=(head,p,ipd,limit,side)=>{
 local.subVectors(p,head.p).applyQuaternion(inverse.copy(head.q).invert())
 local.x-=ipd*side*.5
 const z=-local.z
 return [local.x/Math.max(.03,z)/limit,local.y/Math.max(.03,z),z>.03&&Math.abs(local.x)<z*limit&&Math.abs(local.y)<z?1:0]
}
function profile(id){
 seed=0xb7012+id*257
 const s=preset(),kit=kits[Math.floor(rand(0,6))]
 s.hand=id%2?-1:1;s.grip=Math.floor(rand(0,4))
 s.xyz=[...Array.from({length:3},()=>rand(-18,18)),...Array.from({length:3},()=>rand(-8,8))]
 s.assist=(id>>1)%3;s.blade=kit[1];s.fh=kit[2];s.bh=kit[3]
 s.batSize=[100,110,120,120,130][Math.floor(rand(0,5))]
 s.tableHeight=62+Math.floor(rand(0,28));s.tableSize=85+5*Math.floor(rand(0,10))
 s.mode=1;s.level=4
 const rest=pose()
 mapping({...s,xyz:s.xyz.map(a=>a+rand(-4,4))},identity,rest)
 const style=Math.floor(id/6)%4
 return {id,s,style,reach:rand(.63,.79),eyeHeight:rand(1.44,1.81),ipd:rand(.057,.071),
  fov:rand(.83,1.08),lag:rand(.025,.115),error:rand(.018,.064),blend:rand(.3,.82),
  balance:style===0?rand(.02,.16):rand(.5,1.1),rest:rest.q.invert(),home:rand(-.05,.16)}
}
const physical=(b,p)=>{for(const k of ['p','v','w'])b[k].copy(p[k])}
function feed(g){
 const b=g.ball,c=g.court
 b.p.set(rand(-.5,.5),rand(.95,1.28)+c.dy,-1.55-c.dz)
 b.w.set(rand(-85,130),rand(-76,76),rand(-12,12))
 b.v.copy(aim(b.p,rand(-.55,.55)*c.scale,rand(.5,1.05)*c.scale,b.w,rand(3.5,7.3),c))
 // Project a noisy meeting point in front of the player's end line.
 const est=state(),point=new V(),zTarget=c.L+rand(-.16,.19)
 physical(est,b)
 let bounced=false
 for(let k=1;k<420;k++){
  const z=est.p.z
  fly(est,STEP)
  const event=surface(est,z,c)
  if(event==='dead'||event==='net')return
  if(event==='table'){
   if(bounced)return
   bounced=true
  }
  if(bounced&&est.p.z>=zTarget){
   if(k*STEP<.36||est.p.y<c.H+.038||Math.abs(est.p.x)>.89)return
   return {point:point.copy(est.p),arrival:k*STEP}
  }
 }
}
function plan(person,g,pair){
 const {s,error}=person,hand=s.hand
 let track
 for(let tries=0;tries<12&&!track;tries++)track=feed(g)
 if(!track)throw Error('No playable incoming ball')
 const goal=track.point
 goal.x+=jitter()*error;goal.y+=jitter()*error;goal.z+=jitter()*error
 const bh=goal.x*hand<rand(-.17,.065)
 const mode=pair%4,raised=mode===1||mode===2
 const timing=track.arrival+rand(-.019,.019)
 const yaw=goal.x*.15+rand(-.18,.18),pitch=rand(-.11,.22)
 const roll=hand*(bh?1:-1)*rand(.6,1.15)
 const face=new Quaternion().setFromEuler(e.set(pitch,yaw,roll,'YXZ'))
 if(bh)face.multiply(new Quaternion().setFromAxisAngle(new V(0,1,0),Math.PI))
 const wrist=face.multiply(person.rest)
 const target=pose()
 target.q.copy(wrist)
 const offset=pose()
 mapping(s,target,offset)
 target.p.copy(goal).sub(offset.p);target.p.z+=.026
 const hard=rand(1.8,5.9),soft=rand(-.61,.7)
 const drive=rand(.44,2.28),cut=rand(-1.4,-.15)
 const lean=rand(.07,.21),side=rand(.12,.42)
 return {mode,raised,bh,hard,soft,drive,cut,lean,side,timing,target,roll,delay:rand(.06,.15),
  wind:rand(.15,.29),lift:raised?rand(.27,.53):rand(-.06,.15),bend:rand(-.17,.17),turn:rand(.12,.37),
  gait:rand(-.08,.08),late:rand(.062,.121),sweep:rand(-1.4,1.4),phase:rand(0,6.28)}
}
function withinReach(v,joint,r){
 tmp.subVectors(v,joint)
 if(tmp.lengthSq()>r*r)v.copy(joint).add(tmp.setLength(r))
}
const shoulder=new V(),root=new V(),wristTurn=new Quaternion(),noise=new Quaternion()
function player(person,plan,time,body,hard,ball,c){
 const {s,reach}=person,{target,timing,late,mode,phase}=plan
 const {head,main,free}=body,h=s.hand,t=time-timing
 const available=smooth((time-plan.delay)/Math.max(.16,timing-plan.delay-.06))
 const prep=smooth((t+.35)/.182)*smooth(-t/.183)
 const shift=plan.gait+available*clamp(.7*(target.p.x-h*.14),-.49,.49)
 // Pairs have identical preparations up to a late split on disguised shots.
 const masked=mode===1||mode===3
 const choose=smooth((t+(masked?late:.245))/(masked?late:.185))
 const show=plan.raised?1:.23
 const effort=show+(Number(hard)-show)*choose
 const move=person.style===2?show:person.style===3?.68:.83*effort+.17*show
 const touch=plan.soft+(plan.hard-plan.soft)*effort
 const sweep=Math.tanh(t/.077)*.077
 const turn=h*(plan.bh?-1:1)*plan.turn*(prep+.7*move*Math.tanh(-t/.19))
 const follow=smooth((t+.095)/.237)
 const tuck=.049*available+plan.lean*(.34*prep+.38*follow*move)
 root.set(shift,person.eyeHeight-.23-tuck,c.L+.42+person.home-.115*available-.09*follow*move)
 head.p.copy(root).add(tmp.set(.035*Math.sin(turn),.208,-.055-.046*move*follow))
 // Delayed head pursuit. This is HMD orientation, not measured eye gaze.
 dir.subVectors(ball,head.p)
 const hd=Math.hypot(dir.x,dir.z)
 const pitch=clamp(Math.atan2(dir.y,hd),-1.11,.48)
 const yaw=clamp(Math.atan2(-dir.x,Math.max(.15,-dir.z)),-.98,.98)
 wristTurn.setFromEuler(e.set(-.18+(pitch+.18)*person.blend,yaw*person.blend+.19*turn,-.08*shift,'YXZ'))
 head.q.slerp(wristTurn,1-Math.exp(-dt/person.lag))
 const gripH=h*(plan.bh?-1:1)
 const vy=plan.mode===0?plan.cut:plan.drive
 main.p.set(h*.19,root.y-.27,root.z-.34)
 tmp.copy(target.p)
 tmp.x+=gripH*plan.side*prep+plan.sweep*sweep
 tmp.y+=plan.lift*prep+vy*(.15+.85*effort)*sweep
 tmp.z+=plan.wind*prep-touch*sweep
 main.p.lerp(tmp,available)
 main.q.identity().slerp(target.q,available)
 wristTurn.setFromEuler(e.set(-.22*prep+.19*follow,turn+plan.bend*prep,gripH*(.21*prep-.18*follow),'YXZ'))
 main.q.premultiply(wristTurn)
 shoulder.copy(root).add(tmp.set(h*.182*Math.cos(turn),0,h*.182*Math.sin(turn)))
 withinReach(main.p,shoulder,reach)
 // The balance arm can be quiet, counterbalance, follow the fake, or
 // swing independently. Its pose is never used as a class label.
 const b=person.balance
 const gesture=person.style===3?Math.sin(phase+time*5)*.39:move*(prep+.64*(1-2*follow))
 free.p.copy(root).add(tmp.set(-h*(.25+b*(.084+.13*gesture)), -.24+b*(.07+.143*gesture),-.295-b*.18*gesture))
 free.q.setFromEuler(e.set(.2+b*gesture*.45,h*(.35-turn*.7+b*gesture*.33),h*(.4+b*gesture*.74),'YXZ'))
 shoulder.copy(root).add(tmp.set(-h*.182*Math.cos(turn),0,-h*.182*Math.sin(turn)))
 withinReach(free.p,shoulder,reach)
 for(const x of [head,main,free]){
  x.p.add(tmp.set(jitter(),jitter(),jitter()).multiplyScalar(.0016))
  x.q.multiply(noise.setFromEuler(e.set(.005*jitter(),.005*jitter(),.005*jitter())))
 }
}
const M=35,T=22,metaWidth=16
const total=profileCount*attempts
const raw=new Float32Array(total*M*WIDTH),eyeData=new Float32Array(total*M*6),meta=new Float32Array(total*metaWidth)
const series=new Float32Array(164*WIDTH),vision=new Float32Array(164*6)
const out=state(),body={main:pose(),head:pose(),free:pose()},prev=pose(),blade=pose()
let valid=0,hits=0,visible=0,seen=0
function attempt(person,trial){
 seed=0x51878c+person.id*26947+(trial>>1)*389
 const {s,id,style}=person
 const hard=trial%2===1
 const g=new Match(s,(event,d)=>{if(event==='hit'&&d.side===0)physical(out,g.ball)},()=>.5)
 g.start();g.server=0;g.serve=false;g.set('play');g.side=1;g.xr=true
 const c=g.court,b=g.ball,m=plan(person,g,trial>>1)
 const expected=Math.round(m.timing*fps)
 let frame=0,hit=-1,visibleFrames=0,label=null,depth=0,edge=0,speed=0
 body.head.q.identity()
 let stop=expected+12
 for(;frame<=stop;frame++){
  player(person,m,frame*dt,body,hard,b.p,c)
  mapping(s,body.main,blade)
  if(frame){
   const before=g.hits
   g.update(dt,prev,blade,false,body.free.p)
   if(g.hits>before){
    hit=frame;hits++;stop=hit+12
    speed=g.lastHit.speed;edge=Number(!!g.lastHit.edge)
    const dest=predict(out,false,1.54+c.dz,false,c)
    if(dest&&hit>=T&&dest.p.z<=-.72-c.dz){
     for(let i=0;i<600;i++){
      const z=out.p.z
      fly(out,STEP)
      const event=surface(out,z,c)
      if(event==='table'){
       if(out.p.z<0){depth=-out.p.z/c.scale;label=dest}
       break
      }
      if(event==='dead')break
     }
    }
   }
  }
  prev.p.copy(blade.p);prev.q.copy(blade.q)
  const k=frame*WIDTH
  observe(series,k,blade,b.p)
  series[k+1]-=c.dy;series[k+2]-=c.dz;series[k+7]-=c.dy;series[k+8]-=c.dz
  if(!bodyFrame(series,k+9,body.head,body.main,body.free,c))throw Error('Bad tracker')
  const left=eye(body.head,b.p,person.ipd,person.fov,-1),right=eye(body.head,b.p,person.ipd,person.fov,1)
  if(left[2]||right[2])visibleFrames++
  vision.set(left,frame*6);vision.set(right,frame*6+3)
 }
 const center=hit>=T?hit:expected
 if(frame>164||center<T||center+12>=frame)throw Error('Bad window '+[center,frame])
 const row=id*attempts+trial,base=(center-T)
 raw.set(series.subarray(base*WIDTH,(base+M)*WIDTH),row*M*WIDTH)
 eyeData.set(vision.subarray(base*6,(base+M)*6),row*M*6)
 if(label)valid++
 visible+=visibleFrames;seen+=frame
 meta.set([id,trial,s.hand,style,s.assist,m.mode,+hard,+m.bh,hit,+!!label,
  label?label.time:0,depth,label?label.p.x:0,speed,edge,visibleFrames/frame],row*metaWidth)
}
const profiles=[]
for(let id=0;id<profileCount;id++){
 const p=profile(id)
 profiles.push({...p,rest:undefined})
 for(let j=0;j<attempts;j++)attempt(p,j)
}
for(const [name,arr] of Object.entries({raw,eyes:eyeData,meta})){
 if(!arr.every(Number.isFinite))throw Error(name)
 fs.writeFileSync(folder+'/'+name+'.f32',Buffer.from(arr.buffer))
}
const manifest={profileCount,attempts,total,hits,valid,fps,T,M,WIDTH,metaWidth,visible:visible/seen,profiles}
fs.writeFileSync(folder+'/manifest.json',JSON.stringify(manifest))
console.log({total,hits,valid,visibility:visible/seen})
