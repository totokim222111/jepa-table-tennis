import {Vector3,Quaternion} from 'three'
import {L,clamp} from './physics.js'

// Work directly in the local-floor reference space. The stereo rendering
// camera can contain last frame's parent transform and a synthetic eye offset.
export class CourtAnchor{
 constructor(rig,settings){
  this.rig=rig;this.s=settings;this.previous=new Vector3();this.raw=new Vector3()
  this.front=new Vector3();this.q=new Quaternion()
  this.reset=()=>{if(this.valid)this.rebase=true}
 }
 bind(space){
  this.detach()
  this.space=space;space.addEventListener('reset',this.reset)
  this.requested=true
 }
 detach(){
  this.space?.removeEventListener('reset',this.reset)
  this.space=null;this.valid=this.rebase=this.requested=false
 }
 sample(frame,menu){
  if(!this.space||!frame)return
  const t=frame.getViewerPose(this.space)?.transform
  if(!t)return
  this.place(t.position,t.orientation,menu)
 }
 place(position,orientation,menu){
  const rig=this.rig,p=this.raw.copy(position)
  const dir=this.front.set(0,0,-1).applyQuaternion(this.q.copy(orientation))
  const yaw=Math.hypot(dir.x,dir.z)>.1?Math.atan2(dir.x,-dir.z):this.yaw??0
  if(this.requested&&(!this.valid||menu)){
   rig.scale.setScalar(100/clamp(this.s.worldSize,90,120))
   rig.rotation.set(0,yaw,0)
   rig.position.copy(p).applyQuaternion(rig.quaternion).multiplyScalar(-rig.scale.x)
   rig.position.y=0
   rig.position.z+=L+.42+this.s.offset*.01
   this.requested=false;this.rebase=false
  }else if(this.rebase&&this.valid){
   // A runtime origin change is not a request to snap to the baseline.
   // Preserve the last world-space viewpoint, including any sidestep.
   rig.rotation.y+=yaw-this.yaw
   rig.position.copy(p).applyQuaternion(rig.quaternion).multiplyScalar(-rig.scale.x).add(this.previous)
   this.rebase=false
  }
  rig.updateMatrixWorld(true)
  this.previous.copy(p).applyMatrix4(rig.matrixWorld);this.yaw=yaw;this.valid=true
 }
}
