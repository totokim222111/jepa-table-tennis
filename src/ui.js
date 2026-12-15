import {defaults,measure,resizeSetting} from './dimensions.js'
import {styles} from './athlete.js'
import {fooled} from './lesson.js'
import {canvas,plane,basic} from './world.js'
import {cast,levels,modes} from './game.js'
import {clamp,rubbers,blades,kits} from './physics.js'
const blue='#1449b7',yellow='#ffe337',white='#fffdf8',ink='#06143a',mid='#143575',muted='#bbdfff',mint='#64ffdb',red='#ff6956'
const gripNames=['셰이크핸드','중펜 · 펜홀더','일펜 · 펜홀더','어댑터']
const type=(px,head=false)=>head?'400 '+px+'px "Black Han Sans", sans-serif':'800 '+px+'px "Noto Sans KR Variable", sans-serif'
const score=n=>String(n).padStart(2,'0')
const controls=['라켓 맞춤','경기 안내','대전 선택','라켓 공방','환경 설정','일시 정지','경기 결과','손 위치 맞추기','JEPA 페인트 연습','첫발 비교','스윙 기억','경기 준비','코트와 타구감','저장 내역 완전 초기화']
export const screen=['fit','rules','lobby','gear','settings','pause','result','grab','anticipate','compare','profile','starter','court','wipe']
function text(g,str,x,y,px,color=white,align='left',title=false,max=950){
 g.textBaseline='middle';g.textAlign=align;g.fillStyle=color;g.font=type(px,title);g.fillText(str,x,y,max)
}
function rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
function arrow(g,x,y,dir,c){
 g.fillStyle=c;g.beginPath();g.moveTo(x+dir*10,y);g.lineTo(x-dir*8,y-14);g.lineTo(x-dir*8,y+14);g.fill()
}
export class Panels{
 constructor(scene,s,match,act){
  this.s=s;this.g=match;this.act=act;this.page='';this.hot=-1;this.buttons=[];this.loading=true
  this.tex=canvas(1000,800);this.el=this.tex.image;this.el.id='menu';this.el.hidden=true;document.body.append(this.el)
  this.panel=plane(scene,basic(0xffffff,{map:this.tex}),0,1.32,.45,1.24,.992)
  this.panel.visible=false
  this.scoreTex=canvas(640,288)
  this.board=plane(scene,basic(0xffffff,{map:this.scoreTex}),-1.46,1.52,-1.56,1.16,.522,0,.28)
  this.infoTex=canvas(896,158)
  this.info=plane(scene,basic(0xffffff,{map:this.infoTex,alphaTest:.28}),0,2.08,-1.74,2.06,.363)
  this.access=document.querySelector('#choices')
 }
 set(page){
  this.page=page;this.hot=-1
  this.el.hidden=!page||this.xr;this.panel.visible=!!page&&this.xr
  document.body.dataset.page=page
  this.buttons=[];this.draw()
 }
 hit(x,y){return this.buttons.findIndex(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)}
 hover(i){if(i!==this.hot){this.hot=i;this.draw(false);return i>=0}}
 click(i=this.hot){const b=this.buttons[i];if(!b)return;this.act('tick');b.cb();this.act('save');this.draw()}
 draw(semantic=true){
  const g=this.el.getContext('2d'),s=this.s,p=this.page,game=this.g
  if(semantic)this.access.replaceChildren()
  if(!p)return
  this.buttons=[]
  const label=(...a)=>text(g,...a)
  const button=(x,y,w,h,name,cb,main=false,dir=0,aria=name)=>{
   const i=this.buttons.length,hot=this.hot===i
   this.buttons.push({x,y,w,h,cb})
   if(semantic){
    const b=document.createElement('button');b.textContent=aria;b.onclick=()=>this.click(i);b.onfocus=()=>this.hover(i);this.access.append(b)
   }
   const color=main?ink:hot?yellow:white
   rect(g,x,y,w,h,hot?white:main?yellow:mid)
   if(hot)rect(g,x+5,y+5,w-10,h-10,main?yellow:blue)
   if(dir)arrow(g,x+w/2,y+h/2,dir,color)
   else label(name,x+w/2,y+h/2,main?38:29,color,'center',main,w-22)
  }
  const row=(y,title,value,change,x=46,w=908,h=68)=>{
   rect(g,x,y,w,h,'#102756')
   label(title,x+21,y+h/2,27,muted,'left',false,w*.37)
   button(x+w*.421,y,72,h,'',()=>change(-1),false,-1,title+' 감소')
   button(x+w-72,y,72,h,'',()=>change(1),false,1,title+' 증가')
   label(value,x+w*.71,y+h/2,29,white,'center',false,w*.57-158)
  }
  const cycle=(key,n,d)=>{s[key]=(s[key]+d+n)%n}
  const go=x=>()=>this.act(x)
  const back=()=>this.act('back')
  const primary=(name,cb)=>button(482,684,472,84,name,cb,true)
  const footer=(name='돌아가기',cb=back)=>button(46,684,412,84,name,cb)
  rect(g,0,0,1000,800,ink)
  rect(g,0,0,1000,110,blue)
  g.save();g.transform(1,0,-.35,1,0,0)
  for(let i=0;i<3;i++)rect(g,876+i*48,0,29,110,i===0?red:yellow)
  g.restore()
  label(controls[screen.indexOf(p)],46,59,56,white,'left',true)
  const venues=['노을빛 옥상','달빛 항구','설산의 아침']
  const rotateSheet=(side,d)=>{
   const a=s[side]
   s.kit=-1;a[0]=(a[0]+d+rubbers.length)%rubbers.length
   if(a[0]!==4&&a[1]<.5)a[1]=1.8
  }
  const venue=d=>{cycle('arena',venues.length,d);this.act('venue')}
  if(p==='starter'){
   for(const [i,name] of ['왼손','오른손'].entries()){
    const hand=i===0?-1:1
    button(46+i*464,132,444,74,name,()=>{if(s.hand!==hand){s.hand=hand;this.act('swap')}})
    if(s.hand===hand)rect(g,46+i*464,197,444,9,yellow)
   }
   row(228,'블레이드',blades[s.blade][0],d=>{cycle('blade',blades.length,d);s.kit=-1})
   for(const [i,k] of ['fh','bh'].entries()){
    const sheet=rubbers[s[k][0]]
    row(311+i*130,i?'백핸드 · 검정':'포핸드 · 빨강',sheet[0],d=>rotateSheet(k,d))
    label(sheet[4],65,407+i*130,26,mint,'left',false,860)
   }
   row(575,'경기장',venues[s.arena],venue)
   footer('코트와 타구감',go('court'))
   primary('라켓 맞추기  ▶',go('fit'))
  }else if(p==='court'){
   const size=measure(s)
   const adjust=(k,d,lo,hi)=>{s[k]=clamp(s[k]+d*5,lo,hi)}
   const setting=(i,name,val,fn)=>row(122+i*71,name,val,fn,46,908,62)
   setting(0,'경기장',venues[s.arena],venue)
   setting(1,'상판 가로·세로',s.tableSize+'%',d=>resizeSetting(s,'tableSize',d))
   setting(2,'탁구대 높이',s.tableHeight+' cm',d=>resizeSetting(s,'tableHeight',d))
   setting(3,'탁구대 끝까지',(42+s.offset)+' cm',d=>adjust('offset',d,-20,55))
   setting(4,'라켓 크기',s.batSize+'%',d=>resizeSetting(s,'batSize',d))
   setting(5,'러버 반발력',s.rebound+'%',d=>adjust('rebound',d,65,135))
   setting(6,'스윙 가속도',s.acceleration+'%',d=>adjust('acceleration',d,65,140))
   label('상판  '+(size.W*200).toFixed(1)+' × '+(size.L*200).toFixed(1)+' cm',48,644,26,mint)
   label(this.restartPoint?'크기·높이 변경 시 현재 점수에서 다시 서브해요.':this.xr?'상판을 넓혀도 높이와 끝선 거리는 유지돼요.':'라켓과 상판은 5%씩 조절해요.',943,644,23,muted,'right',false,547)
   footer('기본값',()=>Object.assign(s,defaults))
   primary('설정 적용',go('applyCourt'))
  }else if(p==='fit'){
   row(127,'라켓 쥐는 손',s.hand>0?'오른손':'왼손',()=>{s.hand*=-1;this.act('swap')})
   row(204,'그립',gripNames[s.grip],d=>{cycle('grip',4,d);this.act('resetGrip')})
   button(46,288,441,70,this.xr?'트리거로 손 맞추기':'기본 자세 확인',go('grab'))
   button(508,288,446,70,'보정값 초기화',go('resetGrip'))
   const step=this.fine?1:5
   for(let i=0;i<6;i++){
    const x=i<3?46:508,y=373+i%3*75
    row(y,(i<3?'위치 ':'각도 ')+'XYZ'[i%3],s.xyz[i]+(i<3?' mm':'°'),d=>{s.xyz[i]=clamp(s.xyz[i]+d*step,i<3?-350:-180,i<3?350:180)},x,446,64)
   }
   button(46,606,220,58,'조절 단위  '+step,()=>{this.fine=!this.fine})
   label(this.xr?'라켓을 내려다보며 위치와 각도를 맞추세요.':'VR에서는 실제 손으로 라켓을 맞출 수 있어요.',292,636,25,muted)
   footer('탁구대 정렬',go('center'))
   primary(this.first?'다음  ▶':'저장',this.first?go('anticipate'):back)
  }else if(p==='grab'){
   const lines=this.xr?['라켓을 원하는 자리에 놓으세요.','라켓 손의 트리거를 누르면 채가 고정돼요.','그대로 손을 옮겨 손잡이에 맞춘 뒤 놓으세요.']:['VR에서는 라켓 손의 트리거를 누른 채','손을 움직여 손잡이 위치를 맞춥니다.','평면 모드는 마우스나 터치로 라켓을 옮깁니다.']
   lines.forEach((v,i)=>label(v,52,194+i*83,38))
   label(this.held?'고정 중  ·  손을 맞추고 트리거를 놓으세요':this.notice||'위치와 회전이 함께 저장됩니다.',52,509,34,yellow)
   label('먼저 주변 공간과 손목 스트랩을 확인하세요.',52,603,27,muted)
   footer('다시 맞추기',go('resetGrip'));primary('확인',go('fit'))
  }else if(p==='anticipate'){
   const k=this.stage||0
   label('같은 서브에 상대의 첫발이 어떻게 달라질까요?',48,164,32,white)
   const rows=[
    ['그대로 밀기','라켓을 몸 앞에 두고 공을 가볍게 밀어요.'],
    ['스매시 페인트',this.xr?'어깨 쪽으로 채를 당긴 뒤 짧게 받아요.':'노란 선까지 들고, 공이 넘어오면 살짝 대요.'],
    ['코스 바꾸기',this.xr?'한쪽으로 준비하고 끝에만 손목을 돌려요.':'마지막에 마우스를 옆으로 움직여 공을 비껴 쳐요.']]
   rows.forEach(([name,how],i)=>{
    const y=249+i*90
    if(k===i)rect(g,45,y-39,909,78,mid)
    label('0'+(i+1)+'   '+name,59,y,31,k===i?yellow:muted)
    label(how,357,y,26,k===i?white:muted,'left',false,575)
   })
   label(this.xr?'두 번째 공은 상대의 역동작을 슬로 모션으로 다시 봅니다.':'마우스를 위로 올려 준비하고, 클릭 없이 내려서 짧게 받아요.',50,516,28,mint)
   button(46,561,444,78,'경기 안내',go('rules'))
   button(510,561,444,78,'한 세트 배우기',go('lesson'))
   footer('대전 선택으로',go('lobby'));primary('첫발 체험 시작',go('tryRead'))
  }else if(p==='compare'){
   const k=game.exercise.stage,h=game.exercise.hit
   const cm=x=>Math.round(Math.abs(x)*100)
   const delta=v=>(cm(v.x)?(v.x>0?'오른쪽 ':'왼쪽 ')+cm(v.x)+'cm':'좌우 유지')+'   ·   '+(cm(v.z)?(v.z>0?'전진 ':'후퇴 ')+cm(v.z)+'cm':'앞뒤 유지')
   const reversed=k===1&&fooled(h)
   const wrongSide=h?.ready&&Math.abs(h.landed)>.045&&Math.abs(h.x)>.03&&h.landed*h.x<0
   label(!h?'공을 놓쳤어요':!h.ready?'스윙을 충분히 읽지 못했어요':reversed?'첫발은 뒤로, 공은 짧게!':k===1&&!h.high?'조금 일찍 내렸어요':wrongSide?'반대쪽으로 첫발을 내디뎠어요!':k===1?'이번엔 속지 않았어요':'타격 직전의 움직임',48,177,44,yellow,'left',true,905)
   const rows=['그대로 밀기','스매시 페인트','코스 바꾸기']
   rows.forEach((name,i)=>{
    const v=this.samples[i],y=279+82*i
    label(name,49,y,32,i===k?yellow:muted)
    label(v?delta(v):'—',343,y,32,i===k?white:muted,'left',false,590)
   })
   label(h?.bounce!=null?'공은 '+(cm(h.landed)>0?(h.landed>0?'오른쪽 ':'왼쪽 ')+cm(h.landed)+'cm, ':'중앙, ')+'네트에서 '+cm(h.bounce)+'cm에 떨어졌어요.':h?'탁구대에 들어오지 않았어요.':'공을 한 번 튀긴 뒤 라켓을 대세요.',49,523,31,mint)
   const note=reversed?'최대 '+cm(h.lowZ)+'cm 후퇴   ·   타격 '+h.forwardMs+'ms 뒤 전진 시작':k===1?'공이 네트를 넘을 때까지 높이 들고, 라켓을 세워 살짝 대요.':'상대의 기본 위치를 기준으로 잰 이동 거리입니다.'
   label(note,49,601,27,reversed?yellow:muted,'left',false,902)
   footer('다시 해 보기',go('tryRead'));primary(k===2?'대전 선택으로':'다음 동작  ▶',go('nextRead'))
  }else if(p==='rules'){
   const list=[['리시브','내 코트에서 한 번 튄 공을 상대 쪽으로 쳐요.'],['서브','끝선 뒤에서 16cm 이상 토스하고 내려올 때 쳐요.'],['바운드','서브는 내 쪽 한 번, 상대 쪽 한 번. 네트에 닿고 성공하면 렛.'],['승리','두 점마다 서브를 바꿔요. 11점 선취, 10 대 10부터 두 점 차.']]
   list.forEach(([a,b],i)=>{label(a,49,174+i*85,34,yellow);label(b,233,174+i*85,29,white,'left',false,715)})
   label(this.xr?(s.serve?'빈손 트리거로 쥐고 위로 던지며 놓아요.':'트리거로 자동 서브  ·  B / Y 로 일시 정지'):'마우스나 터치로 공을 막고, 누르면 스윙해요.',50,545,34,mint)
   label(this.xr?'끝선 뒤에서 16cm 이상 토스 후 내려올 때 쳐요.':'클릭 또는 스페이스로 서브  ·  Esc로 일시 정지',50,614,25,muted,'left',false,466)
   button(550,581,404,78,'JEPA 첫발 체험',go('anticipate'))
   footer('대전 선택으로',go('lobby'));primary('한 세트 배우기',go('lesson'))
  }else if(p==='lobby'){
   for(let i=0;i<3;i++){
    const a=cast[i],x=46+i*308
    button(x,135,292,100,a.name,()=>{s.player=i;this.act('load')})
    if(s.player===i)rect(g,x,226,292,9,a.color)
   }
   const a=cast[s.player]
   label(this.error?'불러오기 실패  ·  선수를 다시 선택하세요':this.loading?'선수 입장 중…':a.style+'   /   '+a.note,49,281,32,a.color)
   row(332,'경기',modes[s.mode],d=>cycle('mode',3,d))
   row(415,'난이도',s.level?levels[s.level]:'맞춤 · '+(this.skill<.2?'입문':this.skill<.5?'동호인':this.skill<.8?'선수':'마스터'),d=>cycle('level',5,d))
   if(s.mode===2)row(497,'리시브 코스',['무작위','포핸드','백핸드','좌우 교대','몸쪽'][s.drill],d=>cycle('drill',5,d),46,908,62)
   else if(!s.level)label('점수 차와 랠리에 맞춰 상대의 속도와 코스가 달라져요.',49,526,26,mint)
   else label(['랠리와 표적으로 보너스 점수를 쌓아요. 11점 단식 승부!','표적 없는 11점 단식  ·  실전 설정은 보정 끄기 + 직접 서브','점수 제한 없이 리시브부터 계속 연습해요.'][s.mode],49,526,25,muted)
   for(const [i,n] of ['라켓 공방','라켓 맞춤','코트·타구감','환경 설정'].entries())button(46+i*230,576,218,72,n,go(['gear','fit','court','settings'][i]))
   footer('경기 안내',go('rules'));primary(this.loading?'입장 중…':'경기 시작',go('play'))
  }else if(p==='gear'){
   row(126,'전형별 조합',kits[s.kit]?.[0]||'직접 설정',d=>{
    s.kit=s.kit<0?(d<0?kits.length-1:0):(s.kit+d+kits.length)%kits.length
    const [,blade,fh,bh]=kits[s.kit]
    s.blade=blade;s.fh=[...fh];s.bh=[...bh]
   },46,908,60)
   row(196,'블레이드',blades[s.blade][0],d=>{cycle('blade',blades.length,d);s.kit=-1},46,908,60)
   const k=this.bh?'bh':'fh',r=s[k]
   button(46,272,444,65,'포핸드  ·  빨강',()=>this.bh=false)
   button(510,272,444,65,'백핸드  ·  검정',()=>this.bh=true)
   rect(g,this.bh?510:46,334,444,7,yellow)
   row(356,'러버',rubbers[r[0]][0],d=>rotateSheet(k,d))
   row(431,'스펀지 두께',r[1].toFixed(1)+' mm',d=>{s.kit=-1;r[1]=clamp(Math.round(r[1]*10+d)/10,r[0]===4?0:.5,2.3)})
   row(506,'경도',r[1]===0?'OX':r[2]+'°',d=>{s.kit=-1;r[2]=clamp(r[2]+d,30,55)})
   label(rubbers[r[0]][4],50,605,30,mint)
   label('반발, 마찰, 회전 전달량이 양면에 따로 적용됩니다.',50,649,24,muted)
   footer('표준 조합',go('resetGear'));primary('장착',back)
  }else if(p==='settings'){
   const setting=(i,title,value,fn)=>row(122+i*66,title,value,fn,46,908,58)
   setting(0,'리턴 보정',['끄기','약하게','강하게'][s.assist],d=>cycle('assist',3,d))
   setting(1,'서브',this.xr?['자동 타격','빈손 토스'][s.serve]:'클릭 · 자동 타격',d=>{if(this.xr)cycle('serve',2,d)})
   setting(2,'상대 목소리',s.volume+'%',d=>s.volume=clamp(s.volume+5*d,0,100))
   setting(3,'효과음',s.effects+'%',d=>s.effects=clamp(s.effects+d*5,0,100))
   setting(4,'라켓 진동',s.haptic+'%',d=>s.haptic=clamp(s.haptic+d*5,0,100))
   setting(5,'상대 도발',s.tease?'허용':'끄기',()=>s.tease=!s.tease)
   button(46,524,444,64,'코트와 타구감',go('court'))
   button(510,524,444,64,'맞춤 난이도 초기화',go('resetLevel'))
   button(46,599,444,64,'저장 내역 완전 초기화',go('wipe'))
   button(510,599,444,64,this.paused?'경기 종료 후 튜토리얼 다시 하기':'튜토리얼 다시 하기',go('replayTutorial'))
   button(46,684,284,84,'탁구대 정렬',go('center'))
   button(347,684,298,84,'스윙 기억'+(s.slot?'  P'+s.slot:''),go('profile'))
   button(662,684,292,84,'저장',back,true)
  }else if(p==='wipe'){
   label('이 브라우저의 게임 기록을 지울까요?',46,200,44,white)
   const lines=['양손 그립 보정과 라켓·코트 설정','최고 점수, 맞춤 난이도와 튜토리얼 진행','플레이어 1·2·3의 JEPA 스윙 기억']
   lines.forEach((v,i)=>{
    rect(g,50,292+i*79,12,12,yellow)
    label(v,88,298+i*79,34,white)
   })
   label(this.resetting?'기록을 지우고 있어요.':this.resetError||'삭제한 기록은 복구할 수 없어요.',48,584,32,yellow)
   if(!this.resetting){footer('취소',back);primary('모두 지우고 처음부터',go('confirmWipe'))}
  }else if(p==='profile'){
   const k=this.slot
   row(147,'기록할 곳',k?'플레이어 '+k:'이번 경기만',d=>{
    this.slot=(k+d+4)%4;this.act('inspectSlot')
   })
   label(k?'최근 타구를 다음 경기에도 기억합니다.':'경기가 끝나면 스윙 기억을 비웁니다.',50,295,37,white)
   label(k?'스윙의 특징과 공이 떨어진 위치를 이 브라우저에 저장합니다.':'한 경기 안에서는 반복하는 스윙을 익힙니다.',50,371,27,muted,'left',false,890)
   label(k?'기기를 함께 쓴다면 서로 다른 번호를 선택하세요.':'이전에 저장한 플레이어 기록은 그대로 남습니다.',50,426,27,muted)
   if(k){
    label(this.askErase?'플레이어 '+k+'의 스윙 기록을 지울까요?':this.slotText,50,511,31,mint)
    if(!this.xr)button(46,574,440,71,'기록 내보내기',go('exportSlot'))
    else label('내보내기는 평면 모드에서 가능해요.',47,609,24,muted,'left',false,434)
    button(508,574,446,71,this.askErase?'이 기록 지우기':'기록 삭제',go('eraseSlot'))
   }
   footer('돌아가기',back);primary(k?'플레이어 '+k+' 사용':'이번 경기만 사용',go('setSlot'))
  }else if(p==='pause'&&this.interrupted){
   label(game.score.join('   :   '),500,255,105,yellow,'center',true)
   label('VR에서 나와 경기를 멈췄어요.',500,410,38,white,'center')
   label(this.returnError||'같은 탭에서 VR로 돌아가면 이어서 할 수 있어요.',500,506,30,mint,'center')
   footer('경기 종료',go('endMatch'));primary('VR 메뉴로 복귀',go('resume'))
  }else if(p==='pause'){
   label(game.score.join('     :     '),500,220,97,yellow,'center',true)
   for(const [i,n] of ['라켓 맞춤','라켓 공방','환경 설정','탁구대 정렬'].entries())button(46+i%2*464,342+Math.floor(i/2)*103,444,86,n,go(['fit','gear','settings','center'][i]))
   if(this.bench)this.bench.forEach((line,i)=>label(line,500,576+i*43,25,muted,'center'))
   else label(this.xr?'왼쪽 메뉴  ·  Y / B 로 일시 정지와 재개':'마우스나 터치로 이동  ·  클릭으로 스윙',500,602,29,muted,'center')
   footer('대전 선택으로',go('lobby'));primary('계속하기',go('resume'))
  }else if(p==='result'){
   label(game.tutorial?'첫 세트 완료':game.score[0]>game.score[1]?'승리!':'패배',500,192,68,yellow,'center',true)
   label(game.score.join('   :   '),500,307,96,white,'center',true)
   const stats=[['최장 랠리',game.maxRally+'구'],['최고 구속',Math.round(game.maxSpeed*3.6)+' km/h'],['포핸드 / 백핸드',game.fore+' / '+game.back]]
   stats.forEach(([k,v],i)=>{label(k,190+i*310,430,28,muted,'center');label(v,190+i*310,496,44,white,'center')})
   label(game.arc?'표적 '+game.bulls+'회   ·   '+game.bonus+'점   /   최고 '+this.record+'점':game.tutorial?'보정과 서브 방식은 환경 설정에서 바꿀 수 있어요.':'다음 세트도 도전해 보세요.',500,594,31,mint,'center')
   footer('다시 도전',go(game.tutorial?'lesson':'play'));primary('대전 선택',go('lobby'))
  }
  this.tex.needsUpdate=true
 }
 hud(sub,bonus){
  const g=this.g,mode=this.page,playing=!mode
  this.info.visible=playing
  this.board.visible=playing
  if(!playing)return
  const l=g.lastHit,a=cast[this.s.player],scoreboard=[g.score[0],g.score[1],g.phase,g.rally,g.bonus,g.server,g.reason,bonus,a.name,g.tutorial].join('/')
  const status=sub||g.info||(g.arc&&g.combo>0?'CHAIN  × '+g.combo+'      '+g.bonus+' PTS':'')
  this.info.visible=!!status&&(this.xr||!g.exercise)
  if(this.lastStatus!==status){
   this.lastStatus=status
   const ctx=this.infoTex.image.getContext('2d')
   ctx.clearRect(0,0,896,158)
   ctx.save();ctx.translate(448,79);ctx.transform(1,0,-.22,1,0,0)
   rect(ctx,-422,-55,844,110,ink)
   for(const i of [-1,1]){
    rect(ctx,i*422-5,-55,10,110,sub?mint:yellow)
    rect(ctx,i*437-2,-55,4,110,white)
   }
   ctx.restore()
   text(ctx,sub?a.name+'   /   '+status:status,448,79,48,sub?mint:yellow,'center',false,782)
   this.infoTex.needsUpdate=true
  }
  if(g.exercise?.guided){
   const e=g.exercise,replay=g.phase==='review'
   const offset=Math.round(((replay?e.view:g).aiZ+styles[g.s.player].home+g.court.dz)*100)
   const cm=replay?offset:Math.round(e.height*100)
   const key='guide/'+cm+'/'+replay+'/'+e.lifted
   if(key===this.prev)return
   this.prev=key
   const c=this.scoreTex.image.getContext('2d')
   rect(c,0,0,640,288,ink);rect(c,0,0,640,65,blue)
   text(c,replay?a.name+'   /   기준 위치에서':'02   /   스매시 페인트',320,33,38,white,'center')
   const caption=replay?(cm===0?'제자리':(cm<0?'후퇴  ':'전진  ')+Math.abs(cm)+' cm'):'목표  '+cm+' cm'
   text(c,caption,320,152,80,replay?cm<0?yellow:mint:e.lifted?mint:yellow,'center',true,596)
   if(replay){
    const x=clamp(cm*9,-267,267)
    rect(c,48,235,544,8,mid);rect(c,320+Math.min(0,x),232,Math.abs(x),14,x<0?yellow:mint)
    rect(c,317,218,6,42,white)
   }else text(c,e.lifted?'준비 완료':'라켓 중심을 높이',320,237,38,muted,'center')
   this.scoreTex.needsUpdate=true
   return
  }
  if(scoreboard===this.prev)return
  this.prev=scoreboard
  const c=this.scoreTex.image.getContext('2d')
  rect(c,0,0,640,288,ink);rect(c,0,0,640,59,blue)
  text(c,g.practice?'현재 랠리':(g.server===0?'●  ':'')+'나',148,30,32,white,'center')
  text(c,g.practice?'최장 랠리':(g.server===1?'●  ':'')+a.name,492,30,32,white,'center')
  for(let i=0;i<2;i++)text(c,score(g.practice?(i?g.maxRally:g.rally):g.score[i]),148+i*344,140,127,i?a.color:yellow,'center',true)
  const msg=g.phase==='break'?((g.winner===null?'':g.winner===0?'득점  ·  ':'실점  ·  ')+g.reason):bonus||((l.spin||('랠리 '+g.rally))+'     '+Math.round((l.speed||0)*3.6)+' km/h    '+Math.round(l.rpm||0)+' rpm')
  text(c,msg,320,246,32,mint,'center',false,605)
  this.scoreTex.needsUpdate=true
 }
}
