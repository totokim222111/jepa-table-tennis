import {clamp,lerp} from './physics.js'

// Distance from the net in metres. Each player plans a contact depth and
// moves both feet toward the corresponding stance before the ball arrives.
export const styles=[
 {depth:1.54,home:1.99,width:.264,fore:.43,back:.132,pace:1,accel:1,delay:1,wind:.36,finish:.46,hold:.019},
 {depth:1.19,home:1.74,width:.249,fore:.387,back:.121,pace:1.16,accel:1.21,delay:.73,wind:.245,finish:.314,hold:.013},
 {depth:2.08,home:2.32,width:.293,fore:.458,back:.155,pace:1.02,accel:.97,delay:.96,wind:.405,finish:.57,hold:.026}
]
export const ease=x=>(x=clamp(x,0,1),x*x*(3-2*x))
function shoe(side,s,z){
 return {side,x:side*s.width,z:z+.068*side,lift:0,phase:1,load:.5,yaw:side*.16}
}
export function resetAthlete(g){
 const s=styles[g.s.player]
 g.aiX=g.server?(g.s.player===2?.533:.101):0;g.aiZ=(g.server?-1.94:-s.home)-(g.court?.dz??0)
 g.moving=g.vz=g.ax=g.az=g.brake=g.land=g.split=0
 g.feet=[shoe(-1,s,g.aiZ),shoe(1,s,g.aiZ)]
 for(const f of g.feet)f.x+=g.aiX
 g.nextFoot=0
}
function approach(v,dx,speed,accel,h){
 // Stop inside the remaining braking distance. No direct position snaps.
 const target=Math.sign(dx)*Math.min(speed,Math.sqrt(2*accel*Math.abs(dx))*.91,Math.abs(dx)*19)
 return v+clamp(target-v,-accel*h,accel*h)
}
function swing(f,tx,tz,dur,height,yaw){
 f.fromX=f.x;f.fromZ=f.z;f.toX=tx;f.toZ=tz;f.fromYaw=f.yaw;f.toYaw=yaw
 f.phase=0;f.dur=dur;f.height=height
}
function advance(f,h,g){
 if(f.phase>=1)return
 f.phase=Math.min(1,f.phase+h/f.dur)
 const u=ease(f.phase)
 f.x=lerp(f.fromX,f.toX,u);f.z=lerp(f.fromZ,f.toZ,u)
 f.yaw=lerp(f.fromYaw,f.toYaw,u)
 f.lift=f.height*Math.sin(Math.PI*f.phase)**1.3
 if(f.phase===1){g.land=Math.max(g.land,f.height*15);f.lift=0}
}
function stride(z,skill){
 if(z>=0)return z
 // A loaded leg travels a visible distance even at introductory speed.
 const weight=clamp(-z/.026,0,1)*(1-skill)**2
 return Math.max(-.37,z*(1.52+1.2*(1-skill))-.047*weight)
}
export function moveAthlete(g,h){
 const s=styles[g.s.player],p=g.plan,elapsed=g.clock-(g.stroke?.at??-10)
 const serve=g.server&&(g.phase==='ready'||g.phase==='aiToss')
 const react=p&&g.clock>=p.go,hold=(p&&!react)||elapsed<s.hold+.105
 const prep=!p&&g.side===1&&g.phase==='play'&&g.reader?.fresh(g.clock)
 // Motion gain affects the planted foot only, never the model outputs.
 if(prep&&g.reader.push<-.006&&g.reader.confidence>0)g.loadedAt=g.clock
 const tx=serve?(g.s.player===2?.533:.101):react?p.x:p?.read?p.lead:hold?g.aiX:prep?g.reader.step:0
 const shift=g.court?.dz??0,home=-s.home-shift
 const tz=serve?-1.94-shift:react?p.z:p?.read?home+stride(p.push,g.skill):hold?g.aiZ:prep?home+stride(g.reader.push,g.skill):home
 const dx=tx-g.aiX,dz=tz-g.aiZ,d=g.skill
 const accel=(12+9*d)*s.accel,speed=(1.94+1.66*d)*s.pace*(react?1:.73)
 const vx=g.moving,vz=g.vz
 g.moving=approach(vx,dx,speed,accel*(p?.wrongSide&&react&&g.clock<p.go+.065?.48:1),h)
 const planted=p?.plantTime&&react?clamp(1-(g.clock-p.go)/p.plantTime,0,1):0
 const drive=dz>0?1-.91*planted:1
 g.vz=approach(vz,dz,speed*.79,accel*.83*drive,h)
 g.aiX+=(vx+g.moving)*.5*h;g.aiZ+=(vz+g.vz)*.5*h
 g.ax=lerp(g.ax,(g.moving-vx)/h,h*29)
 g.az=lerp(g.az,(g.vz-vz)/h,h*29)
 g.brake=lerp(g.brake,clamp(-(g.ax*vx+g.az*vz)*.048,0,1),h*32)
 g.land*=Math.exp(-h*21)
 const age=p?g.clock-p.start:-1
 g.split=age<0?0:Math.sin(Math.PI*clamp(age/.145,0,1))**2
 const feet=g.feet
 advance(feet[0],h,g);advance(feet[1],h,g)
 const speedNow=Math.hypot(g.moving,g.vz)
 // Residual footwork load. Braking and fast steps close to contact leave less
 // time to set up the torso. Standing still allows either player to recover.
 if(p)p.load=(p.load||0)*(1-h*3.8)+h*(speedNow*speedNow*.61+g.brake*1.25)
 const moving=speedNow>.2,far=Math.hypot(dx,dz)>.29
 const front=g.moving>0?1:0
 const offset=serve?.045:react&&p.back?.015:.068
 const stance=s.width+(p?.023:0)
 let pick=-1,best=0
 for(let i=0;i<2;i++){
  const f=feet[i],other=feet[1-i]
  if(f.phase<1||other.phase<1)continue
  const gapX=g.aiX+f.side*stance-f.x,gapZ=g.aiZ+f.side*offset-f.z
  const error=Math.hypot(gapX,gapZ)
  // Short one-step reaches and alternating chasse for a wide return.
  const urgency=error+(moving&&i===front&&(!react||i===g.nextFoot)?(react?.043:.069):0)
  if(urgency>(moving?(react?.058:.081):.074)&&urgency>best){best=urgency;pick=i}
 }
 if(pick>=0){
  const f=feet[pick]
  const cadence=clamp(.132-speedNow*.017-(far?.012:0),.08,.133)
  const lead=react?(far?.139:.105):.114
  let x=g.aiX+f.side*stance+clamp(dx,-Math.abs(g.moving)*lead-.028,Math.abs(g.moving)*lead+.028)
  const z=g.aiZ+f.side*offset+clamp(dz,-Math.abs(g.vz)*lead-.018,Math.abs(g.vz)*lead+.018)
  const mate=feet[1-pick].x
  const maxSpread=s.width*2+(react?.304:.224)
  x=pick?clamp(x,mate+.225,mate+maxSpread):clamp(x,mate-maxSpread,mate-.225)
  const length=Math.hypot(x-f.x,z-f.z)
  const dur=Math.max(cadence,Math.min(.11,length*.19))
  swing(f,x,z,dur,clamp(.022+length*.078,.022,.064),
        f.side*(p?.24:.155)+clamp(g.moving*.058,-.13,.13))
  g.nextFoot=1-pick
 }
 const load=clamp(.5-g.ax*.017+g.moving*.069,.12,.88)
 feet[0].load=feet[0].phase<1?0:feet[1].phase<1?1:1-load
 feet[1].load=1-feet[0].load
}
