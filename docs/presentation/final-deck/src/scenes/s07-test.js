import { span, backOut } from '../util.js';
import { Diagram } from '../deck.js';

/**
 * 장면 7 · 테스트 계획과 결과 (평가 ④). 빈 계획표가 서고 줄마다 결과 도장이 찍힌다. 옆 판에 모델 정확도.
 *  b0 계획표 틀  b1 단위  b2 통합 · 성능  b3 모델 정확도(옆 판)
 *  숫자 출처: README 결과표, 승혁 FINAL_SUMMARY. 단위 시험은 11/28 직접 돌린 결과 — ml pytest 442 통과(VM 리눅스, 윈도우는 링크 권한 2건 실패),
 *  앱 check 19 · tsc 통과, 백엔드 gradle test 182 중 178 통과 · 3 건너뜀 · 1 contextLoads(Firebase 자격 필요)
 */
export function testScene(ctx) {
  const { stage } = ctx;
  let P, C;
  const B = [3, 7.4, 12.4, 16.6];
  const ROWS = [
    // [구분, 항목, 방법, 결과, 묶음]
    ['단위', 'AI 코드 (ml/)', 'pytest 442개 · GPU 서버(리눅스)', '442 / 442', 1],
    ['단위', '앱 검사 스크립트', 'check 19개 + 타입 검사 tsc', '19 / 19', 1],
    ['단위', '백엔드 (JUnit)', '182개 · 건너뜀 3(실서버) · 1(Firebase 자격)', '178 / 182', 1],
    ['단위', 'UT-12 화면 떠날 때 정리', '카메라 · 애니메이션 해제', '확인', 1],
    ['통합', 'IT-06 응답 시간', '배포 서버에 새 문장 30개', 'P95 0.63초', 2],
    ['통합', 'IT-03 3D 재생', '240fps 슬로모션 촬영', '29.98회/초', 2],
    ['통합', 'AI-3 따라 하기 채점', '웹캠 기록 20개', '오판 0건', 2],
  ];
  function plan() {
    const L = [];
    L.push({ k: 'text', at: .6, x: 1200, y: 70, text: '테스트 계획과 결과', size: 50 });
    const xs = [60, 260, 900, 1700], ws = [200, 640, 800, 640], hy = 140;
    ['구분', '항목 (설계서 번호)', '방법', '결과'].forEach((h, i) => L.push({ k: 'box', at: .9 + i * .1, x: xs[i], y: hy, w: ws[i] - 12, h: 80, title: h, tone: 'yellow', size: 30, noTape: true }));
    ROWS.forEach(([g, item, how, res, grp], i) => {
      const y = hy + 110 + i * 128, base = 1.4 + i * .08;
      L.push({ k: 'box', at: base, x: xs[0], y, w: ws[0] - 12, h: 108, title: g, tone: 'plain', size: 28 });
      L.push({ k: 'box', at: base, x: xs[1], y, w: ws[1] - 12, h: 108, title: item, tone: 'plain', size: 28 });
      L.push({ k: 'box', at: base, x: xs[2], y, w: ws[2] - 12, h: 108, title: how, tone: 'plain', size: 26 });
      const at = (grp === 1 ? B[0] + .5 : B[1] + .5) + (i % 4) * .55;
      L.push({ k: 'stamp', at, x: xs[3] + ws[3] / 2 - 6, y: y + 54, text: res, size: 36, color: grp === 1 ? '#2E8A5F' : '#C9573A', rot: -.06 - (i % 3) * .03, seed: 30 + i });
    });
    return L;
  }
  function chart() {
    const L = [], a = B[2] + 1;
    L.push({ k: 'text', at: a, x: 600, y: 70, text: '모델 정확도 — 다른 모델이 읽으면 원래 단어가 나오나', size: 38 });
    const bars = [['읽는 모델 · 실제 사람 동작', 97.3, '#9DD6BB', '3,000단어 · 처음 보는 사람'], ['자모표로 다시 그린 동작', 78.0, '#FFD86B', '손 위치 오차 약 28mm'], ['우리 모델이 만든 단어 (Ours-H)', 86.6, '#F6A88F', '100단어 · 5등 안 97.0%'], ['비교 기준 B1', 100, '#D8D1C4', '학습 클립을 다시 그린 것 · 쉬운 조건']];
    bars.forEach(([l, v, c, sub], i) => L.push({ k: 'bar', at: a + .4 + i * .35, dur: .9, x: 560, y: 150 + i * 120, w: 560, label: l, v, color: c, sub, lsize: 26 }));
    L.push({ k: 'note', at: a + 1.9, x: 60, y: 650, w: 1100, h: 130, title: '번역기 (한국어 → 글로스) F1 0.793', lines: ['처음 보는 문장 기준 · 지헌 v5n'], lh: 40 });
    return L;
  }
  return {
    id: 'test', name: '테스트 계획과 결과',
    beats: B,
    camera: [{ at: 0, pos: [0, .5, 9.3], tgt: [0, .5, 1] }],
    enter() {
      P = P || new Diagram(8, 4.5, plan()); P.group.position.set(0, .5, 1);
      C = C || new Diagram(4.5, 2.8, chart()); C.group.position.set(7.85, .2, .4); C.group.rotation.y = -.12;
      stage.root.add(P.group, C.group); stage.disc.visible = false;
      const p = P.frame(0, 0, 2400, 1350), c = C.frame(0, 0, 1350, 840);
      this.camera = [{ at: 0, ...p }, { at: B[2] + 2.3, ...c, pos: [c.pos[0] + .6, c.pos[1], c.pos[2]], dur: 2 }];
    },
    update(t) {
      P.group.scale.setScalar(Math.max(.001, backOut(span(t, 0, .7))));
      const k = backOut(span(t, B[2] + .4, B[2] + 1.3)); C.group.visible = k > 0; C.group.scale.setScalar(Math.max(.001, k));
      P.update(t); C.update(t);
    },
  };
}
