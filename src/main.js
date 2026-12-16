import * as T from 'three'
import {measure,restoreSizes} from './dimensions.js'
import {PlayerStore} from './player-store.js'
import {CourtAnchor} from './anchor.js'
import {lesson} from './lesson.js'
import {Intro} from './intro.js'
import {connect,stats as readerStats} from './worker-client.js'
import {cast,Match} from './game.js'
import {preset,pose,clamp} from './physics.js'
import {world} from './world.js'
import {Rival} from './opponent.js'
import {Panels} from './ui.js'
import {Input} from './controls.js'
import {Mixer} from './sound.js'
const query=new URLSearchParams(location.search),qa=import.meta.env.DEV||query.has('review')
const $=x=>document.getElementById(x)
const title=$('title'),start=$('start'),msg=$('message'),pause=$('pause'),status=$('status')
const fresh=()=>({s:preset(),skill:.12,record:0,courtVersion:3})
const memory=fresh()
try{
 const old=JSON.parse(localStorage.getItem('shift-2'))
 if(old){
  const settings=Object.assign(preset(),old.s)
  Object.assign(memory,old,{s:settings,skill:old.skill??.12,record:old.record||0})
  restoreSizes(settings,old)
  if(!old.courtVersion||old.courtVersion<2){
   settings.offset=0;settings.serve=1
   memory.skill=Math.min(.12,memory.skill)
   memory.vr=memory.desktop=false
  }
  memory.courtVersion=3
 }
}catch{}
const s=memory.s
function save(){try{localStorage.setItem('shift-2',JSON.stringify(memory))}catch{}}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1,.035,90),rig=new T.Group()
rig.add(camera);scene.add(rig)
const anchor=new CourtAnchor(rig,s)
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.domElement.id='game';document.body.append(renderer.domElement)
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor')
renderer.xr.setFramebufferScaleFactor(.95)
const sound=new Mixer(s),arena=world(scene,renderer,query.get('look')==='flat')
// Cut to the sideline on a flat display only. XR never moves the viewer.
const sideline=new T.PerspectiveCamera(36,1,.05,90)
sideline.position.set(3.34,1.19,-.98)
sideline.lookAt(0,.70,-1.76)
arena.venue(s.arena)
const game=new Match(s,emit),rival=new Rival(scene,arena.other,renderer,camera)
const bench=query.get('bench')
try{
 connect(game.reader,new Worker(new URL('./stroke-worker.js',import.meta.url),{type:'module'}),bench==='onnx')
}catch{game.reader.engine='off'}
const ui=new Panels(scene,s,game,act),input=new Input(renderer,rig,camera,s,ui,act)
ui.skill=memory.skill;ui.record=memory.record
let bonus='',until=0,started=false,request=0,vr=false,waiting='',prevTime=0,t=0,paused=false
let activeMax=0,activeSum=0,activeN=0,peakDraw=0,peakTri=0
let intro=null
const trackers={head:anchor.head,grip:null,free:null}
let previous=pose(),lost=0,freeze=false,frames=0,lastPose=false,maxFrame=0
const timing=[],dtList=[]
function resize(){
 if(ui.xr)return
 const w=innerWidth,h=innerHeight
 renderer.setSize(w,h,false);camera.aspect=w/h
 sideline.position.z=-.98-game.court.dz
 sideline.lookAt(0,.70,-1.76-game.court.dz)
 sideline.aspect=camera.aspect;sideline.fov=Math.min(80,Math.max(36,45/camera.aspect))
 sideline.updateProjectionMatrix()
 const lobby=ui.page==='lobby'&&w/h>=1.3,fit=ui.page==='fit'||ui.page==='grab'
 camera.fov=lobby?34:fit?53:Math.min(91,Math.max(53,61/aspect()))
 camera.position.set(0,lobby?1.33:1.52,(lobby?.76:2.67+s.offset*.01)+game.court.dz)
 camera.lookAt(lobby?-.77:0,lobby?1.15:.94+game.court.dy,lobby?-1.82-game.court.dz:-.05)
 camera.rotation.order='YXZ'
 camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function aspect(){return camera.aspect}
function show(p){
 if(p){input.haptics.stop();game.cancelBall()}
 if(input.hold){input.hold=null;ui.held=false}
 if(p!=='grab')ui.notice='';if(p!=='lobby')waiting=''
 if(p==='pause'&&bench){
  const r=readerStats(game.reader)
  ui.bench=[r.engine+'   '+r.completed+'회    추론 P95  '+r.p95ms+' ms    왕복  '+r.roundTrip95ms+' ms',
   '프레임 P95  '+r.frame95ms+' ms    20ms 초과  '+r.slowFrames+' / '+r.frameCount+'    폐기  '+r.stale]
 }
 ui.paused=paused
 ui.set(p);lastPose=false
 ui.panel.position.set(p==='lobby'?-.65:p==='grab'?-.42*s.hand:0,p==='grab'?1.68:1.36,.43+game.court.dz)
 ui.panel.scale.setScalar(p==='grab'?.64:p==='lobby'?.88:1)
 ui.panel.rotation.y=p==='lobby'?.27:0
 pause.hidden=!!p||ui.xr;status.hidden=true
 resize()
}
function emit(type,d){
 if(type==='lifted'){sound.sound('tick');if(ui.xr)input.buzz(.16,26);return}
 if(type==='drill'){
  ui.samples[d.stage]=d.hit
  paused=false;show('compare');return
 }
 if(type==='talk'&&game.exercise)return
 if(type==='talk'){sound.voice(d);return}
 if(type==='done'){
  if(!game.tutorial&&!s.level)memory.skill=game.skill
  ui.skill=memory.skill
  ui.record=memory.record=Math.max(memory.record,game.bonus);save();show('result');return
 }
 if(type==='point')arena.pets.point(game)
 if(type==='point'&&!game.tutorial&&!game.practice&&!s.level){
  memory.skill=ui.skill=game.skill;save()
 }
 if(type==='hit'){
  arena.impact(d.p,!d.side)
  if(!d.side&&d.physical&&ui.xr)input.haptics.play(input.main?.source?.gamepad,d.profile.haptic)
 }
 if(type==='bonus'&&d.bull&&ui.xr&&input.free)input.buzz(.19,18,input.free)
 if(type==='bonus'){bonus=(d.bull?'BULL!  ':'CHAIN × '+game.combo+'    ')+'+'+d.points;until=t+.88}
 sound.sound(type,d)
}
async function load(){
 const id=++request
 ui.error=false;ui.loading=true;ui.draw()
 sound.load(s.player)
 try{
  await rival.select(s.player)
  if(id!==request)return
  ui.loading=false;ui.draw()
  if(waiting){let next=waiting;waiting='';act(next)}
 }catch(err){
  console.error(err);if(id!==request)return
  ui.error=true;ui.loading=false;waiting='';if(started)show('lobby')
 }
}
function tutorialSetup(){
 waiting='';paused=false;lost=0;bonus='';until=0
 sound.muteVoice();game.phase='idle';game.exercise=null;game.reader.start(0)
 ui.stage=0;ui.samples=[];ui.first=true
 show('starter')
}
function finishWipe(error){
 if(!ui.resetting)return
 ui.resetting=false
 if(error){ui.resetError='저장소에 접근하지 못했어요. 다시 시도해 주세요.';ui.draw();return}
 try{localStorage.removeItem('shift-2')}
 catch{ui.resetError='스윙 기록은 지웠지만 게임 설정을 지우지 못했어요.';ui.draw();return}
 const initial=fresh()
 for(const k of Object.keys(memory))delete memory[k]
 for(const k of Object.keys(s))delete s[k]
 Object.assign(s,initial.s)
 Object.assign(memory,initial,{s})
 ui.skill=memory.skill;ui.record=ui.slot=0;ui.fine=false;ui.askErase=false
 ui.beforeCourt=null;ui.slotText='';ui.resetError=''
 game.court=measure(s);game.score=[0,0];game.feet=null;game.skill=memory.skill
 game.plan=game.stroke=null;game.tutorial=false;game.bonus=0;game.hand.clear()
 game.reader.storage=null
 sound.dialogue.used.clear();sound.dialogue.recent.clear()
 arena.venue(s.arena);tutorialSetup()
 if(started){if(ui.xr)anchor.requested=true;load()}
 else show('')
}
game.reader.onFailure=()=>{if(ui.resetting)finishWipe(true)}
game.reader.onStorage=data=>{
 if(data.wiped){finishWipe(data.error);return}
 if(data.slot!==ui.slot||ui.page!=='profile')return
 ui.slotText=data.error?'저장소를 사용할 수 없습니다.':'저장된 타구  '+data.count+' / 16'
 if(data.record){
  const a=document.createElement('a')
  const json=JSON.stringify(data.record,(_,value)=>value instanceof Float32Array?Array.from(value):value)
  a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
  a.download='jepa-player-'+data.slot+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),12000)
 }
 ui.draw()
}
function act(a){
 if(ui.resetting)return
 if(intro){if(a==='swing'||a==='pause')intro.skip();return}
 switch(a){
  case 'replayTutorial':tutorialSetup();return
  case 'wipe':ui.resetError='';show('wipe');return
  case 'confirmWipe':
   if(ui.page!=='wipe')return
   ui.resetting=true;ui.draw()
   if(game.reader.worker)game.reader.worker.postMessage({manage:'wipe'})
   else new PlayerStore().eraseAll().then(()=>finishWipe(false),()=>finishWipe(true))
   return
  case 'resetLevel':
   memory.skill=ui.skill=.12
   if(paused&&!s.level&&!game.exercise&&!game.tutorial)game.skill=.12
   ui.draw();return
  case 'court':
   ui.courtFrom=ui.page
   ui.beforeCourt={tableSize:s.tableSize,tableHeight:s.tableHeight,offset:s.offset,batSize:s.batSize,rebound:s.rebound,acceleration:s.acceleration,arena:s.arena}
   ui.restartPoint=paused&&game.phase!=='break'
   show(a);return
  case 'applyCourt':{
   const old=ui.beforeCourt
   const resizeTable=s.tableSize!==old.tableSize||s.tableHeight!==old.tableHeight
   if(resizeTable){
    const prev=game.court
    game.court=measure(s)
    if(paused){
     if(game.target)game.target.multiplyScalar(game.court.scale/prev.scale).setY(game.court.H)
     if(game.phase==='break'){
      const shift=game.court.dz-prev.dz
      game.aiZ-=shift
      for(const foot of game.feet){
       foot.z-=shift
       if(foot.phase<1){foot.fromZ-=shift;foot.toZ-=shift}
      }
     }else{
      game.feet=null
      if(game.exercise)game.exercise=lesson(game.exercise.stage,ui.xr&&anchor.valid?anchor.previous.y:1.57)
      game.round()
     }
    }
   }
   if(ui.xr)anchor.shiftEndLine(game.court.L-measure(old).L+(s.offset-old.offset)*.01)
   show(ui.courtFrom||'lobby');return
  }
  case 'venue':arena.venue(s.arena);return
  case 'profile':ui.slot=s.slot;show('profile');act('inspectSlot');return
  case 'inspectSlot':
   ui.askErase=false
   ui.slotText=game.reader.worker?'불러오는 중…':'예측기를 사용할 수 없습니다.'
   if(ui.slot)game.reader.worker?.postMessage({manage:'read',slot:ui.slot})
   ui.draw();return
  case 'eraseSlot':
   if(!ui.askErase){ui.askErase=true;ui.draw();return}
   ui.askErase=false
   game.reader.worker?.postMessage({manage:'remove',slot:ui.slot})
   return
  case 'exportSlot':game.reader.worker?.postMessage({manage:'export',slot:ui.slot});return
  case 'setSlot':
   s.slot=ui.slot
   if(paused&&!game.exercise&&!game.tutorial){game.reader.clear();game.reader.worker?.postMessage({reset:true,slot:s.slot})}
   save();show('settings');return
  case 'save':{
   if(ui.page!=='court')save()
   return
  }
  case 'swap':{
   memory['grip'+(-s.hand)]={xyz:[...s.xyz],grip:s.grip}
   const old=memory['grip'+s.hand];s.xyz=old?.xyz||[0,0,0,0,0,0];s.grip=old?.grip||0;break
  }
  case 'resetGrip':s.xyz=[0,0,0,0,0,0];ui.notice='';break
  case 'resetGear':{const p=preset();s.kit=-1;s.fh=p.fh;s.bh=p.bh;s.blade=0;break}
  case 'center':if(ui.xr){if(ui.page)anchor.requested=true}else resize();break
  case 'tick':sound.sound('tick');break
  case 'load':waiting='';sound.muteVoice();load();break
  case 'lobby':if(ui.page==='anticipate'||ui.page==='compare')memory.anticipation=true;if(ui.xr)memory.vr=true;else memory.desktop=true;ui.first=false;waiting='';paused=false;game.phase='idle';sound.muteVoice();show(a);break
  case 'anticipate':
   ui.stage=0;ui.samples=[];paused=false;show(a);return
  case 'nextRead':
   if(++ui.stage<3){act('tryRead');return}
   memory.anticipation=true;save();act('lobby');return
  case 'tryRead':case 'lesson':case 'play':
   if(ui.error){show('lobby');return}
   if(ui.loading){waiting=a;show('lobby');waiting=a;return}
   if(ui.xr)memory.vr=true;else memory.desktop=true
   ui.first=false;paused=false;bonus='';lost=0;activeMax=activeSum=activeN=peakDraw=peakTri=0
   game.desktop=!ui.xr;game.xr=ui.xr
   const eye=ui.xr&&anchor.valid?anchor.previous.y:1.57
   game.start(a==='lesson',memory.skill,a==='tryRead'?lesson(ui.stage,eye):null)
   show('');save();break
  case 'swing':
   if(!ui.page)game.trigger()
   break
  case 'back':
   if(ui.page==='court'){Object.assign(s,ui.beforeCourt);arena.venue(s.arena);show(ui.courtFrom||'lobby')}
   else if(ui.page==='wipe')show('settings')
   else if(ui.page==='profile')show('settings')
   else if(ui.page==='grab')show('fit')
   else if(ui.page==='pause')act('resume')
   else if(ui.page==='compare')act('nextRead')
   else if(ui.page==='anticipate'&&ui.first)show('fit')
   else if(ui.page==='rules'&&ui.first)act('anticipate')
   else if(ui.page==='fit'&&ui.first)show('starter')
   else if(ui.page!=='lobby')act(paused?'pause':'lobby')
   else if(ui.xr)renderer.xr.getSession()?.end()
   else{started=false;title.hidden=false;show('');pause.hidden=true}
   break
  case 'pause':paused=true;sound.muteVoice();show(a);break
  case 'resume':
   if(ui.interrupted){launch();return}
   paused=false;lost=0;show('');break
  case 'endMatch':
   if(!ui.interrupted||busy)return
   ui.interrupted=false;paused=false;game.phase='idle';show('')
   title.hidden=false;pause.hidden=true;return
  default:show(a)
 }
}
function entrance(){
 if(ui.first)show('starter')
 else if(!memory.anticipation)act('anticipate')
 else show('lobby')
}
function opening(){
 started=true;title.hidden=true
 ui.set('');pause.hidden=status.hidden=true
 if(import.meta.env.MODE==='practice-preview'||(qa&&query.has('skipIntro'))){entrance();return}
 intro=new Intro(renderer,camera,s.volume,cancel=>{
  intro=null;lastPose=false;prevTime=0
  if(!cancel&&started)entrance()
 })
}
addEventListener('keydown',ev=>{
 if(intro&&['Escape','Space','Enter'].includes(ev.code)){
  ev.preventDefault();ev.stopImmediatePropagation();intro.skip()
 }
},true)
function flatStart(playMovie=false){
 ui.xr=false;rig.position.set(0,0,0);rig.rotation.set(0,0,0)
 ui.first=!memory.desktop
 memory.desktop=true;save()
 started=true;title.hidden=true
 if(playMovie)opening()
 else show(ui.first?'fit':'lobby')
}
let busy=false,waitingForXR=false
async function launch(){
 if(busy||started||waitingForXR)return
 const returning=ui.interrupted
 busy=true;sound.open();sound.sound('tick');sound.load(s.player)
 if(returning){ui.returnError='';ui.draw()}
 if(ui.error)load()
 try{
  if(vr||navigator.xr&&await navigator.xr.isSessionSupported('immersive-vr')){
   const session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor'],optionalFeatures:['bounded-floor','high-refresh-rate']})
   ui.xr=true;camera.position.set(0,0,0);camera.quaternion.identity();rig.position.set(0,0,game.court.L+.42+s.offset*.01)
   session.addEventListener('end',()=>{
    // The Quest runtime may reserve Menu and end immersive mode without
    // sending a button event. Keep the match frozen in this tab.
    const interrupted=!!(started&&!intro&&(paused||!ui.page)&&game.phase!=='idle'&&game.phase!=='done')
    anchor.detach();rig.scale.setScalar(1);input.haptics.stop();intro?.close(true)
    started=false;ui.xr=false;ui.interrupted=paused=interrupted
    if(!interrupted)game.phase='idle'
    title.hidden=interrupted;rig.position.set(0,0,0);rig.rotation.set(0,0,0)
    show(interrupted?'pause':'');pause.hidden=true;sound.muteVoice()
   })
   session.addEventListener('visibilitychange',()=>{
    input.menuKey=true
    if(session.visibilityState!=='visible'&&!ui.page)act('pause')
   })
   await renderer.xr.setSession(session)
   if(session.supportedFrameRates?.includes(72))session.updateTargetFrameRate(72).catch(()=>{})
   renderer.xr.setFoveation(.55)
   anchor.bind(renderer.xr.getReferenceSpace())
   if(returning){
    started=true;title.hidden=true;ui.interrupted=false
    input.menuKey=input.key=true
    lost=prevTime=0;show('pause')
   }else{ui.first=!memory.vr;opening()}
  }else{
   if(returning)throw Error('XR unavailable')
   if(!document.fullscreenElement)document.documentElement.requestFullscreen?.({navigationUI:'hide'}).catch(()=>{})
   flatStart(true)
  }
 }catch(err){
  if(returning){ui.xr=false;ui.returnError='VR 연결을 확인하고 다시 시도해 주세요.';ui.draw();busy=false;return}
  msg.textContent='VR 연결을 확인한 다음 다시 눌러 주세요.   ·   화면으로 시작'
  msg.onclick=()=>{msg.textContent='';flatStart(true)};ui.xr=false;console.warn(err.name)
 }
 busy=false
}
let prepared=false
if(navigator.xr)navigator.xr.isSessionSupported('immersive-vr').then(ok=>{
 vr=ok
 if(ok&&!prepared&&!started&&!busy){
  waitingForXR=true;start.disabled=true;start.querySelector('span').textContent='LOADING'
  // Device initialisation can block the first XR frame. Keep output suspended
  // until the actual user gesture, and allow a lazy retry on stricter devices.
  try{
   sound.prepare()
   if(sound.ctx.state==='running')sound.ctx.suspend().catch(()=>{})
  }catch{}
 }
}).catch(()=>{})
start.addEventListener('click',launch)
addEventListener('keydown',ev=>{if(!started&&['Space','Enter'].includes(ev.code)){ev.preventDefault();launch()}})
pause.onclick=()=>act('pause')
addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!ui.page)act('pause')})
addEventListener('resize',resize)
resize()
// Keep the first upload of skinning buffers, morph textures and effect shaders outside immersive play.
const ready=load()
async function warmTitle(){
 const [roster]=await Promise.all([
  Promise.all([0,1,2].map(i=>rival.prefetch(i).catch(()=>null))),
  arena.pets.ready,arena.venue.ready,ready
 ])
 arena.venue(s.arena)
 if(started||busy||renderer.xr.isPresenting)return
 if(vr){
  ui.page=memory.vr?'lobby':'starter'
  ui.draw(false);renderer.initTexture(ui.tex)
  ui.page='';ui.buttons=[]
 }
 const extra=roster.filter(o=>o&&o!==rival.root)
 const changed=[]
 scene.traverse(o=>{if(!o.visible){changed.push(o);o.visible=true}})
 for(const o of extra){o.position.z=-1.8;scene.add(o)}
 try{
  renderer.setScissor(0,0,8,8);renderer.setScissorTest(true)
  renderer.render(scene,camera)
 }finally{
  renderer.setScissorTest(false)
  for(const o of extra)o.removeFromParent()
  for(const o of changed)o.visible=false
  arena.venue(s.arena)
 }
}
warmTitle().catch(e=>console.warn(e.message)).finally(()=>{
 prepared=true;waitingForXR=false;start.disabled=false;start.querySelector('span').textContent='PRESS START'
})
addEventListener('pagehide',event=>{if(!event.persisted){anchor.detach();rig.scale.setScalar(1);input.haptics.stop();intro?.close(true);game.reader.worker?.terminate();rival.dispose()}})
const fontReady=Promise.all([document.fonts.load('400 48px "Black Han Sans"','라켓 맞춤 게임 설정 승리 지피 123'),document.fonts.load('800 32px "Noto Sans KR Variable"','라켓 맞춤 게임 설정 승리 지피 123')])
document.fonts.addEventListener('loadingdone',()=>{ui.draw(false);ui.prev=ui.lastStatus=null})
function frame(ms,xrFrame){
 if(ui.xr)anchor.sample(xrFrame,!!ui.page)
 const raw=prevTime?ms-prevTime:13.89;prevTime=ms
 if(intro){intro.render();return}
 if(!started&&frames>2&&rival.loaded===s.player&&arena.other.visible)return
 if(freeze)return
 const dt=clamp(raw*.001,.0001,.042)
 t+=dt

 if(started){
  input.update(dt)
  if(ui.xr&&!ui.page&&!input.tracking){
   game.cancelBall()
   lastPose=false;lost+=dt;if(lost>.31)act('pause')
  }else if(!ui.page){
   lost=0
   if(!lastPose||raw>80||previous.p.distanceTo(input.current.p)>.48){
    game.reader.clear()
    previous.p.copy(input.current.p);previous.q.copy(input.current.q);lastPose=true
   }
   if(ui.xr&&game.hand.held&&(!input.free||raw>70))game.cancelBall()
   const tracked=ui.xr&&anchor.tracked&&input.tracking&&input.free?.grip.visible
   if(tracked){trackers.grip=input.main.pose;trackers.free=input.free.pose}
   game.update(dt,previous,input.current,!ui.xr,input.free?.pose.p,false,tracked?trackers:null)
   previous.p.copy(input.current.p);previous.q.copy(input.current.q)
  }
  arena.player.position.copy(input.current.p);arena.player.quaternion.copy(input.current.q)
 }
 arena.player.visible=started&&game.phase!=='review'&&(ui.xr?input.tracking:true)&&(!ui.page||ui.page==='fit'||ui.page==='grab')
 const menu=!!ui.page&&!paused||!started
 const voice=sound.mouth()
 arena.other.visible=!!rival.root
 const slow=game.phase==='review'&&!menu,view=slow?game.exercise.view:game
 const animDt=slow?dt*game.exercise.rate:dt
 rival.animate?.(view,slow?view.clock:t,animDt,voice,menu)
 arena.update(view,animDt,!!ui.page||!started)
 arena.coach(game,!!ui.page||!started)
 ui.hud(sound.sub,t<until?bonus:'')
 if(started&&!ui.xr&&!ui.page){
  const hint=game.exercise?game.info:game.phase==='break'?game.reason:game.phase==='ready'&&!game.server?'클릭 또는 스페이스로 서브':game.tutorial?game.info:''
  status.hidden=!hint;if(status.textContent!==hint)status.textContent=hint
 }
 renderer.render(scene,slow&&!ui.xr?sideline:camera)
 frames++
 if(started){
  if(!ui.page&&game.phase==='play'){
   activeSum+=raw;activeN++;activeMax=Math.max(activeMax,raw)
   const r=game.reader
   r.frames[r.frameCount++%r.frames.length]=raw
   if(raw>20)r.slowFrames++
   peakDraw=Math.max(peakDraw,renderer.info.render.calls);peakTri=Math.max(peakTri,renderer.info.render.triangles)
  }
  maxFrame=Math.max(raw,maxFrame)
  dtList[frames%144]=raw;timing[frames%144]=renderer.info.render.calls
 }
}
renderer.setAnimationLoop(frame)
if(qa){
 window.__qaHook={get intro(){return intro},game,ui,input,act,arena,rival,scene,camera,renderer,anchor,rig,
  async screen(page,index=0){
   await fontReady;if(!started)flatStart()
   s.player=index;await load();show(page)
   if(page==='')act('play')
   if(page==='fit')ui.first=true
   ui.draw();await document.fonts.ready;ui.draw(false)
  },
  async view({index=0,eye=0,shot='',phase=0}={}){
   await this.screen('',index)
   freeze=true
   if(eye){
    camera.fov=81;camera.position.set(eye*.032,1.62,2.035)
    camera.lookAt(eye*.032,.98,-.56);camera.updateProjectionMatrix()
   }
   if(shot){
    const back=shot==='back'
    game.set('play');game.serve=false;game.server=0
    const at=2.2
    const p=game.ball.p.set(back?.32:-.32,shot==='smash'?1.41:.996,-1.416)
    game.plan={p:p.clone(),x:0,at,back,kind:shot};game.clock=at+phase
    p.z-=Math.min(phase,0)*4.5
   }
   arena.player.position.set(.265,1.01,1.49)
   arena.other.visible=!!rival.root
   rival.animate(game,1.983,.016,0,false)
   ui.hud('','');arena.update(game,0,false);renderer.render(scene,camera)
  },
  freeze(b){freeze=b},
  step(dt){freeze=false;frame(prevTime+dt*1000);freeze=true},
  render(dx=0,dy=0){camera.setViewOffset(innerWidth,innerHeight,dx,dy,innerWidth,innerHeight);renderer.render(scene,camera);camera.clearViewOffset()},
  stats(){const {calls,triangles}=renderer.info.render;return {jepa:readerStats(game.reader),calls,triangles,activeMax,activeAvg:activeSum/activeN,activeN,peakDraw,peakTri,avgMs:dtList.reduce((a,b)=>a+b,0)/dtList.filter(Boolean).length,maxFrame,frames,tex:renderer.info.memory.textures,model:rival.loaded,phase:game.phase}}
 }
}
