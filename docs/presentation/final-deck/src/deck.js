import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Guide } from './guide.js';
import { smooth, span, easeOut, clamp, COLOR, FONT, paint, inkify, inkMaterial, washRect, washBlob, roughPath, roundRectPts, ellipsePts, rng, hex } from './util.js';
import { FLOOR, note, label, makeShop } from './kit.js';
import { Actor } from './skeleton.js';
import { UI, rr, text as utext } from './phone.js';

/**
 * 발표 장면들이 같이 쓰는 것.
 *  - frontSet / screenAt / taps / act : 폰과 안내 친구 (app-tour 의 common.js 를 가져와, 멈춰 있는 박자에서도 숨 쉬게 ctx.now 로 흔든다)
 *  - Diagram : 손그림 UML 판 (상자 · 액터 · 유스케이스 · 생명선 · 메시지 · 패키지 …). 항목마다 나타나는 시각(at)이 있다
 *  - village : 수어링고 마을 (1학기 건물 + 이번 학기 가게)
 */

/* ───────────── 폰과 안내 친구 ───────────── */
/** prev: 지난번에 만든 안내 친구 (장면을 다시 열 때 새로 만들지 않아 멈칫하지 않게) */
export function frontSet(ctx, { x = 0, guideX = -2.1, phoneX = .6, rot = -.1, gz = .9 } = {}, prev = null) {
  const { stage, phone, data } = ctx;
  phone.group.position.set(phoneX + x, -.02, 0); phone.group.rotation.y = rot;
  stage.root.add(phone.group);
  const guide = prev || makeGuide(ctx);
  guide.group.position.set(guideX + x, 0, gz); guide.group.rotation.y = .34;
  guide.home = guide.group.position.clone();
  stage.root.add(guide.group);
  stage.disc.position.set(guideX + x, 0, gz); stage.disc.scale.setScalar(.55);
  return guide;
}
export function makeGuide(ctx) { return new Guide(ctx.data.tour?.friend.frames[0] || ctx.data.real.frames[0]); }

export function screenAt(phone, t, list, fade = .6) {
  let i = 0; for (let k = 0; k < list.length; k++) if (t >= list[k][1]) i = k;
  const [name, at] = list[i];
  if (i > 0 && t < at + fade) phone.show(list[i - 1][0], name, smooth((t - at) / fade)); else phone.show(name);
  return name;
}

export function taps(ctx, t, list) {
  let active = null;
  for (const p of list) {
    if (t > p.at && t < p.at + .7) active = p;
    if (ctx.crossed(p.at)) { const w = ctx.phone.world(p.r); ctx.fx.bloom(w, p.color || COLOR.yellow, .55); ctx.fx.burst(w, 8, { speed: 1.1 }); }
  }
  ctx.phone.press(active ? active.r : null, active ? (t - active.at) / .7 : 0);
}

const _w = new THREE.Vector3(), _c = new THREE.Vector3(), _o = new THREE.Vector3();
const bell = (x, a, b, c) => smooth(span(x, a, b)) * (1 - smooth(span(x, b, c)));
/** 안내 친구의 연기 (app-tour act 와 같은 순서: 쳐다보기 → 기울이기 → 누르기 → 돌아보며 끄덕). 숨쉬기 · 손짓은 ctx.now 로 */
export function act(ctx, guide, t, { taps: tapList = [], points = [], talks = [], emotes = [], base } = {}) {
  const { phone, stage } = ctx, n = ctx.now;
  const target = p => p.w ? _w.copy(p.w) : phone.world(p.r, _w);
  guide.set(base);
  let busy = 0, step = 0, squash = 0, lean = 0, leanW = null;
  for (const p of tapList) {
    const d = t - p.at;
    const l = smooth(span(d, -.95, -.15)) * (1 - smooth(span(d, .3, 1))) + bell(d, -.14, .02, .3) * .7 - bell(d, -1.35, -1.05, -.75) * .55;
    if (Math.abs(l) > Math.abs(lean)) { lean = l; leanW = p; }
    step = Math.max(step, smooth(span(d, -1.05, -.3)) * (1 - smooth(span(d, .5, 1.3))));
    squash = Math.max(squash, bell(d, -.1, .04, .32));
    busy = Math.max(busy, smooth(span(d, -1.8, -1.3)) * (1 - smooth(span(d, 1.3, 2))));
  }
  for (const p of points) {
    const k = smooth(span(t, p.from, p.from + .8)) * (1 - smooth(span(t, p.to, p.to + .7)));
    if (k * .75 > Math.abs(lean)) { lean = k * .75; leanW = p; }
    step = Math.max(step, k * .6); busy = Math.max(busy, k);
  }
  if (leanW) guide.leanTo(target(leanW), lean);
  for (const p of tapList) {
    const d = t - p.at, k = easeOut(span(d, -.85, -.1)) * (1 - smooth(span(d, .28, .95)));
    if (k > 0) guide.reach(p.side || 'l', target(p), k, { len: .93 + .05 * bell(d, -.12, .02, .3) });
    const bal = bell(d, -1.3, -.8, .1) * .5;
    if (bal > 0) guide.reachLocal('r', [-.78, .62, -.2], bal);
  }
  for (const p of points) {
    const k = smooth(span(t, p.from, p.from + .8)) * (1 - smooth(span(t, p.to, p.to + .7)));
    if (k <= 0) continue;
    target(p); _w.x += Math.cos(n * 3.1) * .05 * k; _w.y += Math.sin(n * 3.1) * .05 * k;
    guide.reach(p.side || 'l', _w, k);
  }
  // 말하는 몸짓: 박자가 바뀐 뒤 잠깐 (talks = 박자 시각들)
  let talk = 0;
  for (const a of talks) talk = Math.max(talk, bell(t - a, 0, .5, 2.6));
  talk *= 1 - busy;
  if (talk > 0) guide.reachLocal('r', [-.62 + Math.sin(n * 4.2) * .1, .28 + Math.cos(n * 5.1) * .08, -.5], talk * .62);
  let cheer = 0, aww = 0, wave = 0, clapK = 0;
  for (const e of emotes) {
    const d = t - e.at;
    if (e.kind === 'cheer') { cheer = Math.max(cheer, bell(d, 0, .3, 1.5)); if (ctx.crossed(e.at + .12)) guide.actor.hop(); }
    else if (e.kind === 'aww') aww = Math.max(aww, bell(d, 0, .45, 2.2));
    else if (e.kind === 'wave') wave = Math.max(wave, e.hold ? smooth(span(d, 0, .5)) : bell(d, 0, .5, e.len || 2.4));
    else if (e.kind === 'clap') clapK = Math.max(clapK, smooth(span(d, 0, .5)));
  }
  if (cheer > 0) guide.reachLocal('r', [-.7, -1, -.3], cheer).reachLocal('l', [.7, -1, -.3], cheer);
  if (wave > 0) guide.reachLocal('r', [-.95 + Math.sin(n * 8) * .16, -.95, -.35], wave);
  if (clapK > 0) {      // 수어 박수: 두 손을 머리 위로 들고 흔든다
    const s = Math.sin(n * 9) * .12;
    guide.reachLocal('r', [-.55 + s, -1.05, -.25], clapK).reachLocal('l', [.55 - s, -1.05, -.25], clapK);
  }
  if (aww > 0) guide.leanTo(_o.copy(stage.camera.position), aww * .55, { twist: 0 });
  _c.copy(stage.camera.position);
  let lookCam = .35 + talk * .6 + cheer * .8 + wave * .6 + clapK * .6, nod = 0;
  for (const p of tapList) {
    const d = t - p.at;
    const see = smooth(span(d, -1.75, -1.25)) * (1 - smooth(span(d, .25, .7)));
    if (see > 0) guide.look(target(p), see, .6);
    const back = bell(d, .35, .85, 2);
    lookCam = Math.max(lookCam, back); nod += Math.sin(Math.max(0, d - .7) * 10) * .16 * bell(d, .6, .9, 1.6);
  }
  for (const p of points) {
    const k = smooth(span(t, p.from - .3, p.from + .4)) * (1 - smooth(span(t, p.to - .2, p.to + .5)));
    if (k > 0) guide.look(target(p), k * (.55 + .45 * Math.sin(n * .9 + 1) ** 2));
    lookCam = Math.max(lookCam * (1 - k), k * (.45 * Math.cos(n * .9 + 1) ** 2));
  }
  if (lookCam > 0) guide.look(_c, Math.min(1, lookCam));
  guide.nod(nod + talk * Math.sin(n * 6.3) * .05 + aww * .38).tilt(talk * Math.sin(n * 1.7) * .07 + Math.sin(n * .7) * .03);
  guide.apply();
  const home = guide.home;
  if (home) guide.group.position.set(home.x + .26 * step, Math.abs(Math.sin(step * Math.PI * 2)) * .045 + Math.sin(n * 1.5) * .012, home.z - .1 * step);
  guide.group.rotation.z = Math.sin(n * 1.3) * .012;
  guide.actor.body.scale.y *= 1 - .04 * squash - .05 * aww;
  return guide;
}

