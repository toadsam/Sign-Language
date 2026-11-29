# 수어링고 최종 발표 — 발표자가 넘기는 3D 발표 자료

AI융합캡스톤디자인 최종 발표(13분 = 시연 2분 + 나머지 11분, 발표자 1명)용. 평가표 순서(① 시스템 개요 · ② UML · ③ UI 설계 · ④ 테스트 · ⑤ 시연 · ⑥ 마무리)대로 간다.
처음에는 수어링고 마을 전체를 보여 주고, 이번 학기에 만들거나 바꾼 곳만 산호색으로 칠해 그쪽으로 확대하며 설명한다.
장면 설명은 [각본.md](각본.md), 대본은 [src/notes.js](src/notes.js).

엔진은 `../app-tour`(수어링고 한 바퀴)를 가져왔다. Three.js, 빌드 없음. `app-tour`는 건드리지 않았다.

## 처음 한 번 (발표할 컴퓨터에서)

```bash
cd frontendcodes && npm install && cd ..          # Three.js 와 글꼴을 여기서 가져온다
node docs/presentation/final-deck/tools/vendor.cjs # → vendor/ (Three.js, 고운바탕 · 고운돋움, 26MB)
```

화면에 필요한 데이터는 `share/real.json`(실제 AI 응답 = 모델 출력) 하나이고 저장소에 있다. AI Hub 파생물(`data/`)은 쓰지 않는다.
`vendor/` 가 있으면 **인터넷 없이** 열린다.

**웹에서 바로 보기**: https://toadsam.github.io/Sign-Language/ppt/ (발표자 창은 …/ppt/presenter.html). main 의 이 폴더가 바뀌면 GitHub Pages 배포가 `tools/build-web.cjs` 로 웹판을 만든다. 웹판은 글꼴 · Three.js 를 인터넷에서 받으므로, 발표장에서는 로컬판을 권한다.

## 실행

```bash
python docs/presentation/final-deck/tools/serve.py 8770
```

`http://127.0.0.1:8770/` 을 Chrome 으로 열고 `F` 로 전체 화면. 발표자 창은 `P`(또는 `presenter.html`) — 같은 브라우저에서 두 창이 함께 넘어간다.

| 키 | 동작 |
|---|---|
| → · Space · PageDown · Enter | 다음 박자 (움직이는 중이면 끝으로 건너뜀) |
| ← · PageUp | 이전 박자 |
| 0 ~ 9 · 위쪽 평가 항목 칩 | 장면 바로가기 |
| P | 발표자 창 (대본, 다음 박자, 13분 타이머, 장면별 시간) |
| N | 화면 아래에 대본 (발표자 창을 못 띄울 때) |
| F · H | 전체 화면 · 글자 숨기기 |
| G | 한눈에 보기 (장면 카드 10장, 눌러서 바로 가기) |
| L | 레이저 포인터 켜기 · 끄기 (마우스를 따라 물감 점, 누르면 물감이 번짐) |
| T | 13분 진행 띠 보이기 · 숨기기 |
| W · 주소 `?wait` | 대기 화면 (발표 전 띄워 둠, → 를 누르면 표지로) |
| R | 발표 시계를 0으로 (다음 → 부터 다시 셈) |

주소 `#장면.박자`(예: `#6.3`)로 바로 간다. 클리커(PageDown/PageUp)도 된다.

## 발표 중에 쓰는 것

