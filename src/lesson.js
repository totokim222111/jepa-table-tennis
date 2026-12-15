import {Vector3} from 'three'
import {clamp,lerp} from './physics.js'
import {styles} from './athlete.js'

// The gate is a coaching cue. The reader sees only the measured swing.
// Keep a short match-local 3D replay. Never save headset or hand poses.
export function lesson(stage,eye=1.58){
 return stage!==1?{stage}:{stage,guided:true,height:clamp(eye-.17,1.18,1.48),
  held:0,lifted:false,lastHigh:-Infinity,peak:0,frames:[],rate:.26}
}
export function waitForLift(g,dt,racket){
 const e=g.exercise,y=racket.p.y
 if(g.phase==='ready'&&!e.lifted){
  e.held=y>=e.height?e.held+dt:0
  e.remaining=Math.ceil(Math.max(0,e.height-y)*20)*5
  if(e.held<.2){g.clock+=dt;return true}
  e.lifted=true;g.time=.8
  g.emit('lifted')
 }
 if(g.rally<=1){
  e.peak=Math.max(e.peak,y)
  if(y>=e.height-.025)e.lastHigh=g.clock
 }
 return false
}

const fields=['aiX','aiZ','moving','vz','ax','az','brake','land','split']
const footFields=['x','z','lift','phase','load','yaw']
export function recordFootwork(g){
 const e=g.exercise
 if(g.phase!=='play'||g.rally<1||!e?.guided)return
 const prev=e.frames.at(-1)
 if(prev&&g.clock-prev.clock<.006)return
 const f={clock:g.clock,phase:g.phase,server:g.server,time:g.time,side:g.side,
  s:g.s,court:g.court,arc:false,plan:g.plan?{...g.plan}:null,stroke:g.stroke,
  ball:{p:g.ball.p.clone(),v:g.ball.v.clone(),w:g.ball.w.clone()},feet:g.feet.map(x=>({...x}))}
 for(const k of fields)f[k]=g[k]
 e.frames.push(f)
 if(e.frames.length>180)e.frames.shift()
 const h=e.hit
 if(!h)return
 if(h.contact==null){
  h.contact=g.plan?.start??g.clock
  h.high=h.contact-e.lastHigh<.55
  h.lowZ=h.z
  h.turned=false
 }
 const pos=g.aiZ+styles[g.s.player].home+(g.court?.dz??0)
 h.lowZ=Math.min(h.lowZ,pos)
 if(!h.turned&&g.vz>.18&&pos>h.lowZ+.003){
  h.turned=true
  h.forwardMs=Math.round(1000*(g.clock-h.contact))
 }
}
export function beginReplay(g){
 const e=g.exercise,h=e.hit
 if(!e.guided||!h?.contact||!Number.isFinite(h.bounce)||e.frames.length<5)return false
 e.from=Math.max(e.frames[0].clock,h.contact-.285)
 e.to=Math.min(e.frames.at(-1).clock,h.contact+.47)
 if(e.to<h.contact+.09)return false
 e.cursor=0
 e.view={...e.frames[0],ball:{p:new Vector3(),v:new Vector3(),w:new Vector3()},feet:g.feet.map(x=>({...x}))}
 g.set('review')
 return advanceReplay(g,0)
}
export function advanceReplay(g,dt){
 const e=g.exercise,v=e.view,a=e.frames
 g.time+=dt
 const t=Math.min(e.to,e.from+Math.max(0,g.time-.19)*e.rate)
 while(e.cursor<a.length-2&&a[e.cursor+1].clock<=t)e.cursor++
 const left=a[e.cursor],right=a[e.cursor+1]
 const u=clamp((t-left.clock)/(right.clock-left.clock),0,1)
 const frame=t>=e.hit.contact&&right.side===0?right:left
 v.plan=frame.plan;v.stroke=frame.stroke;v.side=frame.side;v.clock=t;v.time=frame.time
 for(const k of fields)v[k]=lerp(left[k],right[k],u)
 for(let i=0;i<2;i++)for(const k of footFields)v.feet[i][k]=lerp(left.feet[i][k],right.feet[i][k],u)
 for(const k of ['p','v','w'])v.ball[k].lerpVectors(left.ball[k],right.ball[k],u)
 return g.time<(e.to-e.from)/e.rate+.48
}
export function fooled(h){
 return !!(h?.ready&&h.high&&h.z<-.03&&h.push<-.009&&h.bounce<.55&&h.turned)
}
export function coaching(g){
 const e=g.exercise,h=e.hit
 if(g.phase==='review'){
  const t=e.view.clock-h.contact
  if(!h.high)return '슬로 모션   ·   공이 넘어올 때까지 높이 유지'
  if(!h.ready)return '슬로 모션   ·   상대가 스윙을 읽지 못했어요'
  if(!fooled(h))return h.bounce>=.55?'슬로 모션   ·   공이 깊게 들어갔어요':'슬로 모션   ·   상대가 버텼어요'
  if(t<0)return '슬로 모션   ·   첫발이 뒤로!'
  if(t*1000<h.forwardMs)return '방향 전환   ·   뒷발로 제동 중'
  return '타격 '+h.forwardMs+'ms 뒤 앞으로 출발'
 }
 if(!e.lifted)return e.remaining?'노란 선까지 라켓을 '+e.remaining+'cm 더 올리세요':'그 높이에서 잠깐 멈추세요'
 if(g.rally===0||g.rally===1&&g.ball.p.z<.16)return '높이 유지   ·   공이 네트를 넘으면 내려요'
 if(!h)return '힘을 빼고   ·   민트색 원에 살짝 대세요'
 return '상대의 발을 보세요'
}
