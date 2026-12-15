// QA-only recording from the live rig. Frames are resampled for slow playback.
import {incoming,tick} from './drills.js'
import {Match,cast} from '../src/game.js'
export async function record(url){
 const {rival:r,arena:a,scene,renderer:d,camera:c,ui,screen,freeze}=window.__qaHook
 await window.__qaHook.screen('')
 await document.fonts.ready;freeze(true)
 a.other.visible=true
 ui.board.visible=ui.info.visible=a.player.visible=false
 const el=document.createElement('canvas')
 el.width=1280;el.height=720
 const g=el.getContext('2d')
 const frame=(x,y,w,h,eye,at,fov)=>{
  c.near=y>0?1.01:x===0?1.78:1.64;c.aspect=w/h;c.position.set(...eye);c.lookAt(...at);c.fov=fov;c.updateProjectionMatrix()
  d.setViewport(0,0,w,h)
  d.render(scene,c);g.drawImage(d.domElement,0,720-h,w,h,x,y,w,h)
 }
 for(let i=0;i<3;i++){
  await r.select(i)
  for(const side of [-.56,.56,0]){
   const game=side?incoming(i,side,5.4):new Match({player:i,level:3,mode:1},()=>{},()=>.92)
   if(!side)game.start()
   const at=game.plan?.at??1.637
   const begin=side?-.53:-.77
   for(let k=0;k<(side?76:90);k++){
    const tau=begin+k/72
    while(game.clock+1e-7<at+tau)tick(game,r,Math.min(1/72,at+tau-game.clock))
    a.update(game,1/72,false)
    const x=side>0?.27:side<0?-.155:.08
    const z=side?-[1.965,1.75,2.48][i]:-1.94
    g.fillStyle='#081438';g.fillRect(0,0,1280,720)
    frame(0,0,700,652,[x+.22,1.12,.74],[x,.844,z],43)
    frame(704,0,576,324,[-2.57,1.30,-1.3],[x,1.11,z+.19],33)
    frame(704,328,576,324,[x,.377,-.24],[x,.388,z],39)
    g.font='32px "Black Han Sans"';g.fillStyle=cast[i].color;g.fillText(cast[i].name+'    '+cast[i].style,21,698)
    g.fillStyle='#ffe335';g.fillText(side<0?'포핸드':side>0?'백핸드':'서브',710,698)
    g.fillStyle='#fff9ee';g.font='bold 23px monospace';g.fillText('0.5x   '+(tau>=0?'+':'')+Math.round(tau*1000)+' ms',1010,695)
    const body=await new Promise(resolve=>el.toBlob(resolve,'image/jpeg',.94))
    const res=await fetch(url,{method:'POST',body})
    if(!res.ok)throw Error('frame export')
   }
  }
 }
 d.setViewport(0,0,1280,720)
}