- **진행 띠**: 위쪽의 얇은 노란 띠가 계획표(`notes.js` 의 장면별 시간)에서 지금 박자의 위치를 보여 준다. 동그라미는 실제로 흐른 시간(표지에서 첫 → 를 누를 때부터). 계획보다 20초 넘게 늦으면 빨강
- **레이저 포인터**: 마우스를 움직이면 물감 점이 따라오고 1.6초 가만히 있으면 사라진다. 누르면 그 자리에 물감이 번진다. 발표 중 실수로 카메라가 돌지 않게 마우스 드래그로 카메라 돌리기는 껐다
- **대기 화면**: 칠해진 마을 앞쪽을 카메라가 천천히 오가고 제목이 떠 있다. 발표자 창에는 「대기 화면」으로 보인다
- **미리 준비**: 불러올 때 모든 장면을 한 번씩 그려 둔다(약 1~2초). UML 판 · 마을 · 안내 친구는 한 번 만든 것을 다시 쓰므로 장면을 넘길 때 멈칫하지 않는다

## 폴더

```
index.html · presenter.html   발표 화면과 발표자 창
src/main.js                   박자 넘김, 붓질 전환, 발표자 창 연동(BroadcastChannel)
src/notes.js                  대본과 장면별 목표 시간
src/deck.js                   폰 · 친구 연기, 손그림 UML 판(Diagram), 마을, 폰 속 실제 AI 동작(realPhone)
src/scenes/s00 ~ s09          장면 하나에 파일 하나 · s10 대기 화면
thumbs/                       한눈에 보기의 박자 썸네일 (480×270)
src/util · stage · skeleton · fx · guide · kit · phone · typecase · data   app-tour 엔진
screens/                      실제 앱 화면 캡처 (app-tour 와 같음)
tools/serve.py                개발 서버 (캐시 끔)
tools/vendor.cjs              Three.js · 글꼴을 vendor/ 로
tools/build-real.cjs          실제 AI 응답 → share/real.json
tools/build-web.cjs           공개 웹판(/ppt) 만들기 — 배포 워크플로가 부른다
tools/shoot-deck.cjs          박자마다 화면을 찍어 확인 (화면 없는 Chrome)
```

UML 판(`Diagram`)은 항목마다 작은 그림을 한 번만 그려 판 위의 조각으로 세우고, 움직일 때는 조각의 투명도와 길이만 바꾼다.
처음에는 큰 캔버스를 매 프레임 다시 그렸는데 렉이 심해서 바꿨다(11/29).

## 폰 속 3D 친구 (실제 AI 응답)

통역 화면 액자 속 친구는 배포 서버의 실제 응답을 재생한다(장면 0 · 1 · 6 · 8). 다시 만들려면 VM 을 켠 뒤:

```bash
# 응답 저장 (예: Python urllib 로 POST /api/sign/generate {"text": "오늘 친구를 만나요"} → data/resp-today-friend.json)
node docs/presentation/final-deck/tools/build-real.cjs docs/presentation/final-deck/data/resp-today-friend.json   # → share/real.json
# 시연 장면(8)의 폰만 다른 문장을 쓴다: 「다음에 카페에서 만나요」 응답 → share/real-demo.json (없으면 real.json 을 쓴다)
node docs/presentation/final-deck/tools/build-real.cjs docs/presentation/final-deck/data/resp-next-cafe.json real-demo.json "설명"
```

11/28 응답은 끼워 넣기를 켠 서버에서 받아 「친구」가 저장된 대표 동작이다. 화면에도 그렇게 적혀 있다.

## 확인

```bash
node docs/presentation/final-deck/tools/shoot-deck.cjs all     # → tools/shots/d<장면>_<박자>.png
```

## 한눈에 보기 (G)

`G` 또는 위쪽 「▦ 한눈에」를 누르면 장면 카드 10장이 펼쳐진다. 큰 그림이나 박자 칸을 누르면 그 박자로 바로 간다(질문을 받을 때 해당 장면으로 돌아가기 좋다).
카드의 그림은 `thumbs/장면.박자.jpg` 이다. 장면을 고친 뒤에는 다시 찍는다:

```bash
node docs/presentation/final-deck/tools/shoot-deck.cjs all     # tools/shots/*.png
# 그다음 480×270 JPG 로 줄여 thumbs/ 에 (PIL: Image.resize((480,270)).save(quality=78))
```
