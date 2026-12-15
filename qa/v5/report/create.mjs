import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import {Workbook,SpreadsheetFile} from '@oai/artifact-tool'
const tmp='qa/v5/report/',out='outputs/jepa-20261215/'
const tables=JSON.parse(await fs.readFile(tmp+'tables.json','utf8'))
const wb=Workbook.create(),font='Helvetica Neue'
const pages=[['요약','JEPA Table Tennis의 스윙 예측과 기억 효과',[21,15,15,15,3,18,15,15,15,16],42],
 ['기억효과','이전 다섯 공을 본 뒤 여섯 번째 공의 착지 깊이 오차 (cm)',[23,11,12,12,13,14,14,12,15,15,12,15,15],23],
 ['브라우저','프로필 저장 전후 마스터 클로드의 반응',[12,17,10,13,13,11,14,14,14,14,13],47],
 ['리턴','난이도와 전형별 리턴 판정',[12,13,12,19,12,12,14,15,14,15,13],77],
 ['예측','임팩트 전에 예측한 타점과 바운드의 평균 절대오차',[12,15,19,13,14,14,14,14,18],45],
 ['오차차이','동일 타구에서 JEPA 결합 모델과 지도학습 모델의 오차 차이',[13,16,18,17,16,16],35],
 ['실험설계','입력과 측정 조건',[25,106],27],
 ['세방식','규칙과 지도학습, JEPA의 리턴과 연산 비용 비교',[18,14,16,14,17,15,14,15,18,15],56],
 ['습관전환','클로드가 바뀐 타구 습관을 다시 읽기까지 걸린 공 수',[13,18,16,12,11,10,10,13,13,13,13,13,13,16],28]]
