import * as THREE from 'three';
import { span, smooth, backOut, COLOR } from '../util.js';
import { frontSet, screenAt, taps, act, Diagram, realPhone } from '../deck.js';

/**
 * 장면 6 · UI 설계 (평가 ③). 폰을 크게 보고, 시나리오대로 화면이 넘어가다가 화면 흐름도로 펼쳐진다.
 *  b0 사용자 시나리오  b1 홈 → 통역 → 3D 친구  b2 따라 하기 → 점수 → 퀴즈  b3 화면 흐름도  b4 실패할 때의 화면
 */
export function uiScene(ctx) {
  const { stage, phone, data } = ctx;
  let guide, S, F, R, RP;
  // 폰 화면 하나가 약 5초씩 보이게 잡았다 (12/1). 박자 끝 화면은 다음 박자를 누를 때까지 머문다
  const B = [2.6, 19.8, 33.6, 38.4, 42.4];
  const T = { home: 3.2, tab: 8.2, typed: 13.5, play: 18.2, follow: 21.0, score: 26.3, quiz: 32.2 };
  const steps = ['① 홈: 색칠 마을', '② 통역에 문장 입력', '③ 3D 친구가 수어', '④ 웹캠 수어 피드백', '⑤ 점수 카드', '⑥ 3D 퀴즈'];
  const stepAt = [T.home, T.typed, T.play, T.follow, T.score, T.quiz];

  function scenario() {
    const L = [{ k: 'note', at: .8, x: 40, y: 30, w: 1300, h: 420, title: '사용자 시나리오', lines: ['수어를 처음 배우는 대학생 지민 (가상 인물)', '친구에게 「오늘 친구를 만나요」를 수어로 말해 보고 싶다', '!→ 보고 · 따라 하고 · 점수로 확인한다'], lh: 64, lsize: 36, fill: '#FFF3C4' }];
    steps.forEach((s, i) => L.push({ k: 'box', at: stepAt[i] - .3, x: 60 + (i % 2) * 650, y: 480 + Math.floor(i / 2) * 140, w: 610, h: 115, title: s, tone: i >= 2 ? 'new' : 'plain', size: 36, noTape: true }));
    return L;
  }
  function flow() {
    const L = [], a = B[2] + 1.1, img = n => data.tex[n].image;
    const W = 200, H = 433, Y1 = 150, Y2 = 760;
    const P = [['login', 60, Y1, '로그인', 'old'], ['home', 360, Y1, '홈 · 색칠 마을', 'new', '바꿈'], ['translator-typed', 660, Y1, '통역', 'new', '바꿈'], ['translator-play', 960, Y1, '3D 친구', 'new'], ['follow', 1260, Y1, '따라 하기', 'new'], ['score', 1560, Y1, '점수', 'new'],
      ['quiz', 360, Y2, '3D 퀴즈', 'new', '바꿈'], ['quiz-result', 660, Y2, '결과', 'old']];
    P.forEach(([n, x, y, cap, tone, tape], i) => L.push({ k: 'img', at: a + i * .18, x, y, w: W, h: H, img: img(n), caption: cap, tone, tape, csize: 28 }));
    L.push({ k: 'box', at: a + 1.6, x: 960, y: Y2 + 40, w: 420, h: 110, title: '오답 노트 · 북마크', tone: 'old', size: 28 });
    L.push({ k: 'box', at: a + 1.7, x: 960, y: Y2 + 200, w: 420, h: 110, title: '학습 · 마이 페이지', tone: 'old', size: 28 });
    const E = (at, pts, o = {}) => L.push({ k: 'line', at, pts, arrow: 'end', width: 3, ...o });
    const mid = Y1 + H / 2;
    E(a + 1.9, [[262, mid], [358, mid]], { tone: 'old', label: '둘러보기', labelAt: [310, mid - 30] });
    E(a + 2, [[562, mid], [658, mid]], { tone: 'new' });
    E(a + 2.1, [[862, mid], [958, mid]], { tone: 'new', label: '번역하기', labelAt: [910, mid - 30] });
    E(a + 2.2, [[1162, mid], [1258, mid]], { tone: 'new', label: '따라 하기', labelAt: [1210, mid - 30] });
    E(a + 2.3, [[1462, mid], [1558, mid]], { tone: 'new' });
    E(a + 2.4, [[460, Y1 + H + 46], [460, Y2 - 6]], { tone: 'new', label: '오늘의 퀴즈', labelAt: [560, (Y1 + H + Y2) / 2 + 20] });
    E(a + 2.5, [[562, Y2 + H / 2], [658, Y2 + H / 2]], { tone: 'old' });
    E(a + 2.6, [[540, Y1 + H + 46], [540, Y1 + H + 90], [1170, Y1 + H + 90], [1170, Y2 + 38]], { tone: 'old' });
    // 실패할 때 (b4)
    const f = B[3] + .5;
    L.push({ k: 'text', at: f, x: 2110, y: 120, text: '실패할 때', size: 40, color: '#C9573A' });
    L.push({ k: 'note', at: f + .3, x: 1860, y: 170, w: 500, h: 330, title: 'AI 서버가 꺼짐', lines: ['「지금은 AI 손짓을 받지 못해', '1학기 수어 영상으로', '보여 줘요」'], fill: '#FDEAE4', lsize: 27, lh: 44 });
    L.push({ k: 'note', at: f + .6, x: 1860, y: 540, w: 500, h: 300, title: '모르는 낱말', lines: ['「AI가 그린 손짓이에요 ·', '못 그린 낱말: 회의, 삼거리」'], fill: '#FFF3C4', lsize: 27, lh: 44 });
    L.push({ k: 'note', at: f + .9, x: 1860, y: 880, w: 500, h: 330, title: 'Google 설정 없음', lines: ['「Google 로그인이 아직', '설정되지 않았어요.', '로그인 없이 둘러보기로…」'], fill: '#E6F5EC', lsize: 27, lh: 44 });
    L.push({ k: 'text', at: f + 1.3, x: 1250, y: 1190, text: '안내 없이 조용히 바뀌는 화면은 없게 했다', size: 30, color: '#C9573A' });
    return L;
  }
  return {
    id: 'ui', name: 'UI 설계',
    beats: B,
    camera: [
      { at: 0, pos: [1.0, .7, 10.6], tgt: [1.0, .3, 0] },
      { at: B[0] + 2, pos: [.9, .6, 10.3], tgt: [1.0, .3, 0], dur: 1.8 },
      { at: B[1] + 2, pos: [1.1, .6, 10.3], tgt: [1.0, .3, 0], dur: 1.8 },
      { at: B[2] + 2.6, pos: [12, .6, 9.2], tgt: [12, .6, .6], dur: 2.4 },
    ],
    enter() {
      guide = frontSet(ctx, { x: -1.6 }, guide);
      RP = realPhone(ctx, RP);
      R = { tab: phone.rect('home', 'tabTranslator'), go: phone.rect('translator-typed', 'go'), follow: phone.rect('translator-play', 'follow'), quiz: phone.rect('home', 'quiz') };
      S = S || new Diagram(4.6, 3, scenario()); S.group.position.set(3.1, .45, -.2); S.group.rotation.y = -.12;
      F = F || new Diagram(8, 4.5, flow()); F.group.position.set(12, .6, .6);
      stage.root.add(S.group, F.group);
      this.camera[3] = { at: B[2] + 2.6, ...F.frame(0, 0, 2400, 1350), dur: 2.4 };
    },
    update(t) {
      const scr = screenAt(phone, t, [['login', 0], ['home', T.home], ['translator', T.tab + .3], ['translator-typed', T.typed], ['translator-play', T.play + .3], ['follow', T.follow + .3], ['score', T.score], ['home', T.quiz - .9], ['quiz', T.quiz + .2]]);
      RP.update(scr === 'translator-play' && t > T.play + .9);
      const tl = [{ at: T.tab, r: R.tab }, { at: T.play, r: R.go }, { at: T.follow, r: R.follow }, { at: T.quiz - .5, r: R.quiz }];
      taps(ctx, t, tl);
      act(ctx, guide, t, { taps: tl, talks: B, points: [{ from: T.play + 1.4, to: B[1] + .7, r: phone.rect('translator-play', 'avatar') }], emotes: [{ at: T.score + .6, kind: 'cheer' }] });
      const k = backOut(span(t, .3, 1.1)); S.group.scale.setScalar(Math.max(.001, k));
      const s = backOut(span(t, B[2] + .2, B[2] + 1.2)); F.group.visible = s > 0; F.group.scale.setScalar(Math.max(.001, s));
      S.update(t); F.update(t);
    },
  };
}
