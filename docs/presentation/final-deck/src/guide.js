import * as THREE from 'three';
import { Actor } from './skeleton.js';
import { paint, inkify, COLOR, smooth } from './util.js';

/**
 * 안내 친구: 앱 속 친구와 같은 캐릭터에 노란 목도리. 앱을 쓰는 사람 역할이다.
 * 화면을 가리키고 누르는 팔 자세는 여기서 수식으로 만든다 (AI Hub 데이터가 아니다).
 * 수어 동작을 따라 할 때는 set(동작의 한 장)으로 실제 좌표를 그대로 넣는다.
 *
 *   guide.set(base).leanTo(월드좌표, k).reach('l', 월드좌표, k).look(월드좌표, k).apply()
 *     set    : 바탕 자세 (없으면 손을 내린 자세)
 *     leanTo : 상체를 그쪽으로 기울이고 튼다 (팔보다 먼저 불러야 어깨가 같이 간다)
 *     reach  : 그쪽 팔을 목표 쪽으로 k(0~1)만큼 뻗는다 (어깨-팔꿈치-손목 두 마디 풀이)
 *     look · nod · tilt : 고개를 돌려 쳐다보기, 끄덕임, 갸웃 (맨 나중에)
 * 연기의 순서(쳐다보고 → 다가가 누르고 → 돌아보며 끄덕이기)는 scenes/common.js 의 act 가 짠다.
 */
const ARMS = { r: { sh: 2, el: 3, wr: 4, hand: 34, out: -1 }, l: { sh: 5, el: 6, wr: 7, hand: 13, out: 1 } };
const V = () => new THREE.Vector3();
const S = V(), T = V(), D = V(), E = V(), W = V(), P0 = V(), F0 = V(), F1 = V(), O = V(), A = V(), B = V(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
const HEAD = [0, 9, 10, 11, 12], DOWN = new THREE.Vector3(0, 1, 0);      // 데이터 좌표에서는 y 가 아래

/** 목도리를 단다. 캐릭터의 목(1번 점)을 따라다닌다 */
export function addScarf(actor, color = COLOR.yellow) {
  const mat = paint(color, { paint: actor.paintU });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .08, 10, 24), mat); ring.rotation.x = Math.PI / 2; ring.castShadow = true;
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .24, 4, 10), mat); tail.position.set(.15, -.19, .13); tail.rotation.z = .28; tail.castShadow = true;
  const g = new THREE.Group(); g.add(ring, tail); actor.body.add(g);
  inkify(g, actor.mats.inkThin);
  const apply = actor._apply.bind(actor);
  actor._apply = (A, B, k) => { apply(A, B, k); g.position.copy(actor._p[1]); g.position.y -= .07; };
  actor.setFrame(0);
  return g;
}

