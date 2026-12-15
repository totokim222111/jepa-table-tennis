import {Vector3 as V,Quaternion as Q} from 'three'
import {resetAthlete,styles,moveAthlete} from '../src/athlete.js'
import {incoming,tick} from './drills.js'
export async function sheet(mode='hands'){
 const h=window.__qaHook,{arena:a,rival:r,game:g,scene,camera:c,renderer:d,ui}=h
 await h.screen('')
 h.freeze(true)
 const el=document.createElement('canvas'),ctx=el.getContext('2d')
 const setup=(cols,rows)=>{el.width=innerWidth;el.height=innerHeight;el.style.cssText='position:fixed;inset:0;z-index:9999';document.body.append(el);d.setSize(el.width/cols,el.height/rows,false);c.aspect=el.width/cols*rows/el.height}
 let cell=0
 const paint=(eye,at,fov=36,up=[0,1,0])=>{
  c.up.set(...up);c.position.set(...eye);c.lookAt(...at);c.fov=fov;c.updateProjectionMatrix()
  d.render(scene,c)
  const w=d.domElement.width,y=d.domElement.height
  ctx.drawImage(d.domElement,cell*w%el.width,Math.floor(cell*w/el.width)*y);cell++
 }
 function draw(shot,phase=0){
  g.set('play');g.serve=false;g.plan=g.stroke=null;g.clock=1+phase;g.aiX=0;g.moving=0;g.server=0
  let back=shot==='back',serve=shot==='serve'
  g.ball.p.set(back?.25:serve?.317:-.33,shot==='smash'?1.38:serve?1.025:.995,serve?-1.565:-1.44)
  if(shot==='ready'){g.set('ready');g.server=1;g.ball.p.set(.317,1.025,-1.565)}
  else if(shot)g.stroke={at:1,kind:shot,back,p:g.ball.p.clone()}
  if(serve)g.aiX=.26
  if(shot&&shot!=='ready'&&!serve)g.ball.p.x=g.stroke.p.x=back?styles[r.loaded].back:-styles[r.loaded].fore
  resetAthlete(g);if(shot&&shot!=='ready'&&!serve){g.aiZ=-1.91;for(let f of g.feet)f.z=g.aiZ+.068*f.side}
  g.ball.p.z+=phase<0?-4*phase:phase*5
  r.animate(g,g.clock,1/72,0,false);a.update(g,0,false)
  a.ball.visible=!!shot&&mode!=='hands';a.player.visible=false
  ui.hud('','')
 }
 async function select(i){g.s.player=i;await r.select(i);draw('')}
 if(mode==='cloth'){
  setup(3,2)
  for(let i of [1,2]){
   await select(i)
   for(const x of [-.58,.57,0]){
    const match=incoming(i,x||.22,7.8)
    const at=match.plan.at
    if(!x){match.set('break');match.plan=null;match.tease=true}
    const until=x?at-(i===1?.161:.203):.22
    while(match.clock+1e-7<until)tick(match,r,Math.min(1/72,until-match.clock))
    a.update(match,.01,false);a.player.visible=false;ui.board.visible=ui.info.visible=false
    const center=r.root.position
    const z=center.z
    const cx=center.x
    paint([cx+(x<0?.89:x>0?-1.04:.38),1.32,z+.966],[cx,.93,z],47)
   }
  }
  return
 }
 if(mode==='court'){
  setup(1,1);await select(2);draw('ready');a.player.visible=true;a.player.position.set(.265,1.01,1.49)
  paint([0,1.52,2.67],[0,.94,-.05],53);return
 }
 if(mode==='hands'){
  setup(3,3)
  for(let i=0;i<3;i++){
   await select(i);draw('drive')
   const p=a.other.position.clone(),q=a.other.quaternion
   const world=arr=>new V(...arr).applyQuaternion(q).add(p).toArray()
   for(const eye of [[-.09,-.119,-.34],[.12,-.1,.32],[-.32,-.23,.012]])
    paint(world(eye),world([0,-.099,0]),33,new V(0,1,0).applyQuaternion(q).toArray())
  }
 }else if(mode==='feet'||mode==='side'){
  const side=mode==='side';setup(5,3)
  if(!side)c.near=1.22
  for(let i=0;i<3;i++){
   await select(i)
   const match=incoming(i,.56,5.4)
   const at=match.plan.at
   a.player.visible=false;ui.board.visible=ui.info.visible=false
   for(let phase of [-.44,-.254,-.114,.001,.26]){
    const until=at+phase
    while(match.clock+1e-7<until)tick(match,r,Math.min(1/72,until-match.clock))
    a.update(match,0,false)
    if(side)paint([2.98,1.18,-1.89],[.26,.812,-1.88],48)
    else paint([.285,.35,-.21],[.285,.408,-1.94],40)
   }
  }
 }else if(mode==='close'){
  setup(3,1)
  for(let i=0;i<3;i++){
   await select(i);draw('ready')
   paint([.045,1.4,-.79],[.105,1.269,-1.84],50)
  }
 }else if(mode==='swing'){
  setup(5,3)
  for(let i=0;i<3;i++){
   await select(i)
   for(let phase of [-.16,-.066,0,.072,.16]){
    draw(['drive','back','cut'][i],phase)
    paint([-.38,1.37,.58],[-.06,1.1,-1.58],37)
   }
  }
 }else if(mode==='pose'){
  setup(3,3)
  for(let i=0;i<3;i++){
   await select(i)
   for(let shot of ['ready','back','smash']){
    draw(shot)
    paint([.5,1.46,.38],[0,1.18,-1.6],33)
   }
  }
 }
}
