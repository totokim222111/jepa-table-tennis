import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clamp,R} from './physics.js'

// A loose ball is a visual continuation of a finished point. Never pass it
// back to the scorer, racket collisions or stroke reader.
export function looseBall(g){
 if(g.exercise||g.winner==null||g.reason==='서브 헛스윙')return null
 const {p,v}=g.ball
 if(Math.abs(p.x)<g.court.W+R&&Math.abs(p.z)<g.court.L+R)return null
 return {p:p.clone(),v:v.clone().clampLength(0,8),age:0}
}
export function rollLoose(ball,dt){
 const {p,v}=ball
 ball.age+=dt
 v.y-=9.81*dt;p.addScaledVector(v,dt)
 if(p.y<=R+.007){
  p.y=R+.007
  v.y=v.y<-.48?-v.y*.53:0
  const drag=Math.exp(-dt*2.4)
  v.x*=drag;v.z*=drag
 }
 for(const k of ['x','z']){
  const limit=k==='x'?4.37:4.57
  if(Math.abs(p[k])>limit){p[k]=Math.sign(p[k])*limit;v[k]=-Math.sign(p[k])*Math.abs(v[k])*.54}
 }
}
const load=new GLTFLoader()
async function animal(scene,id,side,material){
 const {scene:root,animations}=await load.loadAsync('/models/'+id+'.glb')
 const body=new T.Group()
 const tabby=id==='tabby'
 root.scale.setScalar(tabby?.195:.161)
 root.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material.envMapIntensity=.35}})
 const shade=new T.Mesh(new T.PlaneGeometry(.44,.52),material)
 shade.rotation.x=-Math.PI/2;shade.position.y=.002
 body.add(root,shade);body.position.set(1.75*side,.009,side<0?-1.75:-.6)
 body.rotation.y=side<0?.25:2.94
 scene.add(body)
 const mixer=new T.AnimationMixer(root)
 const actions=Object.fromEntries(animations.map(c=>[c.name.split('|').at(-1),mixer.clipAction(c)]))
 let playing
 function play(action,speed){
  if(playing!==action){
   playing?.fadeOut(.15)
   playing=action.reset().fadeIn(.15).play()
  }
  action.timeScale=speed
 }
 const routes=tabby?[[1.68,.56],[2.41,-.3],[2.23,-2.88],[1.51,-1.73]]:[[2.38,-3.21],[1.67,-2.04],[2.36,.31],[1.58,-.81]]
 let i=0,pause=.2,pace=0,chasing=0
 const destination=new T.Vector3()
 return {body,id,update(dt,ball){
  const p=body.position
  if(ball&&ball.age<2&&ball.p.y<1.55&&ball.p.x*side>-.09&&Math.abs(ball.p.z)<4.45){
   destination.set(side*clamp(side*(ball.p.x+.12*ball.v.x),1.28,4.13),p.y,clamp(ball.p.z,-3.95,.98))
   chasing=.7;pause=0
  }
  if(chasing>0)chasing-=dt
  else{
   const goal=routes[i]
   destination.set(side*goal[0],p.y,goal[1])
  }
  const dx=destination.x-p.x,dz=destination.z-p.z
  const distance=Math.hypot(dx,dz),caught=distance<(chasing>0?.26:.085)
  if(caught&&chasing<=0&&pause<=0){i=(i+1)%routes.length;pause=1.35+i*.57}
  pause=Math.max(0,pause-dt)
  const turn=Math.atan2(dx,dz)-body.rotation.y
  const target=caught||pause?0:(chasing>0?2.18:.42)*Math.max(0,Math.cos(turn))
  if(!pause&&!caught)body.rotation.y+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*6,dt*6)
  pace+=clamp(target-pace,-dt*8,dt*5)
  p.x+=Math.sin(body.rotation.y)*pace*dt;p.z+=Math.cos(body.rotation.y)*pace*dt
  p.x=side*clamp(side*p.x,1.2,4.15);p.z=clamp(p.z,-4,.99)
  if(pace>.085)play(pace>.9&&actions.Run||actions.Walk,clamp(pace*(tabby?1.94:1.53),.66,2.2))
  else play(chasing>0?(actions.Idle_Eating||actions.Yes):actions.Idle,1)
  mixer.update(dt)
 }}
}
export function cats(scene,shade){
 const pets=[]
 const ready=Promise.all(['tabby','mochi'].map(async(id,i)=>{
  const pet=await animal(scene,id,i?1:-1,shade)
  pets.push(pet)
 })).catch(e=>console.warn('Courtside cat',e.message))
 let ball=null
 return {pets,ready,point(g){ball=looseBall(g)},update(g,dt,panel,mesh){
  if(g.phase!=='break'||panel)ball=null
  if(ball){
   rollLoose(ball,dt)
   mesh.visible=true;mesh.position.copy(ball.p)
  }
  for(const pet of pets)pet.update(dt,ball)
 }}
}
