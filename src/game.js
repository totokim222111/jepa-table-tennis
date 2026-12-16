import {measure} from './dimensions.js'
import {Vector3 as V} from 'three'
import {waitForLift,recordFootwork,beginReplay,advanceReplay,coaching} from './lesson.js'
import {FreeHand} from './toss.js'
import {variation,varyReturn} from './tactics.js'
import {impactProfile} from './feedback.js'
import {StrokeReader} from './anticipation.js'
import {state,fly,contact,surface,STEP,mixPose,pose,aim,serveShot,predict,clamp,lerp} from './physics.js'
import {styles,moveAthlete,resetAthlete,ease} from './athlete.js'
export const cast=[
 {id:'chatjip',name:'지피',style:'올라운드 드라이브형',note:'양핸드 회전과 코스 전환',color:'#94dbff'},
 {id:'gemhwang',name:'젬',style:'전진속공형',note:'이른 타점과 짧은 스윙',color:'#ffd24b'},
 {id:'claude',name:'클로드',style:'왼손 커트 주전형',note:'깊은 커트와 역회전 변화',color:'#ffadd0'}
]
export const modes=['아케이드','정통 단식','연습 랠리']
export const levels=['맞춤','입문','동호인','선수','마스터']
const old=new V(),origin=new V(),prev=pose(),now=pose()
const observedBat=pose(),observedBall=new V()
export function server(score){
 const n=score[0]+score[1]
 return n<20?1-Math.floor(n/2)%2:1-(n%2)
}
export function won(score){return Math.max(...score)>=11&&Math.abs(score[0]-score[1])>=2}
export class Match{
 constructor(s,emit,rand=Math.random){
  this.reader=new StrokeReader();this.hand=new FreeHand()
  this.s=s;this.court=measure(s);this.rand=rand;this.emit=emit;this.ball=state();this.phase='idle';this.clock=0;this.aiX=0;this.moving=0
  this.score=[0,0];this.lastHit={};this.fx=0;this.tip='';this.combo=0;this.readyTime=0
 }
 start(tutorial=false,skill=.31,exercise=null){
  this.court=measure(this.s)
  this.exercise=exercise
  this.reader.start(tutorial||exercise?0:this.s.slot)
  this.previousSpeed=0;this.nextWhoosh=0;this.nextRead=0;this.nextBreath=0;this.nextChange=0;this.previousChange=null
  this.tutorial=tutorial;this.arc=!tutorial&&this.s.mode===0;this.practice=!tutorial&&this.s.mode===2
  this.skill=tutorial?.13:[skill,.1,.43,.72,.95][this.s.level]
  if(exercise){this.practice=true;this.arc=false;this.skill=.95}
  this.score=[0,0];this.lastHit={};this.maxRally=0;this.hits=0;this.maxSpeed=0;this.bonus=0;this.bestChain=0;this.combo=0;this.tries=0;this.bulls=0;this.returns=0;this.receives=0;this.fore=0;this.back=0
  this.aiX=0;this.target=new V(-.39*this.court.scale,this.court.H,-.85*this.court.scale);this.round()
  if(!exercise)this.emit('talk','start')
 }
 round(){
  this.reader.clear()
  this.server=this.practice?1:server(this.score)
  this.set('ready');this.rally=0;this.plan=null;this.stroke=null;this.winner=null;this.reason='';this.tease=false
  this.loadedAt=-Infinity;this.hand.clear();this.ball.p.set(.317,1.025+this.court.dy,-1.565-this.court.dz);this.ball.v.setScalar(0);this.ball.w.setScalar(0)
  this.side=this.server;this.bounces=0;this.net=false;this.serve=true;this.tip='';this.combo=0
  if(!this.feet||this.tries===0)resetAthlete(this)
  if(this.server&&this.rand()<.31&&this.score[0]+this.score[1]>0)this.emit('talk','serve')
 }
 set(phase){this.phase=phase;this.time=0}
 get help(){return this.tutorial||this.s.assist===2}
 get helper(){return this.help?1:this.s.assist===1?.4:0}
 get manual(){return !!this.xr&&this.s.serve===1}
 get autoServe(){return !this.manual}
 cancelBall(){
  if(!this.hand.held)return
  this.hand.clear();this.tip=''
 }
 grabBall(point){
  if(!this.manual||this.phase!=='ready'||this.server||!point)return false
  this.hand.clear();this.hand.held=true;this.hand.push(point,0)
  this.ball.p.copy(point);this.ball.p.y+=.055
  this.tip=''
  return true
 }
 releaseBall(){
  if(!this.hand.held||this.phase!=='ready'||this.server)return
  const {p,v,w}=this.ball
  v.copy(this.hand.velocity);this.hand.clear()
  if(p.z<this.court.L||p.y<this.court.H||v.y<1.8||Math.hypot(v.x,v.z)>v.y*.54){
   this.tip=p.z<this.court.L||p.y<this.court.H?'끝선 뒤, 상판 위에서 다시 쥐세요':'빈손으로 다시 쥐고 위로 16cm 이상 던지세요'
   v.setScalar(0);return
  }
  this.tip='';this.launch=this.apex=p.y;w.setScalar(0);this.set('toss')
  this.emit('toss',{p,side:0})
 }
 get info(){
  if(this.tip)return this.tip
  if(this.exercise?.guided)return coaching(this)
  if(this.exercise)return ['1 / 3   가볍게 정면으로 밀어 보세요','2 / 3   높이 들었다가 힘을 빼고 톡','3 / 3   마지막에 라켓 면을 틀어 보세요'][this.exercise.stage]
  if(this.phase==='ready'&&!this.server)return this.autoServe?'내 서브  ·  트리거로 토스':this.hand.held?'끝선 뒤에서 위로 던지며 놓으세요':(this.s.hand>0?'왼손':'오른손')+' 트리거를 눌러 공을 쥐세요'
  if(this.phase==='toss')return '공이 내려올 때 앞으로 스윙'
  if(this.tutorial){
   const n=this.score[0]+this.score[1]
   return n<2?'한 번 튄 공을 가볍게 밀어요':n<4?'내 쪽 한 번, 상대 쪽 한 번':n<6?'라켓을 위로 쓸어 올려 보세요':n<8?'면을 조금 닫고 빠른 공을 막아요':n<10?'백핸드는 몸 앞에서 짧게':'11점 선취  ·  듀스는 두 점 차'
  }
  if(this.phase==='ready')return this.practice?'리시브 연습':this.arc?'노란 표적을 노려 보세요':'상대 서브'
  return ''
 }
 trigger(){
  if(this.phase==='review'){this.completeExercise();return}
  if(this.phase==='break'&&this.time>.46){this.round();return}
  if(this.phase!=='ready'||this.server)return
  if(this.manual)return
  const p=this.ball.p
  p.set(-.17*this.s.hand,1+this.court.dy,1.63+this.court.dz)
  this.tip='';this.launch=p.y;this.ball.v.set(0,2.38,0);this.set('toss')
  this.emit('toss',{p:this.ball.p,side:0})
 }
 planAI(){
  const s=styles[this.s.player]
  const {dz,scale}=this.court
  const t=predict(this.ball,this.serve,s.depth+dz,!this.serve,this.court)
  if(!t)return
  const handed=this.s.player===2?-1:1
  const {p,time}=t,d=this.skill,back=(p.x-this.aiX)*handed>-.114
  const defend=this.s.player===2&&p.y<1.37
  const kind=defend?'cut':p.y>1.17&&(this.rand()<.5+d*.45||this.s.player===1)?'smash':back?'back':'drive'
  const x=clamp(p.x+handed*(back?-s.back:s.fore),-1.1*scale,1.1*scale)
  const z=clamp(p.z-(back?.482:.429),-2.69-dz,-1.67-dz)
  // The first step is locked from pre-contact data. A wrong read
  // keeps its momentum until the same visual reaction delay has passed.
  const read=this.serve?0:this.reader.lock(this.clock)
  const easeIn=this.s.level===0?clamp((.42-d)/.38,0,1):0
  const wait=Math.min((.062+.164*(1-d)+.054*easeIn)*s.delay*(1-.23*read*d),time*.46)
  const reach=(time-wait)*(1.75+1.94*d)*s.pace+.09
  const difficult=clamp((this.ball.v.length()-5)*.019+Math.abs(p.x)*.12+this.ball.w.length()*.00033,0,.55)
  const miss=Math.abs(x-this.aiX)>reach||p.y>1.85||p.z>-.84-dz||this.rand()<(this.practice?.01:(.08+difficult+.15*easeIn)*Math.pow(1-d,1.3))
  this.plan={p,x,z,kind,back,read,approach:this.aiZ+s.home+dz,lead:read?this.reader.step:0,push:read?this.reader.push:0,
   key:this.reader.fresh(this.clock)?this.reader.key:undefined,depth:this.reader.rawDepth,trust:read?this.reader.trust:0,
   observed:!this.serve&&this.reader.fresh(this.clock),generation:this.reader.generation,profile:this.reader.profile,until:this.reader.last,start:this.clock,at:this.clock+time,go:this.clock+wait,miss}
  // Footwork commits to the model's previous step. A player who already
  // moved forward or did not read the windup has no backward load to shed.
  const retreat=-this.plan.approach
  const loaded=(read&&this.reader.push<-.009)||this.clock-this.loadedAt<.155
  if(loaded&&retreat>.025&&z-this.aiZ>.09){
   this.plan.check=clamp((retreat-.01)/.14,.5,1)
   this.plan.plantTime=.055+.067*this.plan.check
  }
  if(read&&Math.abs(this.aiX)>.035&&this.aiX*p.x<-.004&&this.reader.step*this.aiX>0)
   this.plan.wrongSide=Math.sign(this.aiX)*clamp(Math.abs(this.aiX)/.135,.35,1)
  const change=variation(this,this.plan,this.ball.p.z)
  if(change){
   this.plan.variation=change
   this.plan.kind=change==='drop'?'touch':'drive'
  }
 }
 aiStrike(serving){
  const {p,v,w}=this.ball,d=this.skill,i=this.s.player
  const type=serving?'serve':this.plan.kind
  const strain=serving?0:clamp((this.plan.load||0)+Math.hypot(this.moving,this.vz)*.14,0,1)
  const change=serving?undefined:this.plan.variation
  this.stroke={at:this.clock,p:p.clone(),kind:type,variation:change,back:serving||this.plan?.back,strain}
  this.plan=null
  const softStart=this.s.level===0&&!this.exercise?clamp((.45-d)/.41,0,1):0
  const spread=(this.tutorial?.23:.41+d*.26-.17*softStart),side=this.rand()<.5?-1:1
  let x=spread*side*(.15+.85*this.rand())
  if(this.practice&&this.s.drill){
   const dir=[0,1,-1,(this.tries+this.rally)%2===0?1:-1,0][this.s.drill]
   x=dir*this.s.hand*(.285+d*.125)
  }
  if(serving){
   if(softStart&&!this.practice)x=clamp(x,-.25,.25)
   const shot=this.exercise?serveShot(p,1,.06,0,.2,this.court):serveShot(p,1,x*this.court.scale,(this.rand()-.5)*d*85,d,this.court)
   v.copy(shot.v);w.copy(shot.w)
  }else{
   const smash=type==='smash',cut=type==='cut'
   const spin=(1-.45*strain)*(cut?-1:1)*(40+d*230)*[1.12,.78,1.36][i]*(1-.42*softStart)
   w.set(spin,(this.rand()-.5)*(i===2?240:93)*(.18+d),0)
   if(cut&&d>.5){
    // The left-hander alternates a loaded deep chop with a flatter float.
    const heavy=(this.returns+this.tries)%3!==1
    w.x*=heavy?1.14:.43
    w.y+=d*(this.stroke.back?-58:72)
    x=clamp(x+(this.stroke.back?-.075:.075)*d,-.67,.67)
   }
   x*=1-.52*strain
   const speed=(1-.28*strain)*(3.45+d*3.35-.4*softStart)*(i===1?1.22:1)*(smash?1.51:cut?.83:1)
   if(change){
    varyReturn(this.ball,change,x*this.court.scale,d,i,strain,this.rand(),this.court)
    this.previousChange=change
    this.nextChange=this.returns+(d<.6?3:2)
   }else v.copy(aim(p,x*this.court.scale,(cut?.91+this.rand()*.29:.55+this.rand()*.54)*this.court.scale,w,speed,this.court))
   if(this.rally>3&&!this.practice&&this.rand()<.14*(1-d))v.x+=side*1.45
   const vocal=smash||this.rand()<.24
   if(change==='burst')this.emit('talk','effort')
   else if(change!=='drop'&&!smash&&this.clock>=this.nextBreath&&(strain>.52||this.rally>=8)){
    this.emit('talk',i===1&&strain>.52?'rescue':'exhale')
    this.nextBreath=this.clock+3.8
   }else if(vocal&&change!=='drop')this.emit('talk',smash?'smash':this.rally>6?'rally':'effort')
  }
  this.receives++;this.hit(1,serving)
 }
 hit(side,serve){
  this.side=side;this.bounces=0;this.serve=serve;this.net=false;this.rally++;this.set('play')
  this.maxRally=Math.max(this.maxRally,this.rally)
  this.feedback(side,serve,side?null:this.lastHit)
  if(side===0){
   if(this.exercise){
    const r=this.reader
    this.exercise.hit={
     x:this.aiX,z:this.aiZ+styles[this.s.player].home+this.court.dz,
     ready:r.fresh(this.clock)&&r.confidence>0,guess:r.x,push:r.push,speed:this.ball.v.length()
    }
   }
   this.planAI()
  }
  this.reader.clear()
 }
 feedback(side,serve,hit){
  const {p,v,w}=this.ball
  const d={...(hit||{}),side,p,speed:v.length(),serve,kind:side?this.stroke?.kind:null}
  if(side){
   d.power=v.length()*.82;d.slip=w.length()*.024
   d.rubber=[1,3,4][this.s.player];d.blade=[2,3,4][this.s.player]
  }
  d.profile=impactProfile(d)
  d.physical=!!hit?.power
  this.emit('hit',d)
 }
 playerStrike(hit,desktop,serve){
  const {p,v,w}=this.ball
  if(serve&&this.manual&&this.apex-this.launch<.16){this.end(1,'토스 높이 부족');return}
  if(serve&&(p.z<this.court.L||p.y<this.court.H||this.beforeFall)){this.feedback(0,true,hit);this.end(1,'서브 위치 위반');return}
  if(!serve&&this.bounces<(this.serve?2:1)){this.feedback(0,false,hit);this.end(1,'바운드 전 타격');return}
  if(serve&&(desktop||this.autoServe)){
   const shot=serveShot(p,-1,clamp(p.x*.35+v.x*.05,-.53,.53),w.y*.24,.28,this.court)
   v.copy(shot.v);w.copy(shot.w)
  }else if(!serve&&(this.helper||desktop||this.exercise)){
   const factor=desktop||this.exercise?1:this.helper
   const x=clamp(p.x*.68+v.x*.16,-.69*this.court.scale,.69*this.court.scale)
   const speed=clamp(v.length()*.74,3.75,9)
   w.clampLength(0,470)
   // Coaching assists use measured racket speed on all three feeds.
   // No exercise index enters the planner or the neural model.
   const gentle=clamp((5.1-v.length())/2.8,0,1)
   const depth=this.exercise ? .96-.62*gentle : this.tutorial?.87:.94-.58*gentle
   v.lerp(aim(p,x,-depth*this.court.scale,w,this.exercise?Math.max(3.3,speed):speed,this.court),factor)
  }
  this.hits++
  if(!serve)this.returns++
  if(hit.side==='fh')this.fore++;else this.back++
  const spin= Math.abs(w.y)>Math.abs(w.x)?'횡회전':w.x<0?'전진 회전':'하회전'
  this.lastHit={...hit,spin:w.length()>22?spin:'무회전',speed:v.length(),rpm:w.length()*30/Math.PI}
  this.maxSpeed=Math.max(this.maxSpeed,v.length());this.hit(0,serve)
 }
 finishExercise(reason){
  this.reason=reason;this.plan=null;this.reader.clear()
  if(!beginReplay(this))this.completeExercise()
 }
 completeExercise(){
  this.set('done')
  if(this.exercise.guided){this.exercise.frames.length=0;this.exercise.view=null}
  this.emit('drill',this.exercise)
 }
 end(who,reason){
  if(this.exercise){this.finishExercise(reason);return}
  this.reader.clear()
  this.winner=who;this.reason=reason;this.set('break');this.plan=null
  if(who!==null){
   if(!this.practice)this.score[who]++
   this.tease=who===1&&this.s.tease&&!this.tutorial&&!this.practice&&this.rand()<.16
   if(!this.practice&&!this.tutorial&&!this.s.level){
    const deficit=this.score[1]-this.score[0]
    const change=who===0?.022+Math.min(.018,this.rally*.0016):-.051-Math.min(.036,Math.max(0,deficit)*.009)
    this.skill=clamp(this.skill+change,.035,.96)
   }
   this.tries++
   if(!this.practice||this.tries%4===0)this.emit('talk',this.tease?'taunt':this.rally>=8?'breath':who===1?'win':this.lastHit.speed>9?'wow':'lose')
  }
  this.emit('point',who)
 }
 bounce(){
  const p=this.ball.p
  const home=this.side===1?p.z<0:p.z>0
  if(this.serve&&this.bounces===0){
   if(!home)return this.end(1-this.side,'서브 첫 바운드 오류')
  }else if(this.bounces>=(this.serve?2:1))return this.end(this.side,'두 번 바운드')
  else if(home)return this.end(1-this.side,'자기 코트 바운드')
  else if(this.net&&this.serve)return this.end(null,'렛  ·  다시 서브')
  else if(!this.side&&this.arc){
   const bull=Math.hypot(p.x-this.target.x,p.z-this.target.z)<.21
   this.combo+=bull?2:1;this.bestChain=Math.max(this.bestChain,this.combo)
   const points=(bull?500:100)*Math.min(5,this.combo)
   this.bonus+=points;this.emit('bonus',{bull,points})
   if(bull)this.bulls++
   if(bull)this.target.set((this.rand()-.5)*1.03*this.court.scale,this.court.H,(-.44-this.rand()*.69)*this.court.scale)
  }
  if(this.exercise?.hit&&!this.side&&!this.bounces){
   this.exercise.hit.bounce=-p.z
   this.exercise.hit.landed=p.x
  }
  if(!this.exercise&&!this.side&&!this.serve&&!this.bounces&&this.plan?.observed&&!this.net){
   // Pair pre-impact features only with a real, legal bounce. Project the
   // measured rebound to the same reference plane as the training target.
   const {generation,profile,until,start,key,depth}=this.plan,v=this.ball.v
   // React to the actual landing and the pre-contact position. These
   // lines never affect predictions, random shot selection or scoring.
   if(-p.z<.55&&this.clock>=this.nextRead){
    const {approach,trust}=this.plan
    const cue=approach<-.055?'fooled':approach>.045&&trust>.28?'read':'short'
    this.emit('talk',cue)
    this.nextRead=this.clock+3.2
   }else if(this.stroke?.kind==='smash'&&this.clock>=this.nextRead){
    this.emit('talk','blocked')
    this.nextRead=this.clock+3.2
   }
   const dt=clamp((1.54+this.court.dz+p.z)/Math.max(.5,-v.z),0,.7)
   const landing=-p.z/this.court.scale
   const update={feedback:true,generation,profile,until,key,residual:landing-depth,
    x:p.x+v.x*dt,depth:landing,eta:this.clock-start+dt}
   if(this.reader.worker){this.reader.worker.postMessage(update);this.reader.learned++}
   else if(this.reader.memory?.learn(update))this.reader.learned++
  }
  this.bounces++
 }
 update(dt,a,c,desktop,hand,click=false,trackers=null){
  if(this.phase==='idle'||this.phase==='done')return
  if(this.phase==='review'){
   if(!advanceReplay(this,dt))this.completeExercise()
   return
  }
  if(this.hand.held){
   if(!hand||!this.hand.push(hand,dt))this.cancelBall()
   else{this.ball.p.copy(hand);this.ball.p.y+=.055}
  }
  if(this.exercise?.guided&&waitForLift(this,dt,c))return
  const count=Math.ceil(dt/STEP),h=dt/count,b=this.ball
  const bladeSpeed=dt>.003?a.p.distanceTo(c.p)/dt:0
  const acceleration=dt>.003?clamp((bladeSpeed-this.previousSpeed)/dt,-130,130):0
  this.previousSpeed=bladeSpeed
  // Controller speed is measured once per real frame. A miss has air noise only.
  if((this.phase==='play'||this.phase==='toss')&&this.clock>=this.nextWhoosh&&dt>.003){
   const speed=bladeSpeed
   if(speed>2.65&&speed<21&&c.p.z<a.p.z+.006){
    this.nextWhoosh=this.clock+.235
    this.emit('swing',{p:c.p,speed})
   }
  }
  mixPose(prev,a,a,0)
  for(let i=1;i<=count;i++){
   this.time+=h;this.clock+=h
   mixPose(now,a,c,i/count)
   if(this.phase==='break'){
    if(this.time>(this.practice?1.05:2.19)){
     if(won(this.score)){this.set('done');this.emit('done');this.emit('talk','match');return}
     this.round()
    }
   }else if(this.phase==='ready'){
    if(this.server)b.p.y=1.025+this.court.dy-.067*Math.sin(Math.PI*ease((this.time-.77)/.4))
    if(this.server&&this.time>=1.17-1e-7){
     this.set('aiToss');b.v.set(0,2.38,0);this.emit('toss',{p:b.p,side:1})
    }else if(!this.server){
     if(!this.hand.held)b.p.set(-.17*this.s.hand,1+this.court.dy,1.63+this.court.dz)
    }
   }else{
    old.copy(b.p);fly(b,h)
    if(this.phase==='aiToss'){
     if(this.time>=.465-1e-7)this.aiStrike(true)
    }else{
     const tossing=this.phase==='toss'
     if(tossing&&this.manual)this.apex=Math.max(this.apex,b.p.y)
     this.beforeFall=tossing&&b.v.y>=0
     if(tossing&&this.manual&&b.v.y<0&&this.apex-this.launch<.16){
      b.v.setScalar(0);this.set('ready');this.tip='토스가 낮아요  ·  16cm 이상 다시 던지세요';return
     }
     const validBall=this.side===1||tossing
     const canHit=validBall&&b.p.z>.04&&(!tossing||b.v.y<0)
     const hit=canHit&&contact(b,old,prev,now,h,this.s,this.helper*.018,acceleration)
     if(hit&&!tossing&&this.bounces<(this.serve?2:1)&&b.p.z>this.court.L){this.feedback(0,false,hit);this.end(0,'아웃')}
     else if(hit)this.playerStrike(hit,desktop,tossing)
     else if(tossing&&this.autoServe&&this.time>.47){
      this.playerStrike({sweet:1,side:'fh'},desktop,true)
     }else if(tossing&&b.p.y<this.court.H-.01)this.end(1,'서브 헛스윙')
     else if(!tossing){
      const fall=Math.abs(b.v.y),incoming=Math.abs(b.v.z)
      const event=surface(b,old.z,this.court)
      if(event==='net'){this.net=true;this.emit('net',{p:b.p,speed:incoming,tape:Math.abs(b.v.z)>incoming*.5})}
      if(event==='table'){this.emit('table',{p:b.p,speed:fall,spin:b.w.length(),edge:Math.abs(b.p.x)>this.court.W-.0265||Math.abs(b.p.z)>this.court.L-.025});this.bounce()}
      if(event==='dead'&&b.p.y<.021)this.emit('floor',{p:b.p,speed:fall})
      if(this.phase==='play'){
       if(this.plan&&this.clock>=this.plan.at-1e-7){
        const a=this.plan
        if(!a.miss&&this.bounces>=(this.serve?2:1)&&Math.abs(this.aiX-a.x)<.17&&Math.abs(this.aiZ-a.z)<.168)this.aiStrike(false)
        else {this.stroke={...a,miss:true};this.plan=null}
       }
       if(event==='dead'||this.time>3.7)this.end(this.bounces>=(this.serve?2:1)?this.side:1-this.side,this.bounces>=(this.serve?2:1)?'리턴 실패':this.net?'네트':'아웃')
      }
     }
    }
   }
   if(this.phase==='done'||this.phase==='review')return
   if(this.exercise&&this.side===1&&this.rally>=3&&this.time>.18){this.finishExercise('리턴');return}
   moveAthlete(this,h)
   mixPose(prev,now,now,0)
  }
  if(this.exercise?.guided)recordFootwork(this)
  if(!this.tutorial&&this.phase==='play'&&this.side===1&&b.v.z>0){
   // Express the measured approach in the encoder's original end-line
   // frame. Moving the table must not look like a change in the swing.
   const {dy,dz}=this.court
   observedBat.p.set(c.p.x,c.p.y-dy,c.p.z-dz);observedBat.q.copy(c.q)
   observedBall.set(b.p.x,b.p.y-dy,b.p.z-dz)
   this.reader.sample(this.clock,observedBat,observedBall,this.skill,this.s.player,(desktop?6:this.s.assist*2)+(this.s.hand===1?1:0),
    desktop?null:trackers,this.court,this.s.hand)
  }
 }
}