export class Guide {
  constructor(rest, { tone = 'guide', scarf = true } = {}) {
    this.rest = rest.map(p => [...p]);
    this.pose = rest.map(p => [...p]);
    this.actor = new Actor([this.rest], { tone });
    this.group = this.actor.group;
    if (scarf) addScarf(this.actor);
    // 말하는 입: 웃는 입 자리에 둥근 입을 겹쳐 두고, 소리 크기만큼 연다 (영상 모드에서 내레이션에 맞춘다)
    this.smile = this.actor.face[this.actor.face.length - 1];
    this.mouth = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x6A2E26 }));
    this.mouth.position.set(0, -.112, .357); this.mouth.visible = false;
    this.actor.head.add(this.mouth);
  }
  /** 입 벌리기 0~1 */
  setMouth(o = 0) {
    const open = o > .05;
    this.mouth.visible = open; this.smile.visible = !open;
    if (open) this.mouth.scale.set(.046 + .014 * o, .014 + .048 * o, 1);
    return this;
  }
  set(base = this.rest) { for (let j = 0; j < 55; j++) { const b = base[j], p = this.pose[j]; p[0] = b[0]; p[1] = b[1]; p[2] = b[2]; } return this; }

  /** 월드 좌표 target 쪽으로 팔을 뻗는다 */
  reach(side, target, k, opt) {
    if (k <= 0) return this;
    this.group.updateWorldMatrix(true, true);
    this.actor.body.worldToLocal(T.copy(target));
    return this.reachLocal(side, [T.x, -T.y, -T.z], k, opt);
  }
  /** 캐릭터 자신의 좌표(데이터와 같은 축: x 오른쪽, y 아래, z 멀어짐)로 목표를 준다 */
  reachLocal(side, t, k, { len = .97 } = {}) {
    if (k <= 0) return this;
    const A = ARMS[side], P = this.pose, R = this.rest;
    const L1 = Math.hypot(R[A.el][0] - R[A.sh][0], R[A.el][1] - R[A.sh][1], R[A.el][2] - R[A.sh][2]);
    const L2 = Math.hypot(R[A.wr][0] - R[A.el][0], R[A.wr][1] - R[A.el][1], R[A.wr][2] - R[A.el][2]);
    S.fromArray(P[A.sh]); D.set(t[0], t[1], t[2]).sub(S);
    const dist = D.length() || 1e-6; D.multiplyScalar(1 / dist);
    const reach = Math.min(Math.max(dist - .1, .35), (L1 + L2) * len);
    const a = (L1 * L1 - L2 * L2 + reach * reach) / (2 * reach), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    P0.set(A.out * .7, 1, .25); P0.addScaledVector(D, -P0.dot(D)).normalize();      // 팔꿈치는 바깥 아래로 굽는다
    E.copy(S).addScaledVector(D, a).addScaledVector(P0, h);
    W.copy(S).addScaledVector(D, reach);
    // 손: 쉬는 자세의 손 모양을 팔뚝 방향에 맞춰 돌린다
    F0.set(R[A.wr][0] - R[A.el][0], R[A.wr][1] - R[A.el][1], R[A.wr][2] - R[A.el][2]).normalize();
    F1.copy(W).sub(E).normalize(); Q.setFromUnitVectors(F0, F1);
    const kk = smooth(k);
    const mix = (j, v) => { const p = P[j]; p[0] += (v.x - p[0]) * kk; p[1] += (v.y - p[1]) * kk; p[2] += (v.z - p[2]) * kk; };
    mix(A.el, E); mix(A.wr, W);
    for (let j = 0; j < 21; j++) {
      O.set(R[A.hand + j][0] - R[A.wr][0], R[A.hand + j][1] - R[A.wr][1], R[A.hand + j][2] - R[A.wr][2]).applyQuaternion(Q).add(W);
      mix(A.hand + j, O);
    }
    return this;
  }
  /** 월드 좌표 → 캐릭터 자신의 좌표 (데이터와 같은 축) */
  _local(target, out) { this.group.updateWorldMatrix(true, true); this.actor.body.worldToLocal(out.copy(target)); out.y = -out.y; out.z = -out.z; return out; }

  /**
   * 상체를 target 쪽으로 기울이고 살짝 튼다 (골반은 그대로). amount 가 음수면 반대로 젖힌다.
   * 팔만 뻗지 않고 몸이 같이 가야 "다가가서 누르는" 것처럼 보인다.
   */
  leanTo(target, amount = 1, { lean = .17, twist = .24 } = {}) {
    if (!amount) return this;
    const P = this.pose;
    this._local(target, T);
    A.fromArray(P[8]); B.fromArray(P[1]).sub(A).normalize();                 // 골반, 척추 방향
    D.copy(T).sub(A); D.addScaledVector(B, -D.dot(B));
    if (D.lengthSq() < 1e-6) return this; D.normalize();
    Q.setFromUnitVectors(B, O.copy(B).addScaledVector(D, lean * amount).normalize());
    if (amount > 0) {
      F0.set(0, 0, -1).addScaledVector(B, B.z).normalize();                  // 몸의 앞
      const ang = Math.atan2(B.dot(F1.copy(F0).cross(D)), F0.dot(D));
      Q.multiply(Q2.setFromAxisAngle(B, Math.max(-1.2, Math.min(1.2, ang)) * twist * amount));
    }
    for (let j = 0; j < 55; j++) { if (j === 8) continue; const p = P[j]; O.set(p[0], p[1], p[2]).sub(A).applyQuaternion(Q).add(A); p[0] = O.x; p[1] = O.y; p[2] = O.z; }
    return this;
  }

  /** 머리(코 · 눈 · 귀)를 목을 중심으로 q 만큼 돌린다 */
  _head(q) {
    const P = this.pose; A.fromArray(P[1]);
    for (const j of HEAD) { const p = P[j]; O.set(p[0], p[1], p[2]).sub(A).applyQuaternion(q).add(A); p[0] = O.x; p[1] = O.y; p[2] = O.z; }
    return this;
  }
  /** 머리의 앞 방향 (귀 가운데 → 코) */
  _face(out) { const P = this.pose; return out.set(P[0][0] - (P[11][0] + P[12][0]) / 2, P[0][1] - (P[11][1] + P[12][1]) / 2, P[0][2] - (P[11][2] + P[12][2]) / 2).normalize(); }
  /** 그쪽을 쳐다본다. k 0~1, max 는 고개를 돌릴 수 있는 한계(라디안) */
  look(target, k = 1, max = 1.05) {
    if (k <= 0) return this;
    const P = this.pose;
    this._local(target, T); T.x -= (P[9][0] + P[10][0]) / 2; T.y -= (P[9][1] + P[10][1]) / 2; T.z -= (P[9][2] + P[10][2]) / 2; T.normalize();
    Q.setFromUnitVectors(this._face(F0), T);
    const ang = 2 * Math.acos(Math.min(1, Math.abs(Q.w)));
    Q2.identity().slerp(Q, Math.min(1, max / (ang || 1e-6)) * k);
    return this._head(Q2);
  }
  /** 끄덕임(+면 숙인다) · 갸웃(+면 폰 쪽 어깨로) */
  nod(a) { if (!a) return this; this._face(F0); Q.setFromUnitVectors(F0, F1.copy(F0).addScaledVector(DOWN, a).normalize()); return this._head(Q); }
  tilt(a) {
    if (!a) return this; const P = this.pose;
    F0.set((P[9][0] + P[10][0]) / 2 - P[1][0], (P[9][1] + P[10][1]) / 2 - P[1][1], (P[9][2] + P[10][2]) / 2 - P[1][2]).normalize();
    F1.set(P[10][0] - P[9][0], P[10][1] - P[9][1], P[10][2] - P[9][2]).normalize();
    Q.setFromUnitVectors(F0, O.copy(F0).addScaledVector(F1, a).normalize()); return this._head(Q);
  }
  apply() { this.actor.setPose(this.pose); return this; }
  /** 손끝(가운데 손가락 끝)의 월드 좌표 */
  tip(side, out = new THREE.Vector3()) { return this.actor.jointWorld(ARMS[side].hand + 12, out); }
}

/** 두 손을 들어 흔드는 수어 박수. t 는 시간(초), k 는 손을 든 정도 */
export function clap(guide, t, k) {
  const w = Math.sin(t * 9) * .12;
  guide.reachLocal('r', [-.78 + w, -.72, -.55], k).reachLocal('l', [.78 - w, -.72, -.55], k);
  return guide;
}
