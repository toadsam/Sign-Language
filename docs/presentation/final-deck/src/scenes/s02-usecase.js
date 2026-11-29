import { span, smooth, backOut } from '../util.js';
import { village, act, Diagram } from '../deck.js';

/**
 * 장면 2 · 유스케이스 (평가 ②). 마을이 납작하게 접히고 그 자리에 다이어그램 판이 선다.
 *  b0 액터와 시스템 경계  b1 1학기부터 있던 기능(회색)  b2 이번 학기에 더한 기능(산호색) + include/extend
 */
const edge = (x, y, rx, ry, fx, fy) => { const a = Math.atan2(fy - y, fx - x); return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; };
export function usecaseScene(ctx) {
  const { stage } = ctx;
  let V, D;
  const B = [2.6, 5.6, 9.6];
  const OLDC = [['로그인', 230], ['문장 통역 (영상)', 450], ['사전 · 단어 찾기', 670], ['영상 퀴즈', 890], ['오답 노트 · 북마크', 1110]];
  const NEWC = [['문장을\n3D 수어로 보기', 300], ['따라 하고\n점수 받기', 650], ['3D 퀴즈', 1000]];
  const INC = [['글로스 번역', 200, 'include', 0], ['동작 생성', 410, 'include', 0], ['1학기 영상으로\n대체 (안내와 함께)', 640, 'extend', 0], ['내 동작과\n친구 동작 비교', 870, 'include', 1], ['문제 동작 생성', 1080, 'include', 2]];
  const OX = 770, NX = 1250, IX = 1690, ORX = 200, NRX = 215, IRX = 185;
  const ME = [230, 640], AI = [2170, 470], GG = [2170, 1010];

  function items() {
    const L = [];
    const tA = 1.2, tO = B[0] + .5, tN = B[1] + .5;
    L.push({ k: 'boundary', at: tA, x: 470, y: 60, w: 1460, h: 1240, title: '수어링고 앱' });
    L.push({ k: 'actor', at: tA + .2, x: ME[0], y: ME[1], name: '학습자', sub: '수어를 처음 배우는 사람' });
    L.push({ k: 'actor', at: tA + .4, x: AI[0], y: AI[1], name: 'AI 추론 서버', sub: 'GPU VM', tone: 'new' });
    L.push({ k: 'actor', at: tA + .5, x: GG[0], y: GG[1], name: 'Google · Firebase', sub: '1학기부터', tone: 'old' });
    OLDC.forEach(([n, y], i) => {
      L.push({ k: 'uc', at: tO + i * .32, x: OX, y, rx: ORX, ry: 70, text: n, tone: 'old', size: 27 });
      L.push({ k: 'line', at: tO + i * .32 + .1, pts: [[ME[0] + 50, ME[1] - 30], edge(OX, y, ORX, 70, ME[0], ME[1])], tone: 'old', width: 2.4 });
    });
    L.push({ k: 'line', at: tO + .4, pts: [[GG[0] - 50, GG[1] - 30], [1935, GG[1] - 30], [1935, 160], edge(OX, 230, ORX, 70, 1935, 160)], tone: 'old', width: 2.2, dash: [10, 10] });
    NEWC.forEach(([n, y], i) => {
      L.push({ k: 'uc', at: tN + i * .45, x: NX, y, rx: NRX, ry: 92, text: n, tone: 'new', size: 29 });
      L.push({ k: 'line', at: tN + i * .45 + .1, pts: [[ME[0] + 50, ME[1] - 20], edge(NX, y, NRX, 92, ME[0], ME[1])], tone: 'new', width: 3.4 });
    });
    INC.forEach(([n, y, kind, from], i) => {
      const at = tN + 1.5 + i * .35, fy = NEWC[from][1];
      L.push({ k: 'uc', at, x: IX, y, rx: IRX, ry: 74, text: n, tone: kind === 'extend' ? 'yellow' : 'plain', size: 25, noTape: true });
      const a = edge(NX, fy, NRX, 92, IX, y), b = edge(IX, y, IRX, 74, NX, fy);
      L.push({ k: 'line', at: at + .1, pts: kind === 'extend' ? [b, a] : [a, b], tone: 'new', dash: [12, 9], arrow: 'end', open: true, width: 2.4, label: `«${kind}»`, lsize: 20, labelAt: Math.hypot(b[0] - a[0], b[1] - a[1]) < 150 ? [(a[0] + b[0]) / 2 + 50, (a[1] + b[1]) / 2 - 56] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 18] });   // 선이 짧으면 이름표가 타원에 걸려서 위로 뺀다
    });
    for (const y of [200, 410, 1080]) L.push({ k: 'line', at: tN + 3.6, pts: [[AI[0] - 50, AI[1] - 30], edge(IX, y, IRX, 74, AI[0], AI[1])], tone: 'new', width: 2.6 });
    L.push({ k: 'text', at: tN + 3.8, x: 1200, y: 1262, text: '회색: 1학기부터 · 산호색: 이번 학기 · 노랑: 실패할 때', size: 24, weight: 400, fam: 'body', color: '#6B5D4F' });
    return L;
  }
  return {
    id: 'usecase', name: '유스케이스',
    beats: B,
    camera: [
      { at: 0, pos: [-.6, 5.4, 15.5], tgt: [-.6, -.4, -2.2] },
      { at: 2.2, pos: [0, .5, 9.3], tgt: [0, .5, 1], dur: 1.8 },
    ],
    enter() {
      V = village(ctx, {}, V); V.shops.forEach(s => { s.paint.value = 1; }); V.plateU.value = 1;
      D = D || new Diagram(8, 4.5, items());
      D.group.position.set(0, .5, 1); stage.root.add(D.group);
      stage.disc.visible = false;
    },
    update(t) {
      const f = smooth(span(t, .1, 1.1));      // 마을이 납작하게 접힌다
      V.root.scale.set(1, Math.max(.001, 1 - f), 1); V.root.visible = f < 1;
      const k = backOut(span(t, .6, 1.5));
      D.group.visible = k > 0; D.group.scale.setScalar(Math.max(.001, k)); D.group.rotation.x = (1 - k) * -.6;
      D.update(t);
      if (V.root.visible) act(ctx, V.guide, t, {});
    },
  };
}
