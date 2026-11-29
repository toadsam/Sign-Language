import * as THREE from 'three';
import { span, backOut } from '../util.js';
import { note } from '../kit.js';
import { frontSet, act, realPhone } from '../deck.js';

/**
 * 장면 8 · 시연 (평가 ⑤). 친구가 폰을 내밀며 "직접 보여 드릴게요". 실제 앱을 여는 버튼.
 *  b0 공개 문구(일부 낱말은 저장된 동작)  b1 실제 앱으로 전환  b2 돌아옴
 */
export const APP_URL = 'https://toadsam.github.io/Sign-Language/';
export function demoScene(ctx) {
  const { stage, phone, hud } = ctx;
  let guide, tape, RP;
  const B = [2.6, 4.6, 6.6];
  return {
    id: 'demo', name: '시연',
    beats: B,
    camera: [{ at: 0, pos: [-.4, .7, 8.6], tgt: [-.3, .25, 0] }, { at: B[0] + 1.8, pos: [-.1, .65, 8.3], tgt: [0, .28, 0], dur: 1.6 }, { at: B[1] + 1.8, pos: [-.4, .7, 8.6], tgt: [-.3, .25, 0], dur: 1.6 }],
    enter() {
      guide = frontSet(ctx, { x: -.4 }, guide);
      phone.show('translator-play'); RP = realPhone(ctx, RP, ctx.data.realDemo ? { R: ctx.data.realDemo, noteText: 'AI가 그린 손짓이에요' } : {});   // 시연 문장 「다음에 카페에서 만나요」의 실제 응답
      tape = note('일부 낱말은 저장된 동작을 씁니다', { wash: '#F2937A', scale: .22 }); tape.material.rotation = -.05;
      tape.position.set(2.75, .9, .5); stage.root.add(tape);
    },
    update(t) {
      const k = Math.max(.001, backOut(span(t, .8, 1.6))), b = tape.userData.base || (tape.userData.base = tape.scale.clone());
      tape.visible = k > .002; tape.scale.set(b.x * k, b.y * k, 1);
      hud.badge(t < B[1] ? '시연 문장: 「다음에 카페에서 만나요」 · 「화장실이 어디에요?」' : '');
      hud.link(t >= B[0] - .1 && t < B[2] - .5 ? '실제 앱 열기 ↗' : '', APP_URL);
      hud.figure(t >= B[0] && t < B[1] + .2 ? '시연 중' : null, '서버가 안 되면 예비 녹화 영상');
      RP.update(true);
      act(ctx, guide, t, { talks: B, points: [{ from: .6, to: B[0] + 1.2, r: phone.rect('translator-play', 'avatar') }], emotes: [{ at: B[1] + .8, kind: 'cheer' }] });
    },
  };
}
