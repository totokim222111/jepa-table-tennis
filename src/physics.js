import {Vector3 as V,Quaternion,MathUtils} from 'three'
import {R,defaults,standard,batScale} from './dimensions.js'
export const {clamp,lerp}=MathUtils
export {R}
export const {H,L,W,NET}=standard,STEP=1/360
// Shared table clearance used by the rival's planner and racket rig.
export const BLADE_EDGE_Z=standard.bladeZ, BLADE_MIN_Y=standard.bladeY
export const rubbers=[
 ['평면 · 올라운드',.78,.86,.88,'균형 잡힌 반발과 회전'],
 ['텐션 · 드라이브',.89,1.03,1.02,'강한 반발과 전진 회전'],
 ['점착 · 루프',.71,1.24,1.12,'끈끈한 표면 · 얇게 긁을 때 강한 회전'],
 ['숏핌플 · 속공',.83,.62,.67,'짧은 돌기 · 상대 회전을 덜 타고 빠른 블록'],
 ['롱핌플 · 변화',.61,.23,.27,'긴 돌기 · 상대 회전을 남겨 변화 큰 커트'],
 ['안티 · 수비',.49,.12,.12,'회전을 덜 타는 짧은 리턴']
]
export const blades=[['5겹 합판',1,1],['7겹 합판',1.055,.97],['이너 카본',1.08,1.02],['아우터 카본',1.12,.94],['수비형 우드',.91,1.04]]
export const kits=[['올라운드',0,[0,1.9,43],[0,1.8,42]],['양면 드라이브',2,[1,2.2,49],[1,2,45]],['점착 루퍼',1,[2,2.1,52],[1,2.1,47]],['전진 속공',3,[3,1.9,44],[1,2,41]],['이질 블록',0,[1,2,44],[5,1.5,40]],['커트 수비',4,[0,1.6,43],[4,.8,38]]]
export const preset=()=>({drill:0,kit:-1,hand:1,grip:0,xyz:[0,0,0,0,0,0],blade:0,fh:[1,2.0,45],bh:[0,1.8,42],volume:75,effects:85,slot:0,haptic:85,assist:1,level:0,player:0,mode:0,tease:true,serve:1,...defaults,arena:0})
export const state=()=>({p:new V(),v:new V(),w:new V()})
const axis=new V(),up=new V(0,1,0),normal=new V(),slip=new V(),j=new V(),rel=new V(),lever=new V()
export function fly({p,v,w},dt){
 const speed=v.length(),drag=.137*speed,mag=.0039/(1+.0012*w.length())
 axis.crossVectors(w,v)
 v.multiplyScalar(1-dt*drag).addScaledVector(axis,dt*mag)
 v.y-=9.81*dt
 w.multiplyScalar(1-dt*.275)
 p.addScaledVector(v,dt)
}
// Tangential impulse at a point on a thin spherical shell, I = 2 m r² / 3.
function impulse({v,w},n,surfaceV,e,mu,grip){
 rel.copy(v).sub(surfaceV)
 const vn=rel.dot(n)
 if(vn>=0)return false
 const kick=-(1+e)*vn
 slip.crossVectors(w,n).multiplyScalar(-R).add(rel).addScaledVector(n,-vn)
 // Gradual stick/slip transition bounded by the Coulomb impulse.
 const limit=mu*kick,slipSpeed=Math.max(1e-8,slip.length())
 j.copy(slip).multiplyScalar(-limit*Math.tanh(.4*grip*slipSpeed/limit)/slipSpeed)
 v.addScaledVector(n,kick).add(j)
 w.addScaledVector(axis.crossVectors(n,j),-1.5/R).clampLength(0,960)
 return -vn
}
const still=new V()
export function table(b,{H}=standard){
 b.p.y=H+Math.max(0,H-b.p.y)*.88
 impulse(b,up,still,clamp(.92+.003*b.v.y,.81,.92),.215,.96)
}
export function surface(b,oldZ,court=standard){
 const {H,W,L,NET,dz}=court
 const {p,v}=b
 if(Math.abs(p.x)<W+.1525+R && p.y>=H-2*R && p.y<NET+R && oldZ*Math.sign(v.z)<-R && p.z*Math.sign(v.z)>=-R){
  if(p.y>NET-.007){v.z*=.71;v.y=Math.max(.48,Math.abs(v.y)*.58);p.y=NET+R}
  else {p.z=-Math.sign(v.z)*(R+.0001);v.z*=-.14;v.x*=.53;v.y*=.45}
  return 'net'
 }
 if(p.y<=H&&v.y<0&&p.y>H-Math.abs(v.y)*STEP-.00001&&Math.abs(p.x)<=W&&Math.abs(p.z)<=L){
  table(b,court);return 'table'
 }
 if(p.y<R||Math.abs(p.z)>3.2+dz||Math.abs(p.x)>3.5)return 'dead'
}
export function pose(){return {p:new V(),q:new Quaternion()}}
export function mixPose(out,a,b,t){
 out.p.lerpVectors(a.p,b.p,t);out.q.slerpQuaternions(a.q,b.q,t)
 return out
}
const a1=new V(),a2=new V(),q=new Quaternion(),pv=new V(),local=new V(),arm=new V()
export function contact(b,old,a,c,dt,s,inflate=0,accel=0){
 // Sweep in the blade's moving coordinate frame. The local +Z side is black.
 a1.copy(old).sub(a.p).applyQuaternion(q.copy(a.q).invert())
 a2.copy(b.p).sub(c.p).applyQuaternion(q.copy(c.q).invert())
 const face=a1.z>0?1:-1,thick=R+.007
 if(face*a2.z>thick||face*(a2.z-a1.z)>=-1e-7)return
 const t=clamp((a1.z-face*thick)/(a1.z-a2.z),0,1)
 local.lerpVectors(a1,a2,t)
 const size=batScale(s)
 const distance=Math.hypot(local.x/.075,local.y/.081)/size
 if(distance>1+(.010875+inflate)/(.075*size))return
 q.slerpQuaternions(a.q,c.q,t)
 normal.set(0,0,face).applyQuaternion(q)
 lever.set(local.x,local.y,0)
 arm.copy(lever).applyQuaternion(a.q).add(a.p)
 pv.copy(lever).applyQuaternion(c.q).add(c.p).sub(arm).multiplyScalar(1/dt).clampLength(0,21)
 const side=face<0?'fh':'bh', [r,mm,hard]=s[side], [,bounce,fric,spin]=rubbers[r], [,speed,dwell]=blades[s.blade]
 // Only the transfer at moving contact is adjusted. A stationary block
 // is unchanged by swing gain. Faster strokes engage the sponge progressively.
 const swing=pv.length(),coupling=clamp(swing/6,0,1)*(.64+.36*clamp(accel/42,0,1))
 pv.multiplyScalar(1+((s.acceleration??100)*.01-1)*coupling)
 const impact=Math.abs(rel.copy(b.v).sub(pv).dot(normal))
 const flex=clamp((impact-5)/10,0,1)
 const compress=mm>0?clamp((mm-1.8)*.12+(hard-45)*.003,-.15,.1):-.12
 const edge=distance>1, sweet=clamp(1-distance*distance*.42,.48,1)
 const restitution=clamp((bounce+(mm-1.9)*.062+(mm?hard-45:0)*.0018)*speed*(.7+.3*sweet)*(edge?.72:1)*(s.rebound??100)*.01*(1+compress*flex),.22,.995)
 const power=impulse(b,normal,pv,restitution,fric*(1-(mm?hard-45:0)*.006),spin*dwell*(1+.075*(mm-1.9))*(r===4?1-.36*flex:1))
 if(!power)return
 b.p.lerpVectors(old,b.p,t).addScaledVector(normal,thick-Math.abs(local.z)+.001)
 b.v.clampLength(0,25)
 return {edge,sweet,side,power,speed:b.v.length(),rpm:b.w.length()*30/Math.PI,
  radius:distance,acceleration:accel,slip:slip.length(),swing:pv.length(),lift:pv.y,rawSpeed:b.v.length(),
  rubber:r,sponge:mm,hardness:hard,blade:s.blade}
}
// Inverse flight using the same drag, lift and spin decay as live play.
const f=state()
export function aim(p,x,z,w,speed,{H,NET}=standard){
 let dur=clamp(Math.hypot(z-p.z,x-p.x)/speed,.15,.84),vx,vy,vz
 for(let i=0;i<6;i++){
  let netHeight=5
  vx=(x-p.x)/dur;vz=(z-p.z)/dur;vy=(H-p.y)/dur+4.91*dur
  for(let k=0;k<4;k++){
   f.p.copy(p);f.v.set(vx,vy,vz);f.w.copy(w)
   let h=5
   for(let m=0;m<48;m++){
    const z0=f.p.z;fly(f,dur/48)
    if(f.p.z*z0<=0)h=f.p.y
   }
   netHeight=h
   vx+=(x-f.p.x)*1.25/dur;vz+=(z-f.p.z)*1.25/dur;vy+=(H-f.p.y)*1.16/dur
  }
  if(netHeight>NET+.054||dur>.85)break
  dur+=.047
 }
 return new V(vx,vy,vz)
}
export function serveShot(p,sign,x,spin=0,pace=0,court=standard){
 const {H,NET,scale}=court
 const w=new V(sign*(12+pace*28),spin,0)
 const v=new V(),b=state()
 let best=Infinity
 // Search the first bounce distance. The ball still has to clear the net after losing speed.
 for(let m=0;m<=24;m++){
  const z=-sign*(1.29-m*.032)*scale
  const fraction=(z-p.z)/(sign*.78*scale-p.z)
  const vx=(x-p.x)/(sign*.78*scale-p.z)*sign
  const speed=(5.65+pace*1.35)*Math.hypot(1,vx)
  const trial=aim(p,p.x+(x-p.x)*fraction-.036*sign*spin/45,z,w,speed,court)
  b.p.copy(p);b.v.copy(trial);b.w.copy(w)
  let n=0,h=0
  for(let i=0;i<510;i++){
   const z0=b.p.z;fly(b,STEP)
   if(z0*b.p.z<=0)h=b.p.y
   if(b.p.y<=H&&b.v.y<0){
    if(++n===2)break
    table(b,court)
   }
  }
  const error=Math.abs(b.p.z*sign-(.68+pace*.34)*scale)+Math.abs(b.p.x-x)+Math.max(0,NET+.055-h)*32+(h>NET+.22?.6:0)
  if(error<best){best=error;v.copy(trial)}
 }
 return {v,w}
}
export function predict(ball,serve,depth=1.44,adaptShort=false,court=standard){
 const {dy,dz,bladeZ,bladeY}=court
 const b=state();for(const k of ['p','v','w'])b[k].copy(ball[k])
 let n=serve?-1:0, best=null
 for(let i=1;i<650;i++){
  const z=b.p.z;fly(b,STEP)
  const e=surface(b,z,court)
  if(e==='dead')break
  if(e==='table'){
   if((n<0&&b.p.z<0)||(n===0&&b.p.z>0)||n>0)break
   n++
   // A short first bounce calls the defender forward. Keep the blade
   // above the table and leave the original deep interception for drives.
   if(adaptShort&&n===1&&b.p.z>-.62&&Math.abs(b.v.z)<5.1)
    depth=Math.min(depth,1.09+dz+Math.max(0,-b.p.z-.29)*.75)
  }
  // A low return over the table needs enough clearance for the blade.
  // Keep sampling a deep bounce until the face can meet the rising ball.
  if(n===1&&b.v.z<0&&b.p.z<-.7-dz&&(b.p.z<=-bladeZ||b.p.y>=bladeY)){
   if(!best||Math.abs(b.p.z+depth)+Math.max(0,.936+dy-b.p.y)*2<best.err)
    best={p:b.p.clone(),time:i*STEP,err:Math.abs(b.p.z+depth)+Math.max(0,.936+dy-b.p.y)*2}
   if(b.p.z< -depth-.23)break
  }
 }
 return best
}
