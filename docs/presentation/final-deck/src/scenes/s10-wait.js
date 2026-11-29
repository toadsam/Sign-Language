import { village, act, realPhone } from '../deck.js';

/**
 * 대기 화면 (W 키 또는 주소 ?wait). 발표 순서를 기다리는 동안 띄워 둔다. 평가 장면 목록에는 넣지 않는다.
 * 칠해진 마을 위를 카메라가 천천히 돌고, 친구가 가끔 손을 흔들고, 폰 속 친구는 실제 AI 응답으로 손짓한다. → 를 누르면 표지로.
 */
export function waitScene(ctx) {
  const { stage, hud } = ctx;
  let V, RP;
  return {
    id: 'wait', name: '대기 화면', noHead: true, freeCam: true,
    beats: [1],
    camera: [{ at: 0, pos: [0, 6, 17], tgt: [-.5, -.3, -2] }],
    enter() {
      V = village(ctx, {}, V); V.shops.forEach(s => { s.paint.value = 1; }); V.plateU.value = 1;
      ctx.phone.show('translator-play'); RP = realPhone(ctx, RP);
      hud.title('수어<span class="accent">링고</span>', '한국어 문장을 3D 수어로 만들어 주는 AI 학습 앱<br><b>곧 시작합니다</b> · 수어링고 팀');
    },
    update(t) {
      // 앞쪽 반원 안에서만 천천히 좌우로 오간다 (뒤로 돌면 건물 뒷면과 폰 뒷면이 보인다)
      const n = ctx.now, a = Math.sin(n * .06) * .75;
      stage.camera.position.set(-.8 + Math.sin(a) * 17.5, 7.6 + Math.sin(n * .11) * .6, -2 + Math.cos(a) * 17.5);
      stage.controls.target.set(-.6, 1.6, -2);      // 마을이 화면 아래쪽에 오게 (제목은 위)
      RP.update(true);
      act(ctx, V.guide, n % 9, { emotes: [{ at: 1, kind: 'wave', len: 3 }] });
    },
  };
}
