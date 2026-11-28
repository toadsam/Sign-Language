import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint, inkify, COLOR, easeOut } from './util.js';

/**
 * 무대 가운데의 큰 폰. 화면에는 실제 앱을 찍은 그림(screens/*.webp)이 들어간다.
 *  show(a, b, k)        그림 a 위에 b 를 k(0~1)만큼 겹쳐 보여 준다 (화면이 바뀌는 순간)
 *  patch(id, rect, 그리기, key)   움직여야 하는 곳만 그 위에 덧그린다 (입력칸 글자, 낱말 줄, 점수 …). key 가 바뀔 때만 다시 그린다
 *  press(rect, k)       누른 자리에 번지는 동그라미 (k 0→1)
 *  seat(rect, actor)    액자 안에 진짜 3D 캐릭터를 앉힌다
 * 좌표는 모두 앱 화면의 px (폭 375 × 높이 812). screens.json 의 rects 를 그대로 쓴다.
 */
export const PW = 1.66, PH = 3.6, SX = 375, SY = 812;
const RES = 3;

export class Phone {
  constructor(data) {
    this.screens = data.screens; this.tex = data.tex;
    this.group = new THREE.Group();
    this.paintU = { value: 1 };
    const body = new THREE.Mesh(new RoundedBoxGeometry(PW + .2, PH + .2, .14, 4, .1), paint(0xFFFDF6, { paint: this.paintU }));
    body.castShadow = true; body.position.z = -.075; this.group.add(body); inkify(body);
    this.body = body;
    for (const [x, r] of [[-.5, .22], [.52, -.18]]) {      // 종이를 붙인 테이프
      const t = new THREE.Mesh(new THREE.PlaneGeometry(.44, .15), new THREE.MeshBasicMaterial({ color: 0xFFE08A, transparent: true, opacity: .92, depthWrite: false }));
      t.position.set(x, PH / 2 + .09, .004); t.rotation.z = r; t.renderOrder = 4; this.group.add(t);
    }
    const geo = new THREE.PlaneGeometry(PW, PH);
    const mk = (z, order) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.position.z = z; m.renderOrder = order; this.group.add(m); return m; };
    this.a = mk(.001, 1); this.b = mk(.002, 2);
    this.layer = new THREE.Group(); this.layer.position.z = .003; this.group.add(this.layer);
    this.patches = new Map();
    const ring = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 40), new THREE.MeshBasicMaterial({ color: COLOR.coral, transparent: true, depthWrite: false }));
    const dot = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), new THREE.MeshBasicMaterial({ color: COLOR.coral, transparent: true, depthWrite: false }));
    this.ring = new THREE.Group(); this.ring.add(ring, dot); this.ring.position.z = .02; this.ring.visible = false; ring.renderOrder = dot.renderOrder = 6;
    this.group.add(this.ring);
    this.seats = [];
    this._v = new THREE.Vector3();
  }

  rect(screen, key) { const r = this.screens[screen]?.rects?.[key]; if (!r) throw new Error(`화면 좌표가 없다: ${screen}.${key}`); return r; }
  /** 화면 px → 폰 안 좌표 */
  at(px, py, out = new THREE.Vector3()) { return out.set((px / SX - .5) * PW, (.5 - py / SY) * PH, 0); }
  center(r, out = new THREE.Vector3()) { return this.at(r[0] + r[2] / 2, r[1] + r[3] / 2, out); }
  /** rect 가운데의 월드 좌표 (가리키거나 물감을 튀길 자리) */
  world(r, out = new THREE.Vector3()) { this.group.updateWorldMatrix(true, false); this.center(r, out); out.z = .05; return this.group.localToWorld(out); }

  show(a, b = null, k = 0) {
    if (this.a.material.map !== this.tex[a]) { this.a.material.map = this.tex[a]; this.a.material.needsUpdate = true; }
    this.b.visible = !!b && k > 0;
    if (this.b.visible) { if (this.b.material.map !== this.tex[b]) { this.b.material.map = this.tex[b]; this.b.material.needsUpdate = true; } this.b.material.opacity = Math.min(1, k); }
  }

  patch(id, r, draw, key = '') {
    let p = this.patches.get(id);
    if (!p) {
      const c = document.createElement('canvas'); c.width = Math.ceil(r[2] * RES); c.height = Math.ceil(r[3] * RES);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r[2] / SX * PW, r[3] / SY * PH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
      this.center(r, m.position); m.position.z = .0005 * (this.patches.size + 1); m.renderOrder = 3;
      this.layer.add(m); p = { c, tex, m, key: null }; this.patches.set(id, p);
    }
    if (p.key !== key) {
      const g = p.c.getContext('2d'); g.setTransform(RES, 0, 0, RES, 0, 0); g.clearRect(0, 0, r[2], r[3]);
      draw(g, r[2], r[3]); p.tex.needsUpdate = true; p.key = key;
    }
    p.m.visible = true; return p.m;
  }
  hide(id) { const p = this.patches.get(id); if (p) p.m.visible = false; }

  press(r, k) {
    if (!(k > 0 && k < 1)) { this.ring.visible = false; return; }
    this.ring.visible = true; this.center(r, this.ring.position); this.ring.position.z = .02;
    const s = .05 + .2 * easeOut(k); this.ring.scale.setScalar(s);
    this.ring.children[0].material.opacity = (1 - k) * .9; this.ring.children[1].material.opacity = (1 - k) * .35;
  }

  /** 액자(rect) 안에 캐릭터를 세운다. 상체가 액자에 꽉 차게 줄인다 */
  seat(r, actor, { fit = 2.75, dy = .28, z = .16 } = {}) {
    const s = (r[3] / SY * PH) / fit;
    this.center(r, actor.group.position); actor.group.position.y += dy * s; actor.group.position.z = z;
    actor.group.scale.setScalar(s); this.group.add(actor.group); this.seats.push(actor.group);
    return s;
  }

  /** 장면이 바뀔 때: 덧그린 것과 앉힌 캐릭터를 치운다 */
  reset() {
    for (const p of this.patches.values()) { this.layer.remove(p.m); p.tex.dispose(); p.m.geometry.dispose(); p.m.material.dispose(); }
    this.patches.clear();
    for (const g of this.seats) this.group.remove(g);
    this.seats = []; this.ring.visible = false; this.b.visible = false;
    this.group.position.set(0, 0, 0); this.group.rotation.set(0, 0, 0); this.group.scale.setScalar(1); this.group.visible = true; this.paintU.value = 1;
  }
}