/* ───────────── 손그림 다이어그램 판 ───────────── */
export const INK = '#2E2620', SOFT = '#6B5D4F', FAINT = '#A39885';
export const TONE = {
  old: { fill: '#ECE6DA', ink: '#9A8F7E', text: '#7A6E5E' },     // 1학기부터 있던 것
  new: { fill: '#F6A88F', ink: '#2E2620', text: '#2E2620' },     // 이번 학기에 만든 것
  plain: { fill: '#FFFDF6', ink: '#2E2620', text: '#2E2620' },
  sky: { fill: '#A9CFEA', ink: '#2E2620', text: '#2E2620' },
  mint: { fill: '#9DD6BB', ink: '#2E2620', text: '#2E2620' },
  yellow: { fill: '#FFD86B', ink: '#2E2620', text: '#2E2620' },
};
const F = (w, s, fam = 'story') => `${w} ${s}px ${fam === 'story' ? FONT.story : FONT.body}`;

/** 떨리는 손그림 선 (열린 선) */
export function roughLine(g, pts, { color = INK, width = 3, seed = 3, jitter = 1.2, dash = null, upto = 1 } = {}) {
  const R = rng(seed);
  // 길이를 따라 upto 만큼만 그린다
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); L += d; }
  const stop = L * clamp(upto);
  g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = width;
  if (dash) g.setLineDash(dash);
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  let acc = 0, end = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], d = seg[i - 1];
    const n = Math.max(1, Math.round(d / 40));
    for (let k = 1; k <= n; k++) {
      const u = k / n, s = acc + d * u;
      if (s > stop) { const v = (stop - acc) / d; end = [ax + (bx - ax) * v, ay + (by - ay) * v]; g.lineTo(end[0], end[1]); g.stroke(); g.restore(); return { end, dir: [bx - ax, by - ay], done: false }; }
      const jx = k < n ? (R() - .5) * jitter * 2 : 0, jy = k < n ? (R() - .5) * jitter * 2 : 0;
      g.lineTo(ax + (bx - ax) * u + jx, ay + (by - ay) * u + jy);
    }
    acc += d; end = pts[i];
  }
  g.stroke(); g.restore();
  const a = pts[pts.length - 2], b = pts[pts.length - 1];
  return { end, dir: [b[0] - a[0], b[1] - a[1]], done: true };
}
function arrowHead(g, at, dir, { color = INK, size = 22, open = false, width = 3 } = {}) {
  const a = Math.atan2(dir[1], dir[0]);
  const p1 = [at[0] - Math.cos(a - .42) * size, at[1] - Math.sin(a - .42) * size], p2 = [at[0] - Math.cos(a + .42) * size, at[1] - Math.sin(a + .42) * size];
  g.save(); g.strokeStyle = color; g.fillStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(at[0], at[1]); g.lineTo(p2[0], p2[1]);
  if (open) g.stroke(); else { g.closePath(); g.fill(); }
  g.restore();
}
const TXT_SCALE = 1.15;      // 프로젝터에서 읽히게 판 위 글자를 키운다 (칸이 좁으면 maxW 로 줄어든다)
function txt(g, s, x, y, { size = 34, weight = 700, fam = 'story', color = INK, align = 'center', base = 'middle', maxW = 0, halo = '' } = {}) {
  size = Math.round(size * TXT_SCALE);
  g.font = F(weight, size, fam); g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
  if (maxW && g.measureText(s).width > maxW) { const k = maxW / g.measureText(s).width; g.font = F(weight, Math.floor(size * k), fam); }
  if (halo) { g.save(); g.strokeStyle = halo; g.lineWidth = size * .5; g.lineJoin = 'round'; g.strokeText(s, x, y); g.restore(); }   // 글자 둘레를 종이색으로 — 뒤로 지나가는 선(생명선 등)이 글자를 뚫지 않게
  g.fillText(s, x, y);
}
/** 「새로」 테이프 */
function newTape(g, x, y, s = 1, text = '이번 학기') {
  g.save(); g.translate(x, y); g.rotate(-.08); g.scale(s, s);
  g.font = F(700, 24); const w = g.measureText(text).width + 26;
  g.fillStyle = 'rgba(242,147,122,.95)'; g.fillRect(-w / 2, -17, w, 34);
  g.fillStyle = '#FFFDF6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 1);
  g.restore();
}

