import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint, inkify, inkMaterial, makeLabel, blotTexture, COLOR, FONT, hex } from './util.js';

/** 화면 뒤 골목의 소품: 가게, 쪽지, 길, 끈. 가게는 처음엔 연필 스케치(paint 0)이고 설명이 끝나면 칠해진다(paint 1). */
export const FLOOR = -1.9;

/** 골목의 가게 자리 (x). 장면 3 ~ 5 · 9 · 10 이 같은 자리를 쓴다 */
export const SHOPS = {
  translate: { x: -6.6, name: '번역 가게', sub: '문장 → 수어 순서', owner: '박지헌', color: COLOR.sky, roof: 0x7FB3D9 },
  dictate: { x: -2.2, name: '받아쓰기 가게', sub: '낱말 → 동작 글자', owner: '박지헌', color: COLOR.coral, roof: 0xD9765C },
  typecase: { x: 2.2, name: '활자 가게', sub: '동작 글자 → 몸짓', owner: '정재훈', color: COLOR.yellow, roof: 0xE9A04F },
  reader: { x: 6.6, name: '읽는 집', sub: '몸짓 → 단어', owner: '류승현', color: COLOR.mint, roof: 0x5FA98A },
};

export function label(text, o = {}) { return makeLabel(text, { font: `700 60px ${FONT.story}`, scale: .34, ...o }); }
/** 테이프로 붙인 쪽지 (먹선 테두리 + 옅은 물감) */
export function note(text, { wash = '#FFE08A', scale = .36, ...o } = {}) { return makeLabel(text, { font: `700 60px ${FONT.story}`, scale, wash, line: true, ...o }); }
/** 「아직」 테이프 */
export function yetTape(text = '아직', scale = .3) {
  const s = makeLabel(text, { font: `700 60px ${FONT.story}`, scale, wash: '#FFC83D', seed: 9 });
  s.material.rotation = -.14; return s;
}

export function makeShop({ name, sub, owner, color, roof, x = 0, z = 0, w = 2.7, h = 1.9, d = 2.0, knob = false }) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const u = { value: 0 };
  const body = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, .1), paint(color, { paint: u }));
  body.position.y = FLOOR + h / 2; body.castShadow = body.receiveShadow = true;
  const rf = new THREE.Mesh(new THREE.ConeGeometry((w + .5) / Math.SQRT2, 1.05, 4), paint(roof, { paint: u }));
  rf.rotation.y = Math.PI / 4; rf.scale.z = 1; rf.position.y = FLOOR + h + .5; rf.castShadow = true;
  const roofWrap = new THREE.Group(); roofWrap.add(rf); roofWrap.scale.z = (d + .5) / (w + .5);
  const door = new THREE.Mesh(new RoundedBoxGeometry(.62, 1.02, .08, 2, .06), paint(0x8A6A4F, { paint: u }));
  door.position.set(0, FLOOR + .51, d / 2 + .02);
  const win = [-.82, .82].map(wx => { const m = new THREE.Mesh(new RoundedBoxGeometry(.5, .5, .06, 2, .05), paint(0xFFF3C4, { paint: u })); m.position.set(wx, FLOOR + 1.1, d / 2 + .02); return m; });
  g.add(body, roofWrap, door, ...win);
  inkify(body); inkify(rf); inkify(door, inkMaterial({ px: .7 })); for (const m of win) inkify(m, inkMaterial({ px: .6 }));
  const sign = note(name, { wash: hex(color), scale: .4 }); sign.position.set(0, FLOOR + h + 1.5, 0);
  const subL = label(sub, { font: `400 52px ${FONT.body}`, color: '#6B5D4F', scale: .22 }); subL.position.set(0, FLOOR + h + 1.12, .1);
  const who = note('맡은 사람 · ' + owner, { wash: '#FFFDF6', scale: .22 }); who.position.set(w / 2 - .2, FLOOR + .28, d / 2 + .55);
  g.add(sign, subL, who);
  const shop = { group: g, paint: u, sign, who, x, z, door: new THREE.Vector3(x, FLOOR + .6, z + d / 2 + .15), front: new THREE.Vector3(x, FLOOR + .6, z + d / 2 + 1.2), top: new THREE.Vector3(x, FLOOR + h + 1.5, z) };
  if (knob) {      // 산호색 손잡이 = 눌러서 들어갈 수 있는 곳
    const k = new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14), paint(COLOR.coral));
    k.position.set(.2, FLOOR + .52, d / 2 + .1); inkify(k, inkMaterial({ px: .7 }));
    k.userData.hover = on => k.scale.setScalar(on ? 1.5 : 1);
    g.add(k); shop.knob = k;
  }
  return shop;
}

