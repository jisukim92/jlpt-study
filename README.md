# JLPT N3 1주 집중 학습 웹

설치·빌드 없이 `index.html`을 브라우저(Chrome/Edge 권장)로 열면 바로 실행됩니다. 학습 기록은 브라우저 localStorage에 저장됩니다.

## 구성
| 경로 | 내용 |
|---|---|
| `index.html` | 진입점 (해시 라우팅 SPA) |
| `css/style.css` | 스타일 (반응형) |
| `js/data/*.js` | 학습 데이터: 어휘·한자·문법·독해·청해·필수항목·7일 플랜 |
| `js/util.js` | 공통 유틸, 후리가나 렌더링, 한자 읽기 오답 생성, 일본어 TTS |
| `js/store.js` | 학습 기록·통계·오답노트(간격 반복)·플랜 진행 저장 |
| `js/gen.js` | 문제 유형 정의·문제 생성기·학습 프리셋·모의시험 구성 |
| `js/quiz.js` | 퀴즈 실행기(연습/시험 모드), 지문·청해 표시, 결과 분석 |
| `js/views.js`, `js/app.js` | 각 페이지 화면과 라우터 |

## 데이터 추가 방법
- 어휘: `js/data/vocab.js`의 `DATA.vocabRaw`에 `[단어, 읽기, 뜻, 품사, 레벨, 난이도, 예문, 해석, 표기오답(선택)]` 추가
- 문법: `js/data/grammar.js`의 `DATA.grammarRaw` (선택지는 **정답을 첫 번째**에 두면 실행 시 자동으로 섞임)
- 독해: `js/data/reading.js`의 `DATA.reading` — 후리가나는 `{漢字|かんじ}` 형식, `ev:[문단,문장]`은 근거 문장 위치
