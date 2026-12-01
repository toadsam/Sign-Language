import * as THREE from 'three';
import { span, backOut, COLOR } from '../util.js';
import { note } from '../kit.js';
import { village, act } from '../deck.js';

/**
 * 장면 9 · 마무리 (평가 ⑥). 다시 마을 전체, 칠해진 곳이 반짝. 핵심 기능 / 달성. 팀 4명 이름표, 친구의 수어 박수.
 */
export function outroScene(ctx) {
  const { stage, hud } = ctx;
  let V, names;
  const B = [3, 6.4];
  const TEAM = [['정재훈', '데이터 · 자모표 · 통합', 2], ['박지헌', '번역기 · 받아쓰기 · 서버', 0], ['류승현', '읽는 모델 · 평가', 3], ['유승혁', '화면 · 3D · 채점 보정', 1]];
  return {
    id: 'outro', name: '마무리',
    beats: B,
    camera: [{ at: 0, pos: [-4.6, 6.8, 19.5], tgt: [-5.0, -.2, -1.8] }, { at: B[0] + 2, pos: [-5.4, 6.4, 19.5], tgt: [-5.8, -.2, -1.8], dur: 2 }],
    enter() {
      V = village(ctx, {}, V); V.shops.forEach(s => { s.paint.value = 1; }); V.plateU.value = 1;
      ctx.phone.show('home');
      if (names) stage.root.add(...names); else names = TEAM.map(([n, r, shop]) => { const s = note(`${n} · ${r}`, { wash: '#FFFDF6', scale: .22 }); s.position.copy(V.shops[shop].top).add(new THREE.Vector3(0, .85, .5)); stage.root.add(s); return s; });
    },
    update(t) {
      hud.lists(t < B[0] + .2 ? [
        { title: '핵심 기능', kind: 'todo', items: ['문장을 넣으면 AI가 3D 수어를 만든다', '웹캠으로 따라 하면 점수를 매긴다', '3D 친구가 퀴즈를 낸다'] },
        { title: '달성', kind: 'done', items: ['AI 3D 수어 · 낱말 3,140개 · 응답 0.63초', '웹캠 수어 피드백 0~100점 · 오판 0건', '퀴즈 문제를 3D 친구로', '만든 단어 동작 86.6%가 제대로 읽힘'] },
      ] : null);
      if (ctx.crossed(1)) V.shops.forEach(s => ctx.fx.burst(s.top, 14, { speed: 1.4, colors: [COLOR.coral, COLOR.yellow, COLOR.mint] }));
      V.shops.forEach(s => { s.who.visible = t < B[0] + .4; });   // 이름표(만든 사람들)가 뜨면 「맡은 사람」 표는 치운다 — 같은 자리라 겹친다
      names.forEach((s, i) => { const k = backOut(span(t, B[0] + .5 + i * .3, B[0] + 1.2 + i * .3)); s.visible = k > 0; s.material.opacity = Math.min(1, k); });
      hud.title(t > B[0] + 1.8 ? '감사합니다' : null, '수어링고 팀 · 정재훈 · 박지헌 · 류승현 · 유승혁');
      act(ctx, V.guide, t, { talks: B, emotes: [{ at: B[0] + 1.4, kind: 'clap' }] });
    },
  };
}