const blue='#143860',pale='#DEEAF4',line='#A1BCD0',ink='#152636'
const cols='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const sheets=pages.map(([name,title,widths,n])=>{
 const sh=wb.worksheets.add(name),end=cols[widths.length]
 sh.showGridLines=false
 const rng=(a)=>sh.getRange(a)
 rng('A1:'+end+n).format.font={name:font,size:10,color:ink}
 rng('A1:'+end+n).format.verticalAlignment='center'
 rng('A1').format.columnWidth=2.83203125
 widths.forEach((x,i)=>rng(cols[i+1]+'2').format.columnWidth=x)
 rng('B2').values=[[title]]
 rng('B2:'+end+'2').format.font={name:font,size:14,bold:true,color:blue}
 rng('B2:'+end+'2').format.borders={bottom:{style:'thin',color:line}}
 rng('B2').format.rowHeight=23
 rng('B3').values=[[name]];rng('B3').format.font.color='#516B81'
 rng('B5:'+end+n).format.rowHeight=14
 if(n>=35)sh.freezePanes.freezeRows(5)
 return sh
})
const [main,memo,browser,returns,forecast,paired,notes,three,switches]=sheets
const put=(s,addr,x)=>s.getRange(addr).values=[[x]]
const fx=(s,addr,x)=>s.getRange(addr).formulas=[['='+x]]
const fmt=(s,range,key='0.00;[Red](0.00);0.00')=>s.getRange(range).setNumberFormat(key)
const cm='+0.00;-0.00;0.00'
function band(sh,range,title,primary=false){
 const dest=sh.getRange(range)
 const [a,b]=range.split(':')
 const first=a.slice(1)
 put(sh,'A'+first,'x');sh.getRange('A'+first).format.font.color='#C5CFD9'
 put(sh,a,title)
 dest.format.fill=primary?blue:pale
 dest.format.font={name:font,bold:true,color:primary?'#FFFFFF':ink,size:10}
 dest.format.borders={preset:'outside',style:'thin',color:primary?blue:'#C8DCE9'}
}
function header(sh,address,labels){
 const r=sh.getRange(address)
 r.values=[labels];r.format.fill='#F2F2F2';r.format.font.bold=true;r.format.horizontalAlignment='center'
}
function table(sh,name,row=5){
 const [h,...data]=tables[name],e=cols[h.length]
 header(sh,'B'+row+':'+e+row,h)
 sh.getRangeByIndexes(row,1,data.length,h.length).values=data
}
table(memo,'memory')
fmt(memo,'D6:N13','0.000;-0.000;0.000')
memo.getRange('B11:N11').format.borders={top:{style:'thin',color:line}}
band(memo,'B15:N15','오차가 작을수록 실제 바운드 위치에 가깝습니다.')
;[
 '모델 차이는 두 모델 모두 같은 기억 기능을 켰을 때 JEPA 결합 오차에서 지도학습 오차를 뺀 값입니다. 음수이면 JEPA 결합이 유리합니다.',
 '기억 차이는 JEPA 결합 모델에서 기억을 켠 오차와 끈 오차의 차이입니다. 두 구간은 타구 묶음별 차이의 근사 95% 신뢰구간입니다.',
 '위 다섯 조건은 서로 겹치지 않는 여섯 공씩 묶었습니다. 짧은 공은 네트에서 60cm 미만, 깊은 공은 100cm 초과입니다.',
 '아래 세 조건은 같은 600개 타구를 재사용했습니다. 준비할 때만 좌표를 흔들고 타격과 바운드를 고정해 5구 평균의 오차는 0입니다.',
 '5구 평균은 직전 다섯 바운드의 평균 깊이를 그대로 예측합니다. 지도와 JEPA의 기억은 스윙을 비교하고 비슷한 타구에 큰 가중치를 줍니다.',
 '기억을 켠 두 모델의 차이를 해석할 때는 구간에 0이 포함되는지 살펴보세요. 사람의 학습 효과와 경기 재미는 이 실험으로 판단할 수 없습니다.',
 '원자료는 data/sequences.csv와 data/variants.csv에 있습니다.'
].forEach((x,i)=>put(memo,'B'+(i+17),x))
table(browser,'browser');fmt(browser,'H6:H33',cm);fmt(browser,'I6:I33','0.0%');fmt(browser,'J6:K33','0.00')
browser.getRange('B20:L20').format.borders={top:{style:'thin',color:line}}
band(browser,'B35:L35','기억을 끈 대조군 (Node 시뮬레이션)')
table(browser,'fixed',37);fmt(browser,'D38:D47',cm);fmt(browser,'E38:E47','0.00')
put(browser,'G38','위의 두 실험과 같은 순서로 타구를 보냈습니다.')
put(browser,'G40','첫발은 사용자가 칠 때 기본 위치에서 이동한 거리입니다.')
put(browser,'G41','양수는 전진, 음수는 후퇴입니다.')
put(browser,'G43','기억 가중치는 타격 직전 마지막 유효 예측의 값입니다.')
put(browser,'G44','이미 내디딘 발은 가중치가 0이 되어도 바로 멈추지 않습니다.')
put(browser,'G46','원자료는 data/browser.csv와 data/fixed.csv에 있습니다.')
table(returns,'returns')
header(returns,'L5',['리턴율'])
for(let row=6;row<=77;row++){
 fx(returns,'L'+row,'IFERROR(G'+row+'/F'+row+',"n.a.")')
 if((row-6)%6===0)returns.getRange('B'+row+':L'+row).format.borders={top:{style:'thin',color:line}}
}
fmt(returns,'F6:K77','#,##0');fmt(returns,'L6:L77','0.00%');returns.getRange('L6:L77').format.horizontalAlignment='right'
table(forecast,'forecasts');fmt(forecast,'C6:C45','0.00');fmt(forecast,'F6:H45','0.00');fmt(forecast,'J6:J45','0.00');fmt(forecast,'E6:E45','#,##0');fmt(forecast,'I6:I45','#,##0')
table(paired,'paired');fmt(paired,'C6:C35','0.00');fmt(paired,'E6:G35','0.000;-0.000;0.000')
for(let i=0;i<10;i++)for(const [s,c,r] of [[paired,'G',6+3*i],[forecast,'J',6+4*i]])s.getRange('B'+r+':'+c+r).format.borders={top:{style:'thin',color:line}}
band(main,'B5:K5','같은 준비 동작에서 드롭을 반복한 뒤 강타로 바꾸면 첫발이 어떻게 달라질까?',true)
main.getRange('B6').format.rowHeight=6
header(main,'B7:E7',['순서','기억 사용','기억 끔','타구'])
for(let j=0;j<10;j++){
 put(main,'B'+(j+8),String(j+1)+'구')
 fx(main,'C'+(j+8),"'브라우저'!H"+(j+6))
 fx(main,'D'+(j+8),"'브라우저'!D"+(j+38))
 fx(main,'E'+(j+8),"'브라우저'!G"+(j+6))
}
fmt(main,'C8:D17',cm)
put(main,'B19','첫발 이동 거리 (cm). 양수는 전진, 음수는 후퇴입니다.')
put(main,'B20','6구 전과 7구 전에 각각 브라우저를 새로고침했습니다.')
put(main,'B21','PC 크롬, 72Hz 합성 입력, 클로드 마스터, 리턴 보정 끔.')
band(main,'B23:K23','기억을 지운 뒤의 첫발과 예측 모델별 성능',true)
main.getRange('B24').format.rowHeight=6
header(main,'B25:E25',['저장 상태','JS (cm)','ONNX (cm)','이전 기록 수'])
for(const [idx,name,row] of [[0,'첫 접속',6],[1,'다섯 공 저장 후',11],[2,'다른 프로필',17],[3,'삭제 직후',18]]){
 put(main,'B'+(26+idx),name)
 fx(main,'C'+(26+idx),"'브라우저'!H"+row)
 fx(main,'D'+(26+idx),"'브라우저'!H"+(row+14))
 fx(main,'E'+(26+idx),"'브라우저'!E"+row)
}
fmt(main,'C26:D29',cm)
header(main,'G25:K25',['모델','좌우 cm','깊이 cm','시간 ms','리턴 수'])
for(const [i,e,t] of [[0,10,9],[1,11,7],[2,12,8],[3,13,10]]){
 const r=i+26
 for(const [dest,src] of [['G','D'],['H','F'],['I','G'],['J','H']])fx(main,dest+r,"'예측'!"+src+e)
 fx(main,'K'+r,"'리턴'!G"+t)
}
fmt(main,'H26:J29','0.00');fmt(main,'K26:K29','#,##0')
put(main,'B31','기본 합성 타구 6,000개로 타격 27.78ms 전 평균 절대오차를 계산했습니다. 리턴 수는 각 타구를 독립적으로 재생한 결과입니다.')
put(main,'B32','저장된 이력은 반복 페인트에 대한 첫발을 바꿨습니다. 이 표본에서는 JEPA 결합 모델의 리턴 수가 지도학습 모델과 같았습니다.')
band(main,'B34:K34','마스터 클로드의 첫발과 습관 전환',true)
header(main,'B35:K35',['방식','리턴 수','역방향 수','이동 수','','기억 사용 μs','드롭 → 강타','강타 → 드롭','응수 km/h','전환 리턴'])
for(const [i,row] of [12,13,14].entries()){
 const r=i+36
 for(const [dest,src] of [['B','B'],['C','C'],['D','D'],['E','E'],['G','J'],['J','G'],['K','F']])fx(main,dest+r,"'세방식'!"+src+(i+6))
 fx(main,'H'+r,"'습관전환'!F"+row)
 fx(main,'I'+r,"'습관전환'!F"+(row+3))
}
fmt(main,'C36:E38','#,##0');fmt(main,'G36:G38','0.00');fmt(main,'J36:J38','0.00');fmt(main,'K36:K38','#,##0')
put(main,'B40','화살표 열은 습관을 바꾼 뒤 첫 3연속 정답을 내기 전에 더 본 공 수의 중앙값입니다. 전환 리턴은 라켓 면을 돌린 1,062구 중 성공한 수입니다.')
put(main,'B41','수동 규칙의 계산량이 가장 작습니다. PC 크롬에서 기록 16개와 대조한 워커 연산의 중앙값이며, 게임 전체의 지연 시간은 아닙니다.')
put(main,'B42','JEPA는 타격 전 예측에 쓰입니다. 재학습 없이 습관을 반영하는 기억 기능은 세 방식에 공통입니다. 퀘스트 2 실기와 사람의 체감은 미측정입니다.')
table(three,'compare')
fmt(three,'C6:F8','#,##0');fmt(three,'G6:K8','0.00')
band(three,'B10:K10','기본 합성 타구 6,000개를 클로드와 두 공격형 선수에게 각각 재생한 결과')
table(three,'difficulty',11);fmt(three,'E12:I29','#,##0');fmt(three,'J12:J29','0.00');fmt(three,'K12:K29','0.00%')
for(let i=15;i<=27;i+=3)three.getRange('B'+i+':K'+i).format.borders={top:{style:'thin',color:line}}
band(three,'B31:K31','시간과 난이도를 해석하는 기준')
;[
 '위 표는 마스터 클로드의 결과입니다. 면 전환 리턴은 마지막 순간에 라켓 면을 돌린 1,062구 중 응수한 수입니다.',
 '동작 규칙은 최근 56ms 동안의 속도와 라켓 면을 사용합니다. 지도학습과 JEPA 결합은 같은 크기의 신경망을 사용합니다.',
 '표의 시간은 PC 크롬 전용 워커에서 1,024건을 처리한 시간의 건당 평균입니다. 6회 예열 후 30회 측정한 중앙값과 95백분위수입니다.',
 '기본은 단독 예측, 기억은 16개 타구 대조를 포함합니다. 단위는 μs입니다. 통신과 화면 렌더링, 데이터베이스 저장 시간은 제외했습니다.',
 '기본 타구를 재생할 때는 사용자 기억을 껐습니다. 좌우 이동은 2.5cm를 넘은 경우이며, 그중 반대로 내디딘 횟수가 역방향 수입니다.',
 '마스터 클로드에서 지도학습과 JEPA의 리턴 판정은 6,000구 모두 일치합니다. 좌우 예측 오차와 첫발 방향에는 차이가 있습니다.',
 '리턴 수는 상대의 타구 접촉 판정으로 집계했습니다. 랠리 승패와 실제 이용자가 느끼는 난이도는 후속 대전에서 따로 확인해야 합니다.',
 '원자료는 data/timing.csv와 data/test-returns.csv, data/conditions.json에 있습니다.'
].forEach((x,i)=>put(three,'B'+(33+i),x))
band(three,'B42:K42','양안 렌더링을 켠 PC 크롬에서 측정한 95백분위 시간 (ms)')
table(three,'render-cost',43);fmt(three,'E44:G52','0.0')
for(const r of [47,50])three.getRange('B'+r+':K'+r).format.borders={top:{style:'thin',color:line}}
put(three,'B54','IWER로 퀘스트 2 입력과 양안을 모사했습니다. 매 조합은 5.6초씩 한 번 실행했습니다. 시간 열은 95백분위입니다.')
put(three,'B55','응답 수는 워커 처리 완료 건수입니다. 구간 프레임은 측정한 경기 프레임 수입니다. 왕복은 요청부터 응답을 받기까지의 시간입니다.')
put(three,'B56','기기와 부하에 따라 달라지는 짧은 시험입니다. 이 표본으로 체감 순위나 퀘스트 2의 72Hz 유지 여부를 확정할 수 없습니다.')
table(switches,'switch')
fmt(switches,'I6:K17','0.00');fmt(switches,'L6:N17',cm);fmt(switches,'O6:O17','#,##0')
for(const r of [9,12,15])switches.getRange('B'+r+':O'+r).format.borders={top:{style:'thin',color:line}}
band(switches,'B19:O19','평소 32구를 반복하고 같은 준비 동작에서 반대 코스로 32구를 쳤을 때')
;[
 '각 행은 16개 시나리오입니다. 동일한 서브에서 준비 위치를 조금씩 바꾼 64구를 보냈습니다. 매 16구마다 IndexedDB에 저장하고 메모리를 비운 뒤 복원했습니다.',
 '전환 후 1구는 전체 33구째입니다. 타격 약 111ms 전까지의 유효 예측을 사용해 네트에서 68.5cm 미만이면 드롭, 그 이상이면 강타로 분류합니다.',
 '도달 수는 처음으로 3구 연속 맞힌 시나리오 수입니다. 중앙값과 범위는 첫 3연속 정답이 시작하기 전에 이미 본 전환 후 타구 수입니다. 작을수록 빠릅니다.',
 '오차는 전환 후 해당 순서에서 실제 착지와 예측 깊이의 평균 절대 차이입니다. 이동은 사용자 타격 때 기본 위치에서 전후로 움직인 평균입니다. 단위는 모두 cm입니다.',
 '세 방식 모두 처음 32구와 전환 32구를 전부 받아냈습니다. 차이는 예측 깊이와 움직임에서 나타납니다. 이 훈련의 점수로 난이도를 구분할 수 없습니다.',
 '실제 장기간 경과를 기다린 실험이 아닙니다. 고정 서브, 비슷한 준비 동작 두 가지와 클로드의 두 난이도에 한정한 모의 반복 시험입니다.',
 '모델의 가중치는 고정되어 있습니다. 모든 방식에 최근 16구와 누적 편향을 주었습니다. 저장한 동작 특징은 규칙의 수동 특징과 각 신경망의 출력으로 다릅니다.',
 '원자료는 data/persistence.csv와 data/switch-trials.csv에 있습니다.'
].forEach((x,i)=>put(switches,'B'+(21+i),x))
const description=[
 ['실험 범위','2026년 12월 15일 게임 물리로 만든 입력을 사용했습니다. 실제 사람의 스윙과 퀘스트 실기 측정값은 없습니다.'],
 ['예측 입력','라켓 중심과 면의 법선, 공의 위치를 36Hz로 6번 관찰합니다. 타격 프레임과 이후 데이터는 예측에 쓰지 않습니다.'],
 ['예측 대상','좌우는 상대 예상 타점, 깊이는 네트와 첫 바운드 사이의 거리, 시간은 상대 타점까지 걸리는 시간입니다.'],
 ['모델 구분','선형 회귀, 지도학습, 지도학습에 분산 규제를 추가한 모델, 미래 표현 예측까지 추가한 JEPA 결합 모델을 비교합니다.'],
 ['공통 조건','세 신경망은 구조, 학습 자료, 난수 초기값과 학습 횟수가 같습니다. 선형 회귀에는 같은 입력을 사용했습니다.'],
 ['학습 자료','합성 타구 25,500개로 학습하고 4,500개로 확인했습니다. 별도 난수로 생성한 6,000개가 기본 평가 자료입니다.'],
 ['보정 표본','리턴 보정을 적용한 별도 합성 타구 1,200개입니다. 기본 표본과 합산하지 않았습니다.'],
 ['예측과 리턴','오차는 정해진 시각의 예측값으로 계산합니다. 리턴 시험은 난이도에 맞춰 초당 15~36회 예측한 첫발을 반영합니다.'],
 ['리턴 판정','게임 안에서 상대가 다시 칠 수 있었는지 셉니다. 타격 후 득점과 실제 랠리 승률은 측정하지 않았습니다.'],
 ['이동 판정','좌우로 2.5cm 넘게 움직이면 이동으로 셉니다. 역방향 수는 그중 실제 타점 반대 방향으로 움직인 횟수입니다.'],
 ['빠른 공과 면 전환','빠른 공은 초속 9m 이상입니다. 면 전환은 합성 궤적에서 마지막 순간 라켓 면을 돌린 타구입니다.'],
 ['오차 비교','오차차이의 값은 JEPA 결합 오차에서 지도학습 오차를 뺀 값입니다. 음수이면 JEPA의 오차가 작습니다.'],
 ['신뢰구간','같은 타구에서 계산한 오차 차이의 평균에 표준오차의 1.96배를 더하고 뺐습니다. 다중 비교는 보정하지 않았습니다.'],
 ['적응 시험','기억효과는 타격 전 111.11ms 시점에 깊이를 예측합니다. 다섯 기록의 특징과 결과를 여섯 번째 스윙에 적용합니다.'],
 ['브라우저 저장','실제 IndexedDB에 프로필별로 최근 16개 타구의 동작 요약과 결과 및 누적 오차 통계를 저장합니다.'],
 ['브라우저 비교','새 브라우저 두 개에서 JS와 ONNX를 각각 실행했습니다. 같은 실험의 재현이며 독립된 사용자 수로 세지 않습니다.'],
 ['시간 통제','워커 응답을 기다려 시뮬레이션을 한 단계씩 진행했습니다. 실시간 프레임 유지나 추론 지연을 측정하는 시험과 다릅니다.'],
 ['판단의 한계','기억을 쓰는 효과와 JEPA 학습의 기여는 따로 해석해야 합니다. 비슷한 입력의 반복만으로 실제 경기의 재미를 입증할 수 없습니다.'],
 ['원자료','data 폴더에 관측치와 타구별 예측값을 담았습니다. 재현 순서와 계산식은 함께 제공한 README.md에서 확인할 수 있습니다.']]
