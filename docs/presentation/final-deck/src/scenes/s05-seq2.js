import { span, backOut } from '../util.js';
import { Diagram } from '../deck.js';

/**
 * 장면 5 · 시퀀스 ② 웹캠 수어 피드백 + 배포 다이어그램 (평가 ②).
 *  b0 브라우저 안에서 끝나는 채점  b1 설계서와 달라진 점  b2 카메라가 옆 판(배포 다이어그램)으로
 */
export function seq2Scene(ctx) {
  const { stage } = ctx;
  let A, Bd;
  const B = [5.2, 8.2, 12.6];
  const X = { me: 170, cam: 500, app: 860, mp: 1240, sc: 1620 };
  const MSG = [
    ['me', 'app', '따라 하기 누름', 0], ['app', 'cam', '웹캠 켜기', 0], ['cam', 'app', '영상 프레임 (저장 · 전송 안 함)', 1],
    ['app', 'mp', 'detect(frame)', 0], ['mp', 'app', '손 21점 × 2 · 상체', 1], ['app', 'app', '55점 좌표로: 목 원점 · 어깨너비 1', 0, 1],
    ['app', 'sc', 'DTW(친구 동작, 내 동작)', 0], ['sc', 'app', '0 ~ 100점 (손 자리 9 : 손 모양 1)', 1], ['app', 'me', '점수 카드 · 65점 이상 「거의 맞아요」', 0],
  ];
  function seqItems() {
    const L = [];
    [['me', '학습자', ''], ['cam', '웹캠', ''], ['app', 'FollowAlong', '앱 · 브라우저'], ['mp', 'MediaPipe', '손 · 상체 인식'], ['sc', 'body-score.ts', '채점']].forEach(([k, n, sub], i) =>
      L.push({ k: 'life', at: .3 + i * .15, x: X[k], y: 40, y1: 1060, w: k === 'me' || k === 'cam' ? 220 : 290, name: n, sub, tone: i >= 2 ? 'new' : 'plain', noTape: true, dur: .8 }));
    MSG.forEach(([f, to, text, reply, self], i) => {
      const y = 200 + i * 92 + (i > 5 ? 40 : 0);
      L.push({ k: 'msg', at: 1.1 + i * .42, dur: .5, x0: X[f], x1: X[to] + (X[to] > X[f] ? -6 : 6), y, text, reply: !!reply, self: !!self, n: i + 1, tone: reply ? 'plain' : 'new', size: 23 });
    });
    L.push({ k: 'text', at: 5, x: 900, y: 1170, text: '서버로 보내지 않고 브라우저 안에서 끝난다 · 기록 20개, 65점 기준 오판 0건', size: 28, color: '#C9573A' });
    L.push({ k: 'note', at: B[0] + .4, x: 1780, y: 130, w: 580, h: 560, title: '설계서와 달라진 점', lines: ['설계서 (11/3)', '서버의 2D 카메라 모델', '+ 파이썬 DTW, 20단어', '통과 · 다시 · 측정 불가', '!실제', '브라우저 MediaPipe + DTW', 'AI가 만든 모든 동작과 비교', '0 ~ 100점'], lh: 50 });
    L.push({ k: 'note', at: B[0] + 1.2, x: 1780, y: 760, w: 580, h: 260, title: '왜 바꿨나', lines: ['서버 왕복 없이 바로 채점', '20단어 제한 없이 3,140 낱말 전부'], fill: '#E6F5EC', lh: 46 });
    return L;
  }
  function depItems() {
    const L = [], a = B[1] + 1;
    const N = (at, x, y, w, h, stereo, title, lines, tone, o = {}) => L.push({ k: 'box', at, x, y, w, h, stereo, title, lines, tone, size: 30, lsize: 25, lh: 38, ...o });
    L.push({ k: 'text', at: a - .2, x: 1200, y: 60, text: '배포 다이어그램', size: 46 });
    N(a, 80, 560, 460, 280, 'device', '브라우저 · 폰', ['Expo 웹 앱', 'Three.js · MediaPipe'], 'plain');
    N(a + .2, 80, 170, 460, 230, 'GitHub Pages', '정적 웹', ['main 이 바뀌면 자동 배포'], 'old');
    N(a + .4, 820, 520, 560, 330, 'Google Cloud Run', 'Spring Boot', ['Java 17', '/api/sign/generate · /recognize', '번역 · 사전 · 퀴즈 (1학기)'], 'new', { tape: '더함' });
    N(a + .6, 820, 1000, 560, 240, 'Firebase', '1학기부터', ['Auth · Firestore · Storage(영상)'], 'old');
    N(a + .7, 820, 170, 560, 220, '외부', 'OpenAI API', ['대체어 찾기 (뜻이 같은 낱말)'], 'old');
    N(a + .9, 1620, 300, 720, 720, 'GCP VM · T4 GPU', 'sign-ml', ['uvicorn ml.serve (FastAPI)', '번역기 v5n (F1 0.793)', '문장 GPT + 자모표 E5', '읽는 모델 3,000단어', '', '쓸 때만 켠다 (시간당 약 400원)', '꺼져 있으면 앱이 이유를 알리고', '1학기 영상으로'], 'new');
    const E = (at, pts, o) => L.push({ k: 'line', at, pts, arrow: 'end', width: 3, ...o });
    E(a + 1.2, [[310, 558], [310, 402]], { tone: 'old', label: 'HTTPS · 화면 받기', labelAt: [430, 480] });
    E(a + 1.3, [[542, 700], [818, 700]], { label: 'HTTPS REST', labelAt: [680, 668] });
    E(a + 1.5, [[1382, 660], [1618, 660]], { tone: 'new', width: 5, label: '내부망 HTTP :8000', labelAt: [1500, 620] });
    E(a + 1.6, [[1100, 852], [1100, 998]], { tone: 'old', label: '사용자 기록', labelAt: [1210, 925] });
    E(a + 1.7, [[1100, 518], [1100, 392]], { tone: 'old', dash: [10, 8], label: '대체어', labelAt: [1180, 455] });
    E(a + 1.8, [[310, 842], [310, 1120], [818, 1120]], { tone: 'old', label: 'Google 로그인', labelAt: [560, 1090] });
    return L;
  }
  return {
    id: 'seq2', name: '시퀀스 ② 채점 · 배포',
    beats: B,
    camera: [{ at: 0, pos: [0, .5, 9.3], tgt: [0, .5, 1] }],
    enter() {
      A = A || new Diagram(8, 4.5, seqItems()); A.group.position.set(0, .5, 1);
      Bd = Bd || new Diagram(8, 4.5, depItems()); Bd.group.position.set(9.4, .5, .4); Bd.group.rotation.y = -.12;
      stage.root.add(A.group, Bd.group); stage.disc.visible = false;
      const a = A.frame(0, 0, 2400, 1350, { down: .12 }),   /* 판을 조금 내려 왼쪽 위 제목이 생명선 머리를 가리지 않게 */ b = Bd.frame(0, 0, 2400, 1350);
      this.camera = [{ at: 0, ...a }, { at: B[1] + 2.2, ...b, pos: [b.pos[0] + 1.1, b.pos[1], b.pos[2]], dur: 2 }];
    },
    update(t) {
      A.group.scale.setScalar(Math.max(.001, backOut(span(t, 0, .7))));
      A.update(t);
      const k = backOut(span(t, B[1] + .3, B[1] + 1.2)); Bd.group.visible = k > 0; Bd.group.scale.setScalar(Math.max(.001, k));
      Bd.update(t);
    },
  };
}