/** 항목 하나를 그린다 (선 종류는 upto 로 그리는 중) */
function drawItem(g, it, upto) {
  const T = TONE[it.tone || 'plain'];
  const seed = it.seed ?? ((it.x || 0) * 7 + (it.y || 0) * 3) | 0;
  switch (it.k) {
    case 'box': {
      const { x, y, w, h } = it;
      washRect(g, x - 4, y - 4, w + 8, h + 8, T.fill, { seed, alpha: .085, layers: 20, vari: .12 });
      roughPath(g, roundRectPts(x, y, w, h, Math.min(18, h / 4)), { color: T.ink, width: it.bold ? 4.4 : 3, seed: seed + 1, jitter: 1.1 });
      let cy = y + (it.lines?.length ? 40 : h / 2);
      if (it.stereo) { txt(g, '«' + it.stereo + '»', x + w / 2, y + 26, { size: 22, weight: 400, fam: 'body', color: T.text }); cy += 18; }
      txt(g, it.title, x + w / 2, cy, { size: it.size || 32, color: T.text, maxW: w - 24 });
      if (it.lines?.length) {
        const ly = cy + 30;
        roughLine(g, [[x + 8, ly - 8], [x + w - 8, ly - 8]], { color: T.ink, width: 2, seed: seed + 2 });
        it.lines.forEach((l, i) => txt(g, l, x + 18, ly + 22 + i * (it.lh || 34), { size: it.lsize || 25, weight: 400, fam: 'body', color: T.text, align: 'left', maxW: w - 30 }));
      }
      if (it.tone === 'new' && !it.noTape) newTape(g, x + w - 40, y - 6, .9, it.tape || '이번 학기');
      break;
    }
    case 'actor': {
      const { x, y } = it, c = T.ink;
      g.save(); g.strokeStyle = c; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y - 70, 22, 0, Math.PI * 2); g.stroke();
      roughLine(g, [[x, y - 48], [x, y + 10]], { color: c, width: 4, seed });
      roughLine(g, [[x - 36, y - 26], [x + 36, y - 26]], { color: c, width: 4, seed: seed + 1 });
      roughLine(g, [[x, y + 10], [x - 28, y + 58]], { color: c, width: 4, seed: seed + 2 });
      roughLine(g, [[x, y + 10], [x + 28, y + 58]], { color: c, width: 4, seed: seed + 3 });
      g.restore();
      txt(g, it.name, x, y + 92, { size: 30, color: T.text });
      if (it.sub) txt(g, it.sub, x, y + 126, { size: 22, weight: 400, fam: 'body', color: SOFT });
      break;
    }
    case 'uc': {
      const { x, y, rx, ry } = it;
      washBlob(g, x, y, rx + 6, ry + 6, T.fill, { seed, alpha: .085, layers: 18, vari: .1 });
      roughPath(g, ellipsePts(x, y, rx, ry, 40), { color: T.ink, width: 3, seed: seed + 1, jitter: 1 });
      const lines = it.text.split('\n');
      lines.forEach((l, i) => txt(g, l, x, y + (i - (lines.length - 1) / 2) * 34, { size: it.size || 29, color: T.text, maxW: rx * 1.8 }));
      if (it.tone === 'new' && !it.noTape) newTape(g, x + rx * .62, y - ry - 4, .8);
      break;
    }
    case 'pkg': {
      const { x, y, w, h } = it;
      g.save(); g.globalAlpha = .5; washRect(g, x, y, w, h, T.fill, { seed, alpha: .04, layers: 14, vari: .06 }); g.restore();
      roughPath(g, [[x, y], [x + 260, y], [x + 260, y - 46], [x, y - 46]], { color: T.ink, width: 3, seed: seed + 3 });
      roughPath(g, roundRectPts(x, y, w, h, 10), { color: T.ink, width: 3, seed: seed + 1 });
      txt(g, it.title, x + 14, y - 22, { size: 27, align: 'left', color: T.text, maxW: 240 });
      if (it.sub) txt(g, it.sub, x + w - 16, y - 22, { size: 22, weight: 400, fam: 'body', align: 'right', color: SOFT });
      break;
    }
    case 'boundary': {
      const { x, y, w, h } = it;
      roughPath(g, roundRectPts(x, y, w, h, 24), { color: INK, width: 3.4, seed });
      txt(g, it.title, x + w / 2, y + 40, { size: 34 });
      break;
    }
    case 'lifehead': {
      const { x, y, w = 250, name } = it, h = 82;
      washRect(g, x - w / 2, y, w, h, T.fill, { seed, alpha: .085, layers: 18, vari: .1 });
      roughPath(g, roundRectPts(x - w / 2, y, w, h, 14), { color: T.ink, width: 3, seed: seed + 1 });
      txt(g, name, x, y + (it.sub ? 30 : h / 2), { size: 28, color: T.text, maxW: w - 16 });
      if (it.sub) txt(g, it.sub, x, y + 60, { size: 20, weight: 400, fam: 'body', color: SOFT, maxW: w - 16 });
      if (it.tone === 'new' && !it.noTape) newTape(g, x + w / 2 - 34, y - 4, .75);
      break;
    }
    case 'barlabel': {
      const h = it.h || 40;
      txt(g, it.label, it.x - 20, it.y + h / 2, { size: it.lsize || 27, align: 'right', color: INK, weight: 700 });
      roughLine(g, [[it.x, it.y + h + 6], [it.x + it.w, it.y + h + 6]], { color: FAINT, width: 2, dash: [8, 8], seed });
      if (it.sub) txt(g, it.sub, it.x - 20, it.y + h / 2 + 30, { size: 19, weight: 400, fam: 'body', align: 'right', color: SOFT });
      break;
    }
    case 'life': {
      const { x, y, w = 250, name } = it, h = 82;
      washRect(g, x - w / 2, y, w, h, T.fill, { seed, alpha: .085, layers: 18, vari: .1 });
      roughPath(g, roundRectPts(x - w / 2, y, w, h, 14), { color: T.ink, width: 3, seed: seed + 1 });
      txt(g, name, x, y + (it.sub ? 30 : h / 2), { size: 28, color: T.text, maxW: w - 16 });
      if (it.sub) txt(g, it.sub, x, y + 60, { size: 20, weight: 400, fam: 'body', color: SOFT, maxW: w - 16 });
      roughLine(g, [[x, y + h + 4], [x, it.y1]], { color: T.ink, width: 2.4, seed: seed + 2, dash: [12, 12], upto });
      if (it.tone === 'new' && !it.noTape) newTape(g, x + w / 2 - 34, y - 4, .75);
      break;
    }
    case 'line': {
      const c = it.color || (it.tone === 'new' ? '#C9573A' : it.tone === 'old' ? FAINT : INK);
      const r = roughLine(g, it.pts, { color: c, width: it.width || 3, seed, dash: it.dash || null, upto });
      if (r.done && it.arrow) arrowHead(g, r.end, r.dir, { color: c, open: !!it.open });
      if (r.done && it.arrow === 'both') arrowHead(g, it.pts[0], [it.pts[0][0] - it.pts[1][0], it.pts[0][1] - it.pts[1][1]], { color: c, open: !!it.open });
      if (it.label && upto > .6) {
        const [lx, ly] = it.labelAt || [(it.pts[0][0] + it.pts[it.pts.length - 1][0]) / 2, (it.pts[0][1] + it.pts[it.pts.length - 1][1]) / 2 - 22];
        g.save(); g.globalAlpha *= smooth((upto - .6) / .4);
        g.font = F(400, it.lsize || 23, 'body'); const tw = g.measureText(it.label).width;
        g.fillStyle = 'rgba(255,253,246,.92)'; g.fillRect(lx - tw / 2 - 8, ly - 17, tw + 16, 34);
        txt(g, it.label, lx, ly, { size: it.lsize || 23, weight: 400, fam: 'body', color: c === FAINT ? SOFT : c });
        g.restore();
      }
      break;
    }
    case 'msg': {      // 시퀀스 메시지: y 에서 x0 → x1. self: 자기 자신에게
      const c = it.tone === 'new' ? '#C9573A' : it.tone === 'old' ? FAINT : INK;
      const pts = it.self ? [[it.x0, it.y], [it.x0 + 90, it.y], [it.x0 + 90, it.y + 46], [it.x0 + 6, it.y + 46]] : [[it.x0, it.y], [it.x1, it.y]];
      const r = roughLine(g, pts, { color: c, width: 3, seed, dash: it.reply ? [14, 10] : null, upto, jitter: .6 });
      if (r.done) arrowHead(g, r.end, r.dir, { color: c, open: !!it.reply });
      if (upto > .3) {
        g.save(); g.globalAlpha *= smooth((upto - .3) / .5);
        const lx = it.self ? it.x0 + 104 : (it.x0 + it.x1) / 2;
        txt(g, (it.n ? it.n + '. ' : '') + it.text, lx, it.y - 22, { size: it.size || 24, weight: it.reply ? 400 : 700, fam: it.reply ? 'body' : 'story', color: c, align: it.self ? 'left' : 'center', halo: '#FDFBF4' });
        g.restore();
      }
      break;
    }
    case 'frame': {      // alt / opt 상자
      const { x, y, w, h } = it;
      roughPath(g, roundRectPts(x, y, w, h, 8), { color: '#C9573A', width: 3, seed });
      g.fillStyle = 'rgba(253,234,228,.9)'; g.fillRect(x + 2, y + 2, 92, 40);
      txt(g, it.title, x + 46, y + 23, { size: 26, color: '#C9573A' });
      for (const gd of it.guards || []) {
        if (gd.line) roughLine(g, [[x, gd.y - 26], [x + w, gd.y - 26]], { color: '#C9573A', width: 2.2, dash: [12, 10], seed: seed + gd.y });
        txt(g, gd.text, x + 110, gd.y, { size: 24, weight: 700, color: '#C9573A', align: 'left', halo: '#FDFBF4' });
      }
      break;
    }
    case 'tag': {      // 계약 번호표
      const { x, y } = it;
      washBlob(g, x, y, 30, 30, '#FFC83D', { seed, alpha: .12, layers: 14 });
      roughPath(g, ellipsePts(x, y, 26, 26, 24), { color: INK, width: 3, seed: seed + 1 });
      txt(g, it.text, x, y + 1, { size: 30 });
      if (it.sub) txt(g, it.sub, x, y + 50, { size: 21, weight: 400, fam: 'body', color: SOFT, halo: '#FDFBF4' });
      break;
    }
    case 'note': {      // 접힌 쪽지
      const { x, y, w, h } = it;
      washRect(g, x, y, w, h, it.fill || '#FFF3C4', { seed, alpha: .09, layers: 18, vari: .08 });
      roughPath(g, [[x, y], [x + w - 34, y], [x + w, y + 34], [x + w, y + h], [x, y + h]], { color: INK, width: 3, seed: seed + 1 });
      roughLine(g, [[x + w - 34, y], [x + w - 34, y + 34], [x + w, y + 34]], { color: INK, width: 2, seed: seed + 2 });
      let yy = y + 44;
      if (it.title) { txt(g, it.title, x + 22, yy, { size: 30, align: 'left', color: it.titleColor || INK }); yy += 46; }
      for (const l of it.lines || []) { const big = l.startsWith('!'); txt(g, big ? l.slice(1) : l, x + 22, yy, { size: big ? 30 : (it.lsize || 25), weight: big ? 700 : 400, fam: big ? 'story' : 'body', align: 'left', color: big ? '#C9573A' : INK, maxW: w - 40 }); yy += it.lh || 38; }
      break;
    }
    case 'text': txt(g, it.text, it.x, it.y, { size: it.size || 34, weight: it.weight ?? 700, fam: it.fam || 'story', color: it.color || INK, align: it.align || 'center', maxW: it.maxW || 0 }); break;
    case 'img': {
      const { x, y, w, h } = it;
      if (it.img) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 16); g.clip(); g.drawImage(it.img, x, y, w, h); g.restore(); }
      roughPath(g, roundRectPts(x - 3, y - 3, w + 6, h + 6, 18), { color: it.tone === 'new' ? '#C9573A' : it.tone === 'old' ? FAINT : INK, width: it.tone === 'new' ? 5 : 3, seed });
      if (it.caption) txt(g, it.caption, x + w / 2, y + h + 34, { size: it.csize || 27, color: it.tone === 'old' ? SOFT : INK });
      if (it.tone === 'new' && !it.noTape) newTape(g, x + w - 30, y - 4, .8, it.tape || '이번 학기');
      break;
    }
    case 'stamp': {
      g.save(); g.translate(it.x, it.y); g.rotate(it.rot ?? -.12);
      const c = it.color || '#2E8A5F';
      g.font = F(700, it.size || 30); const w = g.measureText(it.text).width + 30, h = (it.size || 30) * 1.6;
      g.strokeStyle = c; g.lineWidth = 4; g.globalAlpha *= .9;
      roughPath(g, roundRectPts(-w / 2, -h / 2, w, h, 10), { color: c, width: 4, seed });
      g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.text, 0, 2);
      g.restore();
      break;
    }
    case 'bar': {      // 가로 막대 하나: label, v(0~100), x,y,w
      const { x, y, w } = it, h = it.h || 40, v = clamp(it.v / (it.max || 100)) * upto;
      txt(g, it.label, x - 20, y + h / 2, { size: it.lsize || 27, align: 'right', color: INK, weight: 700 });
      roughLine(g, [[x, y + h + 6], [x + w, y + h + 6]], { color: FAINT, width: 2, dash: [8, 8], seed });
      if (v > 0) washRect(g, x, y, Math.max(8, w * v), h, it.color || '#FFC83D', { seed: seed + 1, alpha: .12, layers: 14, vari: .06 });
      if (upto > .2) txt(g, it.vtext || (it.v.toFixed(1) + '%'), x + w * v + 14, y + h / 2, { size: 30, align: 'left', color: it.vcolor || INK });
      if (it.sub) txt(g, it.sub, x - 20, y + h / 2 + 30, { size: 19, weight: 400, fam: 'body', align: 'right', color: SOFT });
      break;
    }
  }
}

