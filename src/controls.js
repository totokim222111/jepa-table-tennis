import * as T from 'three'
import {batScale} from './dimensions.js'
import {Haptics} from './feedback.js'
import {pose,clamp} from './physics.js'
import {mesh,basic} from './world.js'
const v=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler(),q0=new T.Quaternion(),inv=new T.Quaternion()
const rad=Math.PI/180,baseQ=new T.Quaternion()
export function mapping(s,hand,blade,capture=false){
 const m=s.hand,n=s.grip
 baseQ.setFromEuler(e.set([-.24,.22,.37,0][n],m*[.02,-.12,-.18,0][n],m*[.28,-.53,-.72,0][n],'XYZ'))
 const offset=[.124,.099,.091,.132][n]*batScale(s)
 const a=s.xyz
 if(capture){
  inv.copy(hand.q).invert()
  q.copy(inv).multiply(blade.q)
  v.set(0,offset,0).applyQuaternion(q)
  const d=new T.Vector3().subVectors(blade.p,hand.p).applyQuaternion(inv).sub(v)
  if(Math.max(Math.abs(d.x),Math.abs(d.y),Math.abs(d.z))>.35)return false
  e.setFromQuaternion(baseQ.invert().multiply(q),'XYZ')
  s.xyz=[d.x*1000,d.y*1000,d.z*1000,e.x/rad,e.y/rad,e.z/rad].map(Math.round)
  return true
 }
 blade.q.copy(hand.q).multiply(baseQ).multiply(q0.setFromEuler(e.set(a[3]*rad,a[4]*rad,a[5]*rad,'XYZ')))
 blade.p.set(0,offset,0).applyQuaternion(blade.q).add(hand.p)
 blade.p.add(v.set(a[0]/1000,a[1]/1000,a[2]/1000).applyQuaternion(hand.q))
}
// The mouse supplies two axes. In the introductory drills, raising it
// draws the blade back and closes its face. The same pose drives rendering,
// collision and observation on all three feeds. XR uses the tracked pose.
export function mousePose(pose,hand,swing,exercise){
 const lift=exercise?clamp((pose.p.y-.94)/.56,0,1)*(1-swing):0
 pose.p.z=1.49-.255*swing+.41*lift**1.5
 pose.p.y+=swing*.05
 pose.q.setFromEuler(e.set(.09-.13*swing-.52*Math.min(1,lift*4),-.16*pose.p.x,.6*hand))
}
// Touch v3 / Touch Plus expose the left menu at 7 when the runtime
// permits it. Index 6 is thumb rest and 7 on Touch Pro is stylus pressure.
export function leftMenu(source){
 if(source?.handedness!=='left'||!source.gamepad?.buttons?.[7]?.pressed)return false
 const profiles=source.profiles
 return !!profiles&&!profiles.includes('meta-quest-touch-pro')&&
  (profiles.includes('oculus-touch-v3')||profiles.includes('meta-quest-touch-plus'))
}
export class Input{
 constructor(renderer,rig,camera,s,ui,act){
  Object.assign(this,{renderer,rig,camera,s,ui,act})
  this.haptics=new Haptics(s)
  this.hands=[];this.current=pose();this.raw=pose();this.frozen=pose()
  this.ray=new T.Raycaster();this.ndc=new T.Vector2(0,-.32)
  this.mousePlane=new T.Plane(new T.Vector3(0,0,1),-1.49)
  this.swing=1;this.key=false;this.menuKey=false;this.tracking=false
  for(let i=0;i<2;i++){
   const pointer=renderer.xr.getController(i),grip=renderer.xr.getControllerGrip(i)
   rig.add(pointer,grip)
   const beam=mesh(pointer,new T.CylinderGeometry(.0016,.0016,1,5),basic(0xffe854))
   beam.rotation.x=Math.PI/2
   const dot=mesh(pointer,new T.SphereGeometry(.009,8,6),basic(0xffffbb,{depthTest:false}))
   dot.renderOrder=30
   const h={pointer,grip,beam,dot,source:null,index:-1,pose:pose(),down:false}
   pointer.addEventListener('connected',ev=>h.source=ev.data)
   pointer.addEventListener('disconnected',()=>{h.source=null;h.down=false;if(this.hold===h)this.cancelGrab()})
   pointer.addEventListener('selectstart',()=>this.trigger(h))
   pointer.addEventListener('selectend',()=>this.release(h))
   this.hands.push(h)
  }
  const pick=ev=>{
   const r=ui.el.getBoundingClientRect()
   return ui.hit(1000*(ev.clientX-r.left)/r.width,800*(ev.clientY-r.top)/r.height)
  }
  ui.el.addEventListener('pointermove',ev=>ui.hover(pick(ev)))
  ui.el.addEventListener('pointerdown',ev=>{ev.preventDefault();ui.click(pick(ev))})
  const surface=renderer.domElement
  const track=ev=>this.ndc.set(ev.clientX/innerWidth*2-1,1-ev.clientY/innerHeight*2)
  surface.addEventListener('pointermove',track)
  surface.addEventListener('pointerdown',ev=>{track(ev);this.press()})
  addEventListener('keydown',ev=>{
   if(ev.repeat||!document.querySelector('#title').hidden)return
   if(ev.code==='Escape'){act(ui.page?'back':'pause');return}
   if(ui.page){
    if(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(ev.code)){
     ev.preventDefault();const dir=['ArrowLeft','ArrowUp'].includes(ev.code)?-1:1
     ui.hover((ui.hot+dir+ui.buttons.length)%ui.buttons.length)
    }else if(ev.code==='Enter'&&ui.hot>=0){ev.preventDefault();ui.click()}
   }else if(ev.code==='Space'){ev.preventDefault();this.press()}
  })
 }
 press(){this.swing=0;this.act('swing')}
 buzz(level,ms=18,h=this.main){
  if(!h||!this.s.haptic)return
  this.haptics.play(h.source?.gamepad,[level,ms,0,0,0])
 }
 cancelGrab(){this.hold=null;this.ui.held=false;this.ui.notice='다시 맞춰주세요.';this.ui.draw(false)}
 trigger(h){
  const u=this.ui
  if(!u.xr||h.down)return
  h.down=true
  if(u.page){
   if(h.index>=0){u.click(h.index);this.buzz(.22,17,h)}
   else if(u.page==='grab'&&h===this.main&&h.grip.visible){
    this.hold=h;this.frozen.p.copy(this.current.p);this.frozen.q.copy(this.current.q)
    u.held=true;u.draw(false);this.buzz(.28)
   }
  }else if(h===this.free&&u.g.manual&&u.g.phase==='ready'&&!u.g.server){
   if(u.g.grabBall(h.pose.p))this.buzz(.16,22,h)
  }else if(u.g.phase!=='ready'||!u.g.manual)this.act('swing')
 }
 release(h){
  h.down=false
  if(!this.ui.page&&h===this.free&&this.ui.g.hand.held){
   if(h.grip.visible)this.ui.g.releaseBall()
   else this.ui.g.cancelBall()
  }
  if(this.hold!==h)return
  const u=this.ui;this.hold=null;u.held=false
  if(u.page!=='grab')return
  const ok=h.grip.visible&&mapping(this.s,h.pose,this.frozen,true)
  u.notice=ok?'손과 라켓을 맞췄습니다.':'이동 거리가 너무 큽니다. 가까이에서 다시 맞추세요.'
  this.buzz(ok?.45:.15,45);this.act('save');u.draw(false)
 }