/** 골목 바닥: 길게 번진 물감 */
export function makeStreet(x0 = -11, x1 = 11, z = 1.4) {
  const g = new THREE.Group();
  const tex = blotTexture(['#F3EADB', '#EADCC0', '#F6E9C9'], { seed: 83 });
  const n = Math.ceil((x1 - x0) / 5);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 5.2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .85 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = i * 1.3; m.position.set(x0 + (i + .5) * (x1 - x0) / n, FLOOR - .004, z); m.renderOrder = 1; g.add(m);
  }
  return g;
}

/** a 에서 b 로 위로 휘어 날아가는 길 위의 점 (k 0~1) */
const _m = new THREE.Vector3();
export function arc(out, a, b, k, lift = 1) {
  _m.copy(a).lerp(b, .5); _m.y += lift;
  const u = 1 - k;
  return out.set(a.x * u * u + 2 * _m.x * u * k + b.x * k * k, a.y * u * u + 2 * _m.y * u * k + b.y * k * k, a.z * u * u + 2 * _m.z * u * k + b.z * k * k);
}

/** 가게 사이에 거는 끈. grow(p) 로 a 쪽에서 b 쪽으로 자란다 */
export function makeRibbon(a, b, color, lift = 2) {
  const mid = a.clone().lerp(b, .5); mid.y += lift;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  const geo = new THREE.TubeGeometry(curve, 48, .045, 8, false);
  const m = new THREE.Mesh(geo, paint(color)); m.castShadow = true;
  const total = geo.index.count;
  return { mesh: m, mid: curve.getPoint(.5), grow(p) { geo.setDrawRange(0, Math.floor(total * Math.min(1, Math.max(0, p)) / 48) * 48); } };
}

/** 55점 자세를 2D 로 그린다 (필름 칸, 점 그림). x · y 만 쓴다 */
const BODY = [[1, 8], [2, 5], [2, 3], [3, 4], [5, 6], [6, 7]];
const HP = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
export function drawPose(g, P, cx, cy, s, { color = '#2E2620', lw = 2, hands = true, dots = false, dotColor = '#F2937A' } = {}) {
  const X = j => cx + P[j][0] * s, Y = j => cy + P[j][1] * s;
  g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  for (const [a, b] of BODY) { g.moveTo(X(a), Y(a)); g.lineTo(X(b), Y(b)); }
  g.stroke();
  const hx = (X(9) + X(10)) / 2, hy = (Y(9) + Y(10)) / 2 + s * .12;
  g.beginPath(); g.arc(hx, hy, s * .34, 0, Math.PI * 2); g.stroke();
  if (hands) {
    g.lineWidth = Math.max(1, lw * .6); g.beginPath();
    for (const base of [13, 34]) for (let j = 1; j < 21; j++) { g.moveTo(X(base + HP[j]), Y(base + HP[j])); g.lineTo(X(base + j), Y(base + j)); }
    g.stroke();
  }
  if (dots) { g.fillStyle = dotColor; for (let j = 0; j < 55; j++) { if (j === 0 || (j >= 9 && j <= 12)) continue; g.beginPath(); g.arc(X(j), Y(j), Math.max(1.2, lw * .8), 0, Math.PI * 2); g.fill(); } }
}

/** 캔버스 한 장을 무대에 세우는 판 (필름, 표, 그림) */
export function board(w, h, pxPerUnit = 220) {
  const c = document.createElement('canvas'); c.width = Math.round(w * pxPerUnit); c.height = Math.round(h * pxPerUnit);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  mesh.renderOrder = 2;
  const g = c.getContext('2d');
  let key = null;
  /** redraw(key, 그리기(g, 폭px, 높이px)) — key 가 바뀔 때만 다시 그린다 */
  return { mesh, g, w, h, redraw(k, fn) { if (k === key) return; key = k; g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); tex.needsUpdate = true; } };
}