/**
 * 판 하나. items 는 { k, at, ... }.
 * 항목마다 자기 영역만 한 작은 그림을 처음 한 번만 그리고, 판 위의 조각(평면)으로 세운다.
 * 움직일 때는 조각의 투명도 · 크기만 바꾼다. 선은 '선분 조각'으로 나눠 길이 방향으로 잘라 보이며 그려지는 것처럼 보인다.
 * 매 순간 큰 캔버스를 다시 그려 올리던 방식은 렉이 심해서 바꿨다 (11/29).
 */
const segColor = it => it.color || (it.tone === 'new' ? '#C9573A' : it.tone === 'old' ? FAINT : INK);
export class Diagram {
  static all = [];
  constructor(w, h, items, { ppu = 300, paper = true, title = '', tape = true } = {}) {
    this.W = Math.round(w * ppu); this.H = Math.round(h * ppu); this.items = items;
    this.w = w; this.h = h; this.ppu = ppu; this.title = title;
    this.group = new THREE.Group();
    this.layer = new THREE.Group(); this.group.add(this.layer);
    if (paper) {
      const back = new THREE.Mesh(new RoundedBoxGeometry(w + .18, h + .18, .06, 2, .05), paint(0xFFFDF6)); back.position.z = -.05; back.castShadow = true; inkify(back, inkMaterial({ px: .8 }));
      this.group.add(back);
      if (tape) for (const [tx, r] of [[-w * .4, .1], [w * .4, -.08]]) {
        const t = new THREE.Mesh(new THREE.PlaneGeometry(.7, .22), new THREE.MeshBasicMaterial({ color: 0xFFE08A, transparent: true, opacity: .9, depthWrite: false }));
        t.position.set(tx, h / 2 + .06, .01); t.rotation.z = r; t.renderOrder = 4; this.group.add(t);
      }
    }
    this.parts = []; this.built = 0; this.order = 0;
    this.dots = []; this._dot = [];
    Diagram.all.push(this);
  }
  /** 조각을 지금 다 만든다 (불러오는 화면에서 미리 준비할 때) */
  buildAll() { while (this.built < this.items.length) this._build(this.items[this.built++]); }
  world(px, py, out = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, false);
    out.set(px / this.ppu - this.w / 2, this.h / 2 - py / this.ppu, .05);
    return this.group.localToWorld(out);
  }
  frame(x, y, w, h, { fill = .82, aspect = 16 / 9, tilt = [0, 0], down = .07 } = {}) {
    const c = this.world(x + w / 2, y + h / 2);
    const hw = w / this.ppu / 2, hh = h / this.ppu / 2;
    const half = Math.tan(THREE.MathUtils.degToRad(16));
    const d = Math.max(hh / half, hw / (half * aspect)) / fill;
    const up = down * 2 * d * half;
    return { pos: [c.x + tilt[0], c.y + up + tilt[1], c.z + d], tgt: [c.x, c.y + up, c.z] };
  }
  _local(px, py, out) { return out.set(px / this.ppu - this.w / 2, this.h / 2 - py / this.ppu, 0); }
  /** 캔버스 한 장을 조각으로. (ox, oy) = 조각 원점의 판 px, ax = 원점이 캔버스 가로의 어디(0 왼쪽 · .5 가운데) */
  _mesh(c, ox, oy, { ax = .5, rot = 0 } = {}) {
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    Diagram.renderer?.initTexture(tex);      // 처음 보이는 순간이 아니라 지금 GPU 에 올린다 (보이는 순간 올리면 멈칫한다)
    const geo = new THREE.PlaneGeometry(c.width / this.ppu, c.height / this.ppu);
    geo.translate((.5 - ax) * c.width / this.ppu, 0, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    this._local(ox, oy, m.position); m.position.z = .002 + this.order * .0004; m.rotation.z = rot;
    m.renderOrder = 5 + this.order++; m.visible = false; this.layer.add(m);
    return m;
  }
  /** 항목의 영역만 한 캔버스에 그린 정적 조각 */
  _static(it, at, dur) {
    const [x, y, w, h] = this._bbox(it);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.translate(-x, -y); drawItem(g, it, 1);
    const m = this._mesh(c, x + w / 2, y + h / 2);
    this.parts.push({ m, at, dur, kind: 'fade', until: it.until });
  }
  /** 선분 하나: 가로로 눕혀 그리고 돌려 세운다. 길이 방향으로 잘라 보이며 자란다 */
  _seg(a, b, at, dur, o) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.max(1, Math.hypot(dx, dy)), pad = 30, H = 64;
    const c = document.createElement('canvas'); c.width = Math.ceil(L + pad * 2); c.height = H;
    const g = c.getContext('2d');
    roughLine(g, [[pad, H / 2], [pad + L, H / 2]], { color: o.color, width: o.width || 3, seed: o.seed, dash: o.dash || null, jitter: .8 });
    if (o.head) arrowHead(g, [pad + L, H / 2], [1, 0], { color: o.color, open: !!o.open });
    if (o.tail) arrowHead(g, [pad, H / 2], [-1, 0], { color: o.color, open: !!o.open });
    const ang = Math.atan2(dy, dx);
    const m = this._mesh(c, a[0] - Math.cos(ang) * pad, a[1] - Math.sin(ang) * pad, { ax: 0, rot: -ang });
    this.parts.push({ m, at, dur, kind: 'grow', W: c.width, pad, L, until: o.until });
  }
  /** 글자 쪽지 (선 이름표, 메시지 글) */
  _label(text, x, y, at, { size = 23, weight = 400, fam = 'body', color = INK, align = 'center', bg = true, until } = {}) {
    const mg = document.createElement('canvas').getContext('2d'); mg.font = F(weight, Math.round(size * TXT_SCALE), fam);
    const tw = Math.ceil(mg.measureText(text).width) + 24, th = Math.ceil(size * TXT_SCALE * 1.7);
    const c = document.createElement('canvas'); c.width = tw; c.height = th; const g = c.getContext('2d');
    if (bg) { g.fillStyle = 'rgba(255,253,246,.92)'; g.fillRect(0, 0, tw, th); }
    txt(g, text, tw / 2, th / 2, { size, weight, fam, color });
    const m = this._mesh(c, x, y, { ax: align === 'left' ? 0 : .5 });
    this.parts.push({ m, at, dur: .4, kind: 'fade', until });
  }
  _build(it) {
    const at = it.at ?? 0, dur = it.dur || .5;
    const seed = it.seed ?? ((it.x || 0) * 7 + (it.y || 0) * 3 + (it.pts ? it.pts[0][0] * 5 + it.pts[0][1] : 0) + (it.x0 || 0)) | 0;
    if (it.k === 'line') {
      const col = segColor(it), P = it.pts, n = P.length - 1;
      let total = 0; const ls = [];
      for (let i = 0; i < n; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); ls.push(l); total += l; }
      let acc = 0;
      for (let i = 0; i < n; i++) {
        const s0 = at + dur * acc / total, d0 = dur * ls[i] / total; acc += ls[i];
        this._seg(P[i], P[i + 1], s0, Math.max(.05, d0), { color: col, width: it.width, seed: seed + i, dash: it.dash, head: i === n - 1 && !!it.arrow, tail: i === 0 && it.arrow === 'both', open: it.open, until: it.until });
      }
      if (it.label) { const [lx, ly] = it.labelAt || [(P[0][0] + P[n][0]) / 2, (P[0][1] + P[n][1]) / 2 - 22]; this._label(it.label, lx, ly, at + dur * .6, { size: it.lsize || 23, color: col === FAINT ? SOFT : col, until: it.until }); }
      return;
    }
    if (it.k === 'msg' && !it.self) {
      const col = segColor(it);
      this._seg([it.x0, it.y], [it.x1, it.y], at, dur, { color: col, seed, dash: it.reply ? [14, 10] : null, head: true, open: !!it.reply });
      this._label((it.n ? it.n + '. ' : '') + it.text, (it.x0 + it.x1) / 2, it.y - 24, at + dur * .3, { size: it.size || 24, weight: it.reply ? 400 : 700, fam: it.reply ? 'body' : 'story', color: col });   // 종이색 바탕을 깔아 생명선이 글자를 뚫지 않게 (bg 기본값)
      this.dots.push({ it, at, dur });
      return;
    }
    if (it.k === 'life') {
      this._static({ ...it, k: 'lifehead' }, at, dur);
      this._seg([it.x, it.y + 88], [it.x, it.y1], at + dur * .4, dur * 1.4, { color: TONE[it.tone || 'plain'].ink, width: 2.4, seed: seed + 2, dash: [12, 12] });
      return;
    }
    if (it.k === 'bar') {
      const h = it.h || 40, v = clamp(it.v / (it.max || 100));
      this._static({ ...it, k: 'barlabel' }, at, .4);
      const bw = Math.max(10, it.w * v), c = document.createElement('canvas'); c.width = Math.ceil(bw + 20); c.height = h + 20;
      washRect(c.getContext('2d'), 10, 10, bw, h, it.color || '#FFC83D', { seed: seed + 1, alpha: .12, layers: 14, vari: .06 });
      const m = this._mesh(c, it.x - 10, it.y + h / 2, { ax: 0 });
      this.parts.push({ m, at, dur, kind: 'grow', W: c.width, pad: 10, L: bw });
      this._label(it.vtext || (it.v.toFixed(1) + '%'), it.x + bw + 14, it.y + h / 2, at + dur * .8, { size: 30, weight: 700, fam: 'story', color: it.vcolor || INK, align: 'left', bg: false });
      return;
    }
    this._static(it, at, dur);
  }
  _bbox(it) {
    const P = 44, W = this.W, H = this.H;
    let b;
    switch (it.k) {
      case 'uc': b = [it.x - it.rx - P, it.y - it.ry - P - 30, 2 * it.rx + 2 * P + 40, 2 * it.ry + 2 * P + 30]; break;
      case 'actor': b = [it.x - 200, it.y - 110, 400, 280]; break;
      case 'pkg': b = [it.x - P, it.y - 70, it.w + 2 * P, it.h + 70 + P]; break;
      case 'tag': b = [it.x - 110, it.y - 50, 220, 140]; break;   // 설명 글자가 잘리지 않게 넉넉히
      case 'stamp': b = [it.x - 340, it.y - 90, 680, 180]; break;
      case 'img': b = [it.x - P, it.y - P, it.w + 2 * P + 30, it.h + 2 * P + 40]; break;
      case 'text': {
        const mg = document.createElement('canvas').getContext('2d'); mg.font = F(it.weight ?? 700, Math.round((it.size || 34) * TXT_SCALE), it.fam || 'story');
        const tw = Math.min(W, (it.maxW || mg.measureText(it.text).width) + 40);
        const x0 = it.align === 'left' ? it.x - 20 : it.align === 'right' ? it.x - tw + 20 : it.x - tw / 2;
        b = [x0, it.y - 60, tw, 120]; break;
      }
      case 'lifehead': { const w = it.w || 250; b = [it.x - w / 2 - P, it.y - P, w + 2 * P, 82 + 2 * P]; break; }
      case 'barlabel': b = [it.x - 720, it.y - 12, 740 + it.w, (it.h || 40) + 74]; break;
      case 'msg': b = [it.x0 - 20, it.y - 60, 620, 140]; break;
      default: b = [(it.x ?? 0) - P, (it.y ?? 0) - P - 20, (it.w ?? W) + 2 * P + 20, (it.h ?? H) + 2 * P + 20];
    }
    const x0 = Math.max(0, Math.floor(b[0])), y0 = Math.max(0, Math.floor(b[1]));
    const x1 = Math.min(W, Math.ceil(b[0] + b[2])), y1 = Math.min(H, Math.ceil(b[1] + b[3]));
    return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)];
  }
  update(t) {
    // 조각은 곧 쓸 것부터 한 프레임에 몇 개씩만 만든다 (한꺼번에 만들면 멈칫한다)
    const t0 = performance.now();
    while (this.built < this.items.length && (performance.now() - t0 < 7 || (this.items[this.built].at ?? 0) <= t)) this._build(this.items[this.built++]);
    for (const p of this.parts) {
      let a = smooth(span(t, p.at, p.at + p.dur));
      if (p.until != null) a *= 1 - smooth(span(t, p.until, p.until + .4));
      const m = p.m;
      if (p.kind === 'grow') {
        const f = a <= 0 ? 0 : (p.pad + a * p.L) / p.W;
        m.visible = f > 0; if (!m.visible) continue;
        m.scale.x = f; m.material.map.repeat.x = f; m.material.opacity = Math.min(1, a * 4);
      } else {
        m.visible = a > 0; if (!m.visible) continue;
        m.material.opacity = a; m.scale.setScalar(.94 + .06 * easeOut(a));
      }
    }
    // 메시지 위를 날아가는 점
    let k = 0;
    for (const d of this.dots) {
      const p = (t - d.at) / d.dur; if (p <= 0 || p >= 1.15) continue;
      if (!this._dot[k]) {
        const s = new THREE.Mesh(new THREE.CircleGeometry(15 / this.ppu, 24), new THREE.MeshBasicMaterial({ color: 0xF2937A, transparent: true, depthWrite: false }));
        const r = new THREE.Mesh(new THREE.RingGeometry(14 / this.ppu, 18 / this.ppu, 24), new THREE.MeshBasicMaterial({ color: 0x2E2620, transparent: true, depthWrite: false }));
        s.add(r); s.renderOrder = r.renderOrder = 900; this.layer.add(s); this._dot[k] = s;
      }
      const dot = this._dot[k++];
      dot.visible = true; dot.material.color.setHex(d.it.reply ? 0xFFC83D : 0xF2937A);
      this._local(d.it.x0 + (d.it.x1 - d.it.x0) * Math.min(1, p), d.it.y, dot.position); dot.position.z = .03;
      const o = 1 - smooth(span(p, 1, 1.15)); dot.material.opacity = o; dot.children[0].material.opacity = o;
    }
    for (let i = k; i < this._dot.length; i++) this._dot[i].visible = false;
  }
}