header(notes,'B5:C5',['항목','조건 및 해석'])
notes.getRange('B6:C24').values=description
notes.getRange('B6:B24').format.font.bold=true
notes.getRange('B6:B24').format.fill=pale
notes.getRange('C6:C24').format.columnWidth=127
wb.recalculate()
assert.equal(main.getRange('K29').values[0][0],5911)
assert.ok(main.getRange('C27').values[0][0]>22)
const chart=main.charts.add('line',main.getRange('B7:D17'))
chart.title='마스터 클로드의 전후 이동 (cm)'
chart.setPosition('G7','K21')
chart.legend={position:'top',textStyle:{typeface:font,fontSize:10}}
chart.apply({titleTextStyle:{fontSize:12,typeface:font},xAxis:{axisType:'textAxis',majorGridlines:null,textStyle:{typeface:font,fontSize:10}},yAxis:{numberFormatCode:'0',numberFormatSourceLinked:false,textStyle:{typeface:font,fontSize:10},majorGridlines:{fill:'#F2F2F2',width:1}}})
chart.series.items.forEach((s,i)=>{s.line={fill:i?'#B34721':'#124495',style:i?'dashed':'solid',width:2};console.log(s.formula)})
wb.recalculate()
const check=await wb.inspect({kind:'table',range:'요약!B25:K29',include:'values,formulas',tableMaxRows:6,tableMaxCols:10})
console.log(check.ndjson)
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:12}})
console.log(errors.ndjson)
for(const [i,[name,_,widths,n]] of pages.entries()){
 const shot=await wb.render({sheetName:name,range:'A1:'+cols[widths.length]+n,scale:1,format:'png'})
 await fs.writeFile(tmp+'p'+i+'.png',new Uint8Array(await shot.arrayBuffer()))
}
await (await SpreadsheetFile.exportXlsx(wb)).save(out+'JEPA-Table-Tennis.xlsx')