 update(dt){
  const u=this.ui,pose=this.current,{dz,dy,scale}=u.g.court
  if(!u.xr){
   this.swing+=dt
   if(u.page){
    this.raw.p.set(.275*this.s.hand,1.03+dy,1.48+dz);this.raw.q.identity()
    mapping(this.s,this.raw,pose)
   }else{
    this.ray.setFromCamera(this.ndc,this.camera)
    this.mousePlane.constant=-(1.49+dz)
    this.ray.ray.intersectPlane(this.mousePlane,pose.p)
    pose.p.x=clamp(pose.p.x,-1.15*scale,1.15*scale);pose.p.y=clamp(pose.p.y,.77+dy,1.65)
    const swing=this.swing<.25?Math.sin(this.swing/.25*Math.PI):0
    mousePose(pose,this.s.hand,swing,!!u.g.exercise)
    pose.p.z+=dz
   }
   return
  }
  this.rig.updateMatrixWorld(true)
  const main=this.s.hand>0?'right':'left'
  this.main=this.hands.find(h=>h.source?.handedness===main)
  this.free=this.hands.find(h=>h.source&&h!==this.main&&h.grip.visible)
  let hot=-1,pressed=false,menu=false
  u.panel.updateMatrixWorld(true)
  for(const h of this.hands){
   const {pointer,grip,beam,dot,source}=h
   h.index=-1;beam.visible=dot.visible=false
   if(!source)continue
   if(grip.visible){grip.getWorldPosition(h.pose.p);grip.getWorldQuaternion(h.pose.q)}
   pressed||=!!source.gamepad?.buttons?.[5]?.pressed
   menu||=leftMenu(source)
   if(u.page&&pointer.visible&&h!==this.hold){
    this.ray.setFromXRController(pointer)
    const hit=this.ray.intersectObject(u.panel)[0]
    if(hit){
     h.index=u.hit(hit.uv.x*1000,(1-hit.uv.y)*800)
     if(h.index>=0)hot=h.index
    }
    const dist=hit?.distance||.63;beam.scale.y=dist;beam.position.z=-dist/2;dot.position.z=-dist+.005
    beam.visible=true;dot.visible=!!hit
   }
  }
  if(menu&&!this.menuKey){
   if(!u.page)this.act('pause')
   else if(u.page==='pause')this.act('resume')
  }else if(pressed&&!this.key)this.act(u.page?'back':'pause')
  this.key=pressed;this.menuKey=menu
  if(u.page&&u.hover(hot))this.buzz(.1,10,this.hands.find(h=>h.index===hot))
  this.tracking=!!this.main?.grip.visible
  if(this.tracking){
   if(this.hold){pose.p.copy(this.frozen.p);pose.q.copy(this.frozen.q)}
   else mapping(this.s,this.main.pose,pose)
  }
 }
}
