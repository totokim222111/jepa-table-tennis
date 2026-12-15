# 스핀 시프트 동작과 얼굴 검증

[게임](https://spin-shift-vr.pages.dev/) · [검증한 빌드](https://07c6c3be.spin-shift-vr.pages.dev/) · [수정 전후 영상](side-by-side.mp4) · [세 각도 영상](footwork.mp4) · [표정 비교](comparison.png) · [자세 비교](actions.png)

## 동작 자료와 적용 범위

[HOPE의 원본 안내](https://github.com/hitchopen/HOPE/tree/main/hope_training/motions)에 따르면 포핸드와 백핸드는 촬영 후 Agibot A3 관절에 맞춰 변환한 동작이다. 프로젝트가 공개한 두 NPZ와 YAML은 Apache 2.0으로 제공된다. 게임에는 [변경 및 저작권 표시와 라이선스 전문](../../public/LICENSES.txt)을 포함했다. 원본 영상이나 인체 모델은 포함하지 않았다.

[변환 도구](../../tools/strokes.py)는 50Hz의 전신 좌표 중 포핸드 41번과 백핸드 48번 프레임을 기준으로 앞 20프레임과 뒤 30프레임을 사용한다. 손목 좌표계와 라켓 장착 위치에서 블레이드 중심과 면 방향을 복원한다. 여기에 골반 회전, 흉곽의 상대 회전과 기울기, 팔꿈치가 굽는 방향과 빈손 위치를 합쳐 14개 값을 저장한다. 높이와 거리는 mm, 각도는 mrad, 팔꿈치 방향은 단위벡터의 1,000배로 양자화했다.

[런타임](../../src/strokes.js)은 각 선수의 준비와 회수 시간에 맞춰 구간을 보간한다. 포핸드·백핸드 궤적과 몸통 회전은 캐릭터의 신체 비율에 맞춰 가중치를 적용한다. 마지막 접촉 위치는 예상한 공 위치로 보정한다. 게임 안에서 하체와 양팔은 관절 길이를 유지한 역기구학으로 움직인다. 커트와 스매시에 쓰는 들어 올림과 내리누름은 이 두 동작에서 변형했다. 서브와 스텝은 자체 계산한다. 따라서 모든 기술이 사람의 원본 모션 캡처로 구성된 것은 아니다.

비교한 [Unitree](https://huggingface.co/datasets/unitreerobotics/unitree_pingpong_datasets)는 영상으로 재구성한 비상업 연구용 전신 자료다. [TTSwing](https://zenodo.org/records/14818398)은 라켓 센서 특징을 제공한다. 두 자료 모두 배포 파일에 넣지 않았다.

## 동일한 공과 카메라에서의 비교

[영상](side-by-side.mp4)은 같은 순서로 지피, 젬, 클로드의 포핸드, 백핸드, 서브를 재생한다. 각 72Hz 시뮬레이션을 36fps로 저장해 0.5배속이다. [정면과 측면, 발밑을 함께 보는 영상](footwork.mp4)도 같은 시점이다. 무음이며 자막의 0ms는 계획한 타점 기준이다. 측면과 발밑은 가림을 줄이기 위해 근거리 테이블을 잘라낸 검사용 카메라다.

| 72Hz에서 연속 두 프레임 사이 최대 변화 | 수정 전 | 수정 후 |
|---|---:|---:|
| 빈손 회전 | 175.13° | 10.84° |
| 라켓 든 팔의 팔꿈치 이동 | 102.78 mm | 58.71 mm |
| 양쪽 중 큰 무릎 이동 | 163.24 mm | 85.52 mm |
| 골반 이동 | 56.56 mm | 46.52 mm |
| 라켓 이동 | 95.57 mm | 79.11 mm |
| 라켓 회전 | 11.28° | 11.83° |

수치는 [수정 전](old-motion.json)과 [수정 후](continuity.json)의 동일한 15개 시퀀스에서 구했다. 위치 변화는 정상 이동과 튐을 모두 포함한다. 실제 사람의 관절 가동 범위를 인증하는 지표로 쓰지 않는다. [진행 중 타점 검사](drills.json)는 총 4,310프레임 동안 서브 3개와 리턴 45개를 확인했다. 고정 자세 [30개](pose.json)와 진행 중 [48개](drills.json) 모두 타점 오차는 1mm 미만이었다. 이 값은 AI가 정한 공 위치와 렌더링된 라켓 접촉면의 정렬 오차다. 자세를 정하는 데 이미 공의 위치를 쓰므로 독립적인 물리 정확도 검증으로 해석할 수 없다. 손목 각도는 팔꿈치에서 손목으로 향하는 선과 손목에서 중지 첫 관절로 향하는 선 사이로 측정했고 최대 56.33° 미만이었다.

[의상 검사](stress.json)는 젬과 클로드 각각 1,373프레임에서 치마와 다리 삼각형 간 교차를 검사했다. 검출된 교차는 0쌍이다. 검사하지 않은 경기의 모든 자세에 대한 보장은 없다.

## 얼굴

얼굴의 정점과 모프를 보존하고 눈, 피부, 입 안의 조명을 분리했다. 젬의 원본 머리카락에 붙어 있던 입술·목의 잔여 삼각형 81개를 제거했다. 공을 먼저 보는 눈과 따라가는 목의 반응 속도가 다르다. [입 모양 처리](../../src/speech.js)는 대사에서 읽은 한글 중성과 녹음 강도로 다섯 모음을 섞는다. 녹음 속 음소마다 시작 시각을 수동으로 지정한 방식보다 부정확할 수 있다.

[블라인드 평가](score.json)는 두 평가자에게 정지 비교 시트를 제공해 진행했다. 항목별 최솟값 합계가 6점에서 8점으로 바뀌었다. 평가 뒤에 대기와 득점의 차이를 늘리고, 실점 시 입꼬리를 내리고, 빈손 엄지의 구부러지는 방향을 수정했다. 최종본은 별도의 점수를 매기지 않았다. 정지 평가로 프레임 사이의 움직임, 발화 타이밍과 헤드셋 체감은 판단할 수 없다.

## 재현

저장된 동작 파일을 다시 구울 때만 NumPy와 SciPy가 필요하다. HOPE 저장소의 hope_training/motions/preprocessed 폴더를 경로로 넘기면 된다. 현재 사용한 원본 NPZ의 SHA-256은 다음과 같다.

- forehand `a6c68513720b12b168379cd6fa13f8b77607b4fa0bf7e828c4e1d81eda6f2094`
- backhand `67d04e13deeed068bdb003e379e18330dcd29210d280188fab7af26c0764eaac`

5237 포트의 Vite와 Windows BrowserStation 프리로드를 사용한다. probe는 기존 qa/v2의 작업 파일에 쓴다. 여기에 연결한 결과는 qa/v3에 복사해 두었다.

```powershell
python tools/strokes.py qa/v3/data
npm test
node tools/poseqa.mjs
node tools/probe.mjs drills
node tools/check-motion.mjs
node tools/probe.mjs continuity
node tools/check-animation.mjs
node tools/probe.mjs stress
node tools/count.mjs stress
node tools/record.mjs
npm run build
node tools/browser.mjs https://spin-shift-vr.pages.dev/
python tools/verify.py
```


## 배포 및 WebXR 검사

Wrangler로 07c6c3be를 배포하고 [172개 파일](published.json)을 바이트 단위로 대조했다. 모두 같았다. [12개 자동 검사](tests.txt)가 통과했다. Windows 격리 Chromium에서 IWER의 Quest 2 양안 모드와 일반 브라우저를 확인했다. VR 첫 실행에서 트리거로 위치 조정, 튜토리얼 진입과 일시정지, 세 상대와 각각 공을 주고받는 과정을 검사했다. 배포판에서 양안 합계 최대 88드로우콜과 201,032개 삼각형을 기록했다. 양안 합계를 2로 나누면 한쪽 눈에 평균 100,516개다.

| 같은 배포판의 테스트 | 세 경기 중 가장 긴 랠리 프레임 간격 | 메뉴와 전환까지 포함한 최대 간격 |
|---|---:|---:|
| [최초](live-first.json) | 108.1ms | 108.1ms |
| [긴 프레임 기록](diagnostics.json) | 125.1ms | 125.1ms |
| [WebGL 호출 기록](diag2.json) | 20.2ms | 35.8ms |
| [일반 재검사 1](repeat-1.json) | 22.7ms | 37.6ms |
| [일반 재검사 2](repeat-2.json) | 20.8ms | 68.9ms |

표의 시간은 0.1ms 자리까지 표시했다. 최초 두 실행의 긴 프레임은 첫 상대 지피의 서브 직후 관측됐다. 함수별 측정에서 같은 길이의 단일 애니메이션 처리나 그리기 호출은 확인되지 않았고 원인은 특정하지 못했다. [CPU 프로파일링 실행](profiled.json)은 경기 직전 프로파일링을 시작하는 부하가 포함돼 표와 분리했다. 50ms 이하 목표를 지속적으로 충족했다고 판단할 수 없다. 이 측정은 약 60Hz의 데스크톱 에뮬레이터 결과다. Quest 2 실기의 72Hz, 손의 체감 위치와 진동, 발열은 확인하지 못했다.
