import * as T from 'three'

// A fixed theatre screen, drawn in isolation from the court. The video frame
// is decoded only once for both eyes. Never retain a decoder into a match.
export class Intro{
 constructor(renderer,camera,volume,end){
  this.renderer=renderer
  this.camera=camera
  this.end=end
  const video=this.video=document.createElement('video')
  video.playsInline=true;video.disablePictureInPicture=true;video.volume=volume/100
  video.setAttribute('aria-label','JEPA Table Tennis 오프닝')
  video.src='/opening.mp4'
  const skip=this.skip=()=>this.close()
  video.onended=skip;video.onerror=skip
  this.timer=setTimeout(skip,15000)
  video.onplaying=()=>clearTimeout(this.timer)
  this.session=renderer.xr.getSession()
  if(this.session){
   this.session.addEventListener('selectstart',skip)
   const scene=this.scene=new T.Scene()
   scene.background=new T.Color(0x020614)
   const tex=new T.VideoTexture(video)
   tex.colorSpace=T.SRGBColorSpace
   const screen=this.screen=new T.Mesh(new T.PlaneGeometry(3.6,2.025),new T.MeshBasicMaterial({map:tex,toneMapped:false}))
   scene.add(screen)
   this.placed=false
  }else{
   const root=this.root=document.createElement('div')
   root.id='opening'
   const button=document.createElement('button')
   button.textContent='건너뛰기  ▶▶'
   button.onclick=skip;video.onclick=skip
   root.append(video,button);document.body.append(root)
  }
  video.play().catch(()=>{if(!this.closed)this.close()})
 }
 render(){
  if(!this.scene)return
  const {renderer,camera,screen}=this
  if(!this.placed){
   // Resolve the initial yaw once. Subsequent head movements don't drag the screen.
   renderer.xr.updateCamera(camera)
   const viewer=renderer.xr.getCamera(),dir=viewer.getWorldDirection(new T.Vector3())
   dir.y=0;dir.normalize()
   screen.position.copy(viewer.getWorldPosition(new T.Vector3())).addScaledVector(dir,2.58)
   screen.position.y-=.11
   screen.rotation.y=Math.atan2(-dir.x,-dir.z)
   this.placed=true
  }
  renderer.render(this.scene,camera)
 }
 close(cancel=false){
  if(this.closed)return
  this.closed=true
  clearTimeout(this.timer)
  this.session?.removeEventListener('selectstart',this.skip)
  const v=this.video
  v.onended=v.onerror=v.onplaying=v.onclick=null
  v.pause();v.removeAttribute('src');v.load()
  this.root?.remove()
  if(this.screen){
   this.screen.material.map.dispose()
   this.screen.material.dispose()
   this.screen.geometry.dispose()
   this.scene.clear()
  }
  this.end(cancel)
 }
}