/* ── 덧그릴 때 쓰는 2D 도우미 (앱과 같은 색 · 글꼴) ── */
export const UI = { paper: '#FBF5E6', card: '#FFFDF6', ink: '#2E2620', soft: '#6B5D4F', faint: '#8F826F', yellow: '#FFC83D', yellowSoft: '#FFE08A', coral: '#F2937A', sky: '#A9CFEA', mint: '#7CC6A4', mintSoft: '#E6F5EC', coralSoft: '#FDEAE4', frame: '#F3EADB',
  story: '"Gowun Batang", serif', body: '"Gowun Dodum", sans-serif' };
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function text(g, s, x, y, { size = 15, font = UI.body, color = UI.ink, weight = 400, align = 'left', base = 'alphabetic' } = {}) {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = base; g.fillText(s, x, y);
}
/** 너비에 맞춰 줄을 나눠 쓴다. 쓴 줄 수를 돌려준다 */
export function wrap(g, s, x, y, w, lh, opt = {}) {
  g.font = `${opt.weight || 400} ${opt.size || 15}px ${opt.font || UI.body}`;
  const words = s.split(' '); let line = '', n = 0;
  for (const word of words) {
    const t = line ? line + ' ' + word : word;
    if (g.measureText(t).width > w && line) { text(g, line, x, y + n * lh, opt); n++; line = word; } else line = t;
  }
  if (line) { text(g, line, x, y + n * lh, opt); n++; }
  return n;
}
