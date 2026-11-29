import * as THREE from 'three';
import { span, smooth, easeInOut, backOut, COLOR } from '../util.js';
import { FLOOR, note, arc, makeRibbon } from '../kit.js';
import { village, act, pop, Diagram, OLD, NEW, BACKZ, realPhone } from '../deck.js';

/**
 * 장면 1 · 시스템 개요 (평가 ①).
 *  b0 1학기 마을(회색)  b1 영상 창고: 120장 중 17장  b2 이번 학기 가게가 솟고 칠해진다
 *  b3 문장 카드가 파이프라인을 따라 흐른다 (17 → 3,140)  b4 개발환경 · 운용환경 판
 */
export function overviewScene(ctx) {
  const { stage, phone, hud } = ctx;
  let V, ribbons, card, cards, envDev, envOps, tags, RP;
  const B = [2.6, 6.2, 11.8, 19.5, 23.5];
  const T_RISE = 7.2, T_FLOW = 12.4, T_ENV = 20.2;

  // 문장 카드가 지나가는 길: 폰 → Spring → 번역기 → 받아쓰기 → 자모표 → 폰
  const P = {
    phone: new THREE.Vector3(-6.1, .9, 1.2),
    spring: new THREE.Vector3(OLD[0].x, FLOOR + 2.2, .2),
    translate: new THREE.Vector3(NEW[0].x, FLOOR + 4.1, BACKZ + .4),
    dictate: new THREE.Vector3(NEW[1].x, FLOOR + 4.1, BACKZ + .4),
    typecase: new THREE.Vector3(NEW[2].x, FLOOR + 4.1, BACKZ + .4),
    back: new THREE.Vector3(-5.8, 1.5, 1.2),
  };
  const ROUTE = [['phone', 'spring'], ['spring', 'translate'], ['translate', 'dictate'], ['dictate', 'typecase'], ['typecase', 'back']];
  const SEG = 1.2;      // 한 구간에 걸리는 초
  const LABELS = ['오늘 친구를 만나요', '오늘 친구를 만나요', '오늘 · 친구 · 만나다', '#235 #88 #495 …', '[T, 125, 3] 좌표', '3D 친구가 손짓'];

  return {
    id: 'overview', name: '시스템 개요',
    beats: B,
    camera: [
      { at: 0, pos: [-2.2, 3.4, 12.8], tgt: [-1.9, -.8, 0] },
      { at: B[1] - .2, pos: [3.7, .2, 6.6], tgt: [3.05, -1.05, .7], dur: 2.2 },
      { at: B[2] - .4, pos: [-.4, 7.0, 16.5], tgt: [-.6, 0, -2.2], dur: 2.6 },      // 마을을 조금 내려 잡는다 — 긴 제목이 첫 가게 이름표를 가리지 않게
      { at: B[3] - 1, pos: [-1.2, 6.6, 15.5], tgt: [-1.4, .4, -2], dur: 2 },
      { at: B[4] - .6, pos: [0, 1.3, 14.8], tgt: [0, .45, 3.4], dur: 2.4 },
    ],
    enter() {
      V = village(ctx, {}, V);
      phone.show('home'); RP = realPhone(ctx, RP);
      // 파이프라인 끈과 지나가는 카드
      if (ribbons) { stage.root.add(...ribbons.map(r => r.mesh), ...cards, ...tags); }
      else {
      ribbons = ROUTE.map(([a, b], i) => { const r = makeRibbon(P[a], P[b], i === 0 || i === 4 ? COLOR.yellow : COLOR.coral, 1.1); r.grow(0); stage.root.add(r.mesh); return r; });
      cards = LABELS.map((l, i) => { const s = note(l, { wash: i >= 4 ? '#FFE08A' : i >= 2 ? '#F6A88F' : '#FFFDF6', scale: .32 }); s.visible = false; stage.root.add(s); return s; });
      V.shops.forEach(s => { s.who.visible = false; const sub = s.group.children[s.group.children.indexOf(s.sign) + 1]; sub.position.y = FLOOR + 1.7 + 1.2; s.sign.position.y = FLOOR + 1.7 + 1.52; });   // 이 장면은 제목이 길어 지붕 위 「맡은 사람」 표와 겹친다. 맡은 사람은 표지 · 마무리에서 보인다
      // 이번 학기 테이프
      tags = V.shops.map(s => { const n = note('이번 학기', { wash: '#F2937A', scale: .22 }); n.material.rotation = -.1; n.position.copy(s.top).add(new THREE.Vector3(1.3, .55, .3)); n.visible = false; stage.root.add(n); return n; });
      }
      // 개발환경 · 운용환경 판
      envDev = envDev || new Diagram(4.6, 2.9, [
        { k: 'text', at: T_ENV + .3, x: 690, y: 70, text: '개발환경', size: 52 },
        { k: 'box', at: T_ENV + .6, x: 50, y: 130, w: 640, h: 330, tone: 'yellow', title: 'AI (ml/)', lines: ['Python 3.11 · PyTorch', 'VQ-VAE · GPT(Transformer)', 'FastAPI 추론 서버', 'AI Hub 키포인트 8만 클립'], lsize: 30, lh: 46, noTape: true },
        { k: 'box', at: T_ENV + .8, x: 730, y: 130, w: 600, h: 330, tone: 'sky', title: '앱 · 서버', lines: ['Expo · React Native (웹)', 'Three.js 3D 재생', 'MediaPipe 웹캠 인식', 'Java 17 · Spring Boot'], lsize: 30, lh: 46, noTape: true },
        { k: 'box', at: T_ENV + 1, x: 50, y: 520, w: 1280, h: 280, tone: 'plain', title: '함께 쓴 것', lines: ['GitHub (브랜치 · PR · 계약 문서 contracts.md)', 'AI 코딩 도구 Claude Code · Codex — 사람이 판단한 것은 docs/ai-log 에 기록'], lsize: 30, lh: 46 },
      ], { title: '개발환경' });
      envOps = envOps || new Diagram(4.6, 2.9, [
        { k: 'text', at: T_ENV + .5, x: 690, y: 70, text: '운용환경', size: 52 },
        { k: 'box', at: T_ENV + .8, x: 50, y: 130, w: 400, h: 250, tone: 'plain', title: '웹', lines: ['GitHub Pages', 'main 이 바뀌면 자동 배포'], lsize: 27, lh: 42 },
        { k: 'box', at: T_ENV + 1, x: 490, y: 130, w: 400, h: 250, tone: 'plain', title: '백엔드', lines: ['Google Cloud Run', 'Spring Boot'], lsize: 27, lh: 42 },
        { k: 'box', at: T_ENV + 1.2, x: 930, y: 130, w: 400, h: 250, tone: 'new', title: 'AI 추론', lines: ['GCP VM · T4 GPU', '쓸 때만 켠다'], lsize: 27, lh: 42, noTape: true },
        { k: 'box', at: T_ENV + 1.4, x: 50, y: 440, w: 1280, h: 200, tone: 'old', title: 'Firebase (1학기부터)', lines: ['Google 로그인 · Firestore 사용자 기록 · Storage 수어 영상'], lsize: 27, lh: 42 },
        { k: 'text', at: T_ENV + 1.6, x: 690, y: 730, text: 'Cloud Run → 내부망 → GPU 서버. 꺼져 있으면 이유를 알리고 1학기 영상으로', size: 28, weight: 400, fam: 'body', color: '#6B5D4F' },
      ]);
      envDev.group.position.set(-2.5, .5, 3.4); envDev.group.rotation.y = .1;
      envOps.group.position.set(2.5, .5, 3.4); envOps.group.rotation.y = -.1;
      stage.root.add(envDev.group, envOps.group);
    },
    update(t) {
      // b2: 이번 학기 가게가 솟는다 → 칠해진다
      const rise = pop(span(t, T_RISE, T_RISE + 1.1));
      V.back.scale.set(1, Math.max(.001, rise), 1); V.back.visible = rise > 0;
      V.shops.forEach((s, i) => { s.paint.value = smooth(span(t, T_RISE + 1.2 + i * .35, T_RISE + 2.4 + i * .35)); tags[i].visible = t > T_RISE + 2 + i * .35 && t < T_ENV; });
      V.plateU.value = smooth(span(t, T_RISE + .8, T_RISE + 2.6));
      if (ctx.crossed(T_RISE + .6)) V.shops.forEach(s => ctx.fx.burst(s.top, 10, { speed: 1.3 }));
      // 영상 창고로 다가가는 동안 옆 건물 간판이 왼쪽 위 제목과 겹치지 않게 잠깐 숨긴다
      const zoom = t > B[0] + .4 && t < T_RISE - .2;
      V.old.slice(0, 2).forEach(h => { h.group.children[2].visible = h.group.children[3].visible = !zoom; });
      // b3: 끈이 자라고 카드가 흐른다
      ribbons.forEach((r, i) => r.grow(easeInOut(span(t, T_FLOW + i * SEG, T_FLOW + (i + .8) * SEG))));
      const k = (t - T_FLOW) / SEG;
      cards.forEach(c => { c.visible = false; });
      if (k >= 0 && t < T_ENV + .2) {
        const i = Math.min(ROUTE.length - 1, Math.floor(k)), f = Math.min(1, k - i);
        const c = cards[k >= ROUTE.length ? 5 : (f > .5 ? i + 1 : i)];
        c.visible = true;
        if (k >= ROUTE.length) c.position.copy(P.back).add(new THREE.Vector3(0, .5, 0));
        else arc(c.position, P[ROUTE[i][0]], P[ROUTE[i][1]], easeInOut(f), 1.1);
        c.position.y += .35;
      }
      if (ctx.crossed(T_FLOW + 2 * SEG) || ctx.crossed(T_FLOW + 3 * SEG) || ctx.crossed(T_FLOW + 4 * SEG)) ctx.fx.burst(cards[2].position, 10, { speed: 1.2 });
      phone.show(t > T_FLOW + 5 * SEG ? 'translator-play' : t > T_FLOW ? 'translator-typed' : 'home');
      RP.update(t > T_FLOW + 5 * SEG);
      if (ctx.crossed(T_FLOW + 5 * SEG)) ctx.fx.bloom(phone.world([187, 300, 1, 1]), COLOR.yellow, .8);
      // 숫자
      if (t >= B[1] - .4 && t < T_RISE) hud.figure('17<small>/ 120</small>', '1학기 사전에서 영상이 있는 단어');
      else if (t >= T_FLOW + 5 * SEG && t < T_ENV) hud.figure('3,140<small>낱말</small>', '17개 → AI가 아는 낱말 (낱말 3,000 + 문장 단위 449)');
      else hud.figure(null);
      // b4: 판
      const e = backOut(span(t, T_ENV, T_ENV + .9));
      envDev.group.visible = envOps.group.visible = e > 0;
      envDev.group.scale.setScalar(Math.max(.001, e)); envOps.group.scale.setScalar(Math.max(.001, backOut(span(t, T_ENV + .2, T_ENV + 1.1))));
      envDev.update(t); envOps.update(t);
      act(ctx, V.guide, t, {
        talks: B,
        points: [{ from: B[1] - .5, to: T_RISE - .3, w: new THREE.Vector3(OLD[2].x - .4, FLOOR + .8, .9) }, { from: T_RISE + 1.5, to: T_FLOW - .2, w: new THREE.Vector3(NEW[1].x, FLOOR + 3.2, BACKZ + 1) }],
        emotes: [{ at: T_FLOW + 5 * SEG + .3, kind: 'cheer' }],
      });
    },
  };
}