/* ───────────── 마을 ───────────── */
/** 1학기 건물(옅은 회색 물감)과 이번 학기 가게(처음엔 연필 스케치 → 칠해짐). x 는 길을 따라 */
export const OLD = [
  { key: 'spring', name: '서버 · Spring', sub: '번역 · 사전 · 퀴즈 API', x: -3.3, w: 1.9, h: 1.4, color: 0xD8D1C4 },
  { key: 'store', name: '저장소 · Firebase', sub: '로그인 · 오답 노트 · 북마크', x: -.5, w: 2.0, h: 1.6, color: 0xE2DACB },
  { key: 'video', name: '영상 창고', sub: '1학기 수어 영상', x: 2.5, w: 2.4, h: 1.5, color: 0xD6CEBF },
];
export const NEW = [
  { key: 'translate', name: '번역기', sub: '문장 → 수어 순서', owner: '박지헌', x: -4.6, color: COLOR.sky, roof: 0x7FB3D9 },
  { key: 'dictate', name: '받아쓰기', sub: '문장 GPT · 동작 글자', owner: '박지헌', x: -1.5, color: COLOR.coral, roof: 0xD9765C },
  { key: 'typecase', name: '자모표', sub: 'VQ-VAE · 글자 → 3D 좌표', owner: '정재훈', x: 1.6, color: COLOR.yellow, roof: 0xE9A04F },
  { key: 'reader', name: '읽는 모델', sub: '3D 동작 → 단어', owner: '류승현', x: 4.7, color: COLOR.mint, roof: 0x5FA98A },
];
export const BACKZ = -4.2, LIFT = 1.1;

