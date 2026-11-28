import { village, act, realPhone } from '../deck.js';

/** 장면 0 · 표지. 칠해진 마을을 멀리서, 친구가 손을 흔든다 */
export function coverScene(ctx) {
  let V, RP;
  return {
    id: 'cover', name: '수어링고', noHead: true,
    beats: [2.5],
    camera: [{ at: 0, pos: [-7.4, 5.6, 17.5], tgt: [-7.8, -.2, -1.8] }],
    enter() {
      V = village(ctx, {}, V);
      V.shops.forEach(s => { s.paint.value = 1; }); V.plateU.value = 1;
      ctx.phone.show('translator-play'); RP = realPhone(ctx, RP);
      ctx.hud.title('수어<span class="accent">링고</span>', '한국어 문장을 넣으면 <b>AI가 3D 수어 동작</b>을 만들어 보여 주고,<br>따라 하면 채점까지 해 주는 학습 앱<br><br>정재훈 · 박지헌 · 류승현 · 유승혁');
    },
    update(t) {
      RP.update(true);
      act(ctx, V.guide, t, { emotes: [{ at: .8, kind: 'wave', len: 3.2 }] });
    },
  };
}
