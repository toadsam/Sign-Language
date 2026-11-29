import { span, backOut } from '../util.js';
import { Diagram } from '../deck.js';

/**
 * 장면 4 · 시퀀스 ① 문장 → 3D 친구 (평가 ②). 메시지가 화살표를 따라 실제로 날아간다(산호색 점).
 *  b0 생명선  b1 번역하고 생성을 부른다  b2 토큰 → 좌표 → 응답  b3 alt: 모르는 낱말 · 서버 무응답
 */
export function seq1Scene(ctx) {
  const { stage } = ctx;
  let D;
  const B = [2.2, 6.4, 11.6, 14.6];
  const X = { me: 170, app: 520, spring: 920, serve: 1340, gpt: 1760, vq: 2170 };
  const MSG = [
    // [보내는 쪽, 받는 쪽, 글, 답장?, 묶음]
    ['me', 'app', '문장 입력 「오늘 친구를 만나요」', 0, 1],
    ['app', 'spring', 'POST /api/sign/generate {text}', 0, 1],
    ['spring', 'serve', 'POST /translate', 0, 1],
    ['serve', 'spring', 'gloss [오늘, 친구, 만나다]', 1, 1],
    ['spring', 'serve', 'POST /generate {gloss}', 0, 1],
    ['serve', 'gpt', 'generate(units)', 0, 2],
    ['gpt', 'serve', '토큰 열 #235 #88 #495 …', 1, 2],
    ['serve', 'vq', 'decode(tokens)', 0, 2],
    ['vq', 'serve', '[T, 125, 3] 좌표', 1, 2],
    ['serve', 'spring', 'MotionResponse · base64 · segments · unknown', 1, 2],
    ['spring', 'app', '200 JSON (계약 ⑤)', 1, 2],
    ['app', 'me', '3D 친구 재생 · 지금 낱말을 노랗게', 0, 2],
  ];
  const Y0 = 200, DY = 72;
  function items() {
    const L = [];
    const lives = [['me', '학습자', ''], ['app', '앱 · 통역 화면', 'translator.tsx'], ['spring', 'Spring', 'Cloud Run'], ['serve', '추론 서버', 'GPU VM · ml/serve'], ['gpt', '문장 GPT', 'SentenceGenerator'], ['vq', '자모표', 'VQ-VAE E5']];
    lives.forEach(([k, n, sub], i) => L.push({ k: 'life', at: .3 + i * .18, x: X[k], y: 40, y1: 1310, w: k === 'me' ? 210 : 290, name: n, sub, tone: i >= 3 ? 'new' : i === 0 ? 'plain' : 'old', noTape: true, dur: .8 }));
    let a1 = B[0] + .4, a2 = B[1] + .5;
    MSG.forEach(([f, to, text, reply, grp], i) => {
      const at = grp === 1 ? (a1 += .72) - .72 : (a2 += .62) - .62;
      L.push({ k: 'msg', at, dur: .55, x0: X[f], x1: X[to] + (X[to] > X[f] ? -6 : 6), y: Y0 + i * DY, text, reply: !!reply, n: i + 1, tone: reply ? 'plain' : 'new', size: 23 });
    });
    const ay = Y0 + MSG.length * DY + 10, at = B[2] + .5;
    L.push({ k: 'frame', at, x: 330, y: ay - 20, w: 1180, h: 1310 - ay + 4, title: 'alt', guards: [{ y: ay + 24, text: '[못 그린 낱말이 있음] → 화면에 「못 그린 낱말: 회의, 삼거리」' }, { y: ay + 88, text: '[서버가 답하지 않음 · 502 · 503 · 504] → 이유를 알리고 1학기 영상', line: true }] });
    L.push({ k: 'note', at: at + .8, x: 1600, y: ay - 30, w: 760, h: 170, title: '응답 시간 (IT-06)', lines: ['!P50 0.39초 · P95 0.63초', '새 문장 30개, 목표 3초'], lh: 44 });
    return L;
  }
  return {
    id: 'seq1', name: '시퀀스 ① 문장 → 3D 친구',
    beats: B,
    camera: [{ at: 0, pos: [0, .5, 9.3], tgt: [0, .5, 1] }],
    enter() {
      D = D || new Diagram(8, 4.5, items());
      D.group.position.set(0, .5, 1); stage.root.add(D.group); stage.disc.visible = false;
      const full = D.frame(0, 0, 2400, 1350, { down: .12 }),   /* 판을 조금 내려 왼쪽 위 제목이 생명선 머리를 가리지 않게 */ top = D.frame(40, 20, 1500, 600), mid = D.frame(820, 520, 1580, 520), low = D.frame(300, 820, 2100, 520);
      this.camera = [{ at: 0, ...full }, { at: B[0] + 1.8, ...top, dur: 1.6 }, { at: B[1] + 2, ...mid, dur: 1.8 }, { at: B[2] + 1.8, ...low, dur: 1.6 }];
    },
    update(t) {
      D.group.scale.setScalar(Math.max(.001, backOut(span(t, 0, .7))));
      D.update(t);
    },
  };
}