function oldHouse(o) {
  const g = new THREE.Group(); g.position.set(o.x, 0, 0);
  const u = { value: 1 };
  const m = new THREE.Mesh(new RoundedBoxGeometry(o.w, o.h, 1.6, 3, .1), paint(o.color, { paint: u })); m.position.y = FLOOR + o.h / 2; m.castShadow = m.receiveShadow = true; inkify(m);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(o.w + .3, .18, 1.9, 2, .06), paint(0xBDB3A2, { paint: u })); roof.position.y = FLOOR + o.h + .09; inkify(roof, inkMaterial({ px: .7 }));
  const sign = note(o.name, { wash: '#F3EEE4', scale: .3 }); sign.position.set(0, FLOOR + o.h + .62, 0);
  const sub = label(o.sub, { font: `400 50px ${FONT.body}`, color: '#7A6E5E', scale: .19 }); sub.position.set(0, FLOOR + o.h + .3, .1);
  g.add(m, roof, sign, sub);
  return { group: g, paint: u, top: new THREE.Vector3(o.x, FLOOR + o.h + .6, 0), front: new THREE.Vector3(o.x, FLOOR + o.h * .5, .85), o };
}

/** 영상 창고 앞벽의 사전 카드 120장 (영상이 있는 17장만 노랑) */
export function cardWall(w = 2.2, h = 1.3) {
  const c = document.createElement('canvas'); c.width = 880; c.height = 520; const g = c.getContext('2d');
  const R = rng(17), on = new Set(); while (on.size < 17) on.add(Math.floor(R() * 120));
  const cols = 15, rows = 8, cw = 880 / cols, ch = 520 / rows;
  for (let i = 0; i < 120; i++) {
    const x = (i % cols) * cw + 5, y = Math.floor(i / cols) * ch + 5;
    g.fillStyle = on.has(i) ? '#FFC83D' : '#F4EFE6'; g.fillRect(x, y, cw - 10, ch - 10);
    g.strokeStyle = on.has(i) ? '#2E2620' : '#B9AF9F'; g.lineWidth = 2.4; g.strokeRect(x, y, cw - 10, ch - 10);
    if (on.has(i)) { g.fillStyle = '#2E2620'; g.beginPath(); g.moveTo(x + cw / 2 - 7, y + ch / 2 - 9); g.lineTo(x + cw / 2 + 9, y + ch / 2); g.lineTo(x + cw / 2 - 7, y + ch / 2 + 9); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.renderOrder = 3;
  return m;
}

/** prev: 지난번에 만든 마을. 있으면 무대에 다시 올리고 폰만 다시 세운다 */
export function village(ctx, { phoneAt = [-6.1, 0, .9], guideAt = [-7.5, 0, 1.7] } = {}, prev = null) {
  const { stage, phone } = ctx;
  if (prev) {
    stage.root.add(prev.root); prev.root.scale.set(1, 1, 1); prev.root.visible = true;
    phone.group.position.set(...phoneAt); phone.group.rotation.y = .18; phone.group.scale.setScalar(.82); prev.root.add(phone.group); phone.show('home');
    stage.disc.position.set(guideAt[0], 0, guideAt[2]); stage.disc.scale.setScalar(.5);
    return prev;
  }
  const root = new THREE.Group(); stage.root.add(root);
  phone.group.position.set(...phoneAt); phone.group.rotation.y = .18; phone.group.scale.setScalar(.82); root.add(phone.group);
  phone.show('home');
  const guide = makeGuide(ctx); guide.group.position.set(...guideAt); guide.group.rotation.y = .5; guide.home = guide.group.position.clone(); root.add(guide.group);
  stage.disc.position.set(guideAt[0], 0, guideAt[2]); stage.disc.scale.setScalar(.5);
  const old = OLD.map(o => { const h = oldHouse(o); root.add(h.group); return h; });
  const wall = cardWall(2.0, 1.1); wall.position.set(OLD[2].x, FLOOR + .78, .82); root.add(wall);
  // 이번 학기: 뒷줄 가게들 + 그 밑의 GPU 서버 받침
  const plate = new THREE.Mesh(new RoundedBoxGeometry(13.6, 1.1, 3.4, 3, .12), paint(0xF2B9A7, { paint: { value: 0 } }));
  plate.position.set(.05, FLOOR + .55, BACKZ); plate.receiveShadow = true; inkify(plate, inkMaterial({ px: .8 }));
  const plateU = plate.material.userData.paint;
  const plateL = note('GPU 서버 · GCP VM (T4)', { wash: '#F2937A', scale: .26 }); plateL.position.set(5.4, FLOOR + 1.45, BACKZ + 1.6);
  const back = new THREE.Group(); back.add(plate, plateL); root.add(back);
  const shops = NEW.map(n => { const s = makeShop({ ...n, z: BACKZ, w: 2.3, h: 1.7, d: 1.8 }); s.group.position.y = LIFT; back.add(s.group); return s; });
  shops.forEach(s => { s.top.y += LIFT; s.front.y += LIFT; s.door.y += LIFT; });
  // 이름표를 지붕 위로 차례로 쌓는다: 설명 → 이름 → 맡은 사람. 「맡은 사람」을 발치에 두면 앞줄 건물 이름표 · GPU 서버 표와 겹치고, 설명은 지붕 꼭대기에 가려졌다
  shops.forEach(s => {
    const sub = s.group.children[s.group.children.indexOf(s.sign) + 1], h = 1.7;
    sub.position.y = FLOOR + h + 1.32; s.sign.position.y = FLOOR + h + 1.72; s.who.position.set(0, FLOOR + h + 2.1, 0);
  });
  return { root, guide, old, wall, back, plate, plateU, plateL, shops };
}

/** 위로 솟으며 나타나기 (0~1) */
export const pop = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
export { hex };

/* ───────────── 폰 속 실제 AI 동작 ───────────── */
/**
 * 통역 결과 화면(translator-play)의 액자에 실제 AI 서버 응답(data/real.json)을 재생하는 3D 친구를 앉히고,
 * 화면 글자(낱말 칩 · 바꾼 문장 · 지금 낱말 · 안내)를 그 응답에 맞게 덧그린다. 캡처는 예전 문장(배가 아파요)이라서.
 * update(on) — 지금 폰이 translator-play 일 때만 on=true. 재생은 ctx.now 로 돈다 (박자에 멈춰 있어도 계속 손짓).
 */
export function realPhone(ctx, prev = null, { R = ctx.data.real, noteText = 'AI가 그린 손짓이에요 · 「친구」는 저장된 동작' } = {}) {
  const { phone, data } = ctx;
  if (!R) return { update() { }, friend: null };
  const rects = data.screens['translator-play'].rects;
  if (prev?.friend) { phone.seat(rects.avatar, prev.friend, { fit: 3.05, dy: .3 }); return prev; }
  const friend = new Actor(R.frames, { tone: 'orig' }); friend.setPaint?.(1);
  phone.seat(rects.avatar, friend, { fit: 3.05, dy: .3 });
  const words = R.segments.map(s => s.gloss), T = R.frames.length, LOOP = T + 45;
  const chip = (g, x, y, w, h, s, on) => {
    rr(g, x, y, w, h, 12); g.fillStyle = on ? UI.yellowSoft : UI.card; g.fill(); g.lineWidth = 2; g.strokeStyle = UI.ink; g.stroke();
    if (!on) { g.save(); g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2 - 6, h / 2 - 7, 0, 0, Math.PI * 2); g.fillStyle = '#D6E8F3'; g.fill(); g.restore(); }
    utext(g, s, x + w / 2, y + h / 2 + 1, { size: 19, font: UI.story, weight: 700, align: 'center', base: 'middle' });
  };
  return {
    friend,
    update(on) {
      friend.group.visible = on;
      if (!on) { for (const id of ['rp-chips', 'rp-gloss', 'rp-word', 'rp-count', 'rp-note']) phone.hide(id); return; }
      const f = Math.min(T - 1, (ctx.now * (R.fps || 30)) % LOOP);
      friend.setFrame(f);
      let cur = -1; R.segments.forEach((s, i) => { if (f >= s.start - 6) cur = i; });
      phone.patch('rp-chips', [40, 172, 295, 62], (g, w, h) => {
        g.fillStyle = '#F9F2E2'; g.fillRect(0, 0, w, h);
        const ws = words.map(s => Math.max(46, s.length * 21 + 22)), gap = 16, tot = ws.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
        let x = (w - tot) / 2;
        words.forEach((s, i) => { if (i) { g.strokeStyle = '#B9AF9F'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - gap + 3, h / 2); g.lineTo(x - 3, h / 2); g.stroke(); } chip(g, x, 8, ws[i], 46, s, false); x += ws[i] + gap; });
      }, 'c');
      phone.patch('rp-gloss', [70, 262, 235, 46], (g, w, h) => {
        g.fillStyle = '#F9F2E2'; g.fillRect(0, 0, w, h);
        utext(g, words.join(' '), w / 2, 24, { size: 20, font: UI.story, weight: 700, align: 'center', base: 'middle' });
        g.strokeStyle = UI.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 2 - 60, 40); g.quadraticCurveTo(w / 2, 43, w / 2 + 60, 39); g.stroke();
      }, 'g');
      phone.patch('rp-word', [70, 622, 235, 42], (g, w, h) => {
        g.fillStyle = '#F9F2E2'; g.fillRect(0, 0, w, h);
        rr(g, 8, 4, w - 16, h - 8, 12); g.fillStyle = UI.yellowSoft; g.fill(); g.lineWidth = 2; g.strokeStyle = UI.ink; g.stroke();
        g.font = `700 18px ${UI.story}`; const parts = words, seps = ' · ';
        let x = (w - g.measureText(parts.join(seps)).width) / 2;
        parts.forEach((t, i) => {
          if (i) { utext(g, seps, x, h / 2 + 1, { size: 18, font: UI.story, weight: 700, color: UI.soft, base: 'middle' }); x += g.measureText(seps).width; }
          utext(g, t, x, h / 2 + 1, { size: 18, font: UI.story, weight: 700, color: i === cur ? '#C9573A' : UI.ink, base: 'middle' }); x += g.measureText(t).width;
        });
      }, 'w' + cur);
      phone.patch('rp-count', [120, 670, 135, 22], (g, w, h) => { g.fillStyle = '#F9F2E2'; g.fillRect(0, 0, w, h); utext(g, `${Math.max(1, cur + 1)} / ${words.length} 손짓`, w / 2, h / 2 + 1, { size: 13, color: UI.soft, align: 'center', base: 'middle' }); }, 'n' + cur);
      phone.patch('rp-note', [30, 706, 315, 26], (g, w, h) => { g.fillStyle = '#F9F2E2'; g.fillRect(0, 0, w, h); utext(g, noteText, w / 2, h / 2 + 1, { size: 12.5, color: UI.soft, align: 'center', base: 'middle' }); }, 'note');
    },
  };
}
