import * as THREE from 'three';
import { Stage } from './stage.js';
import { Sparkles } from './fx.js';
import { loadData } from './data.js';
import { Phone } from './phone.js';
import { clamp, lerp, smooth, easeOut, easeInOut, span, G, washBlob } from './util.js';
import { NOTES, ORDER, SECTIONS } from './notes.js';
import { Diagram } from './deck.js';
import { coverScene } from './scenes/s00-cover.js';
import { overviewScene } from './scenes/s01-overview.js';
import { usecaseScene } from './scenes/s02-usecase.js';
import { classScene } from './scenes/s03-class.js';
import { seq1Scene } from './scenes/s04-seq1.js';
import { seq2Scene } from './scenes/s05-seq2.js';
import { uiScene } from './scenes/s06-ui.js';
import { testScene } from './scenes/s07-test.js';
import { demoScene } from './scenes/s08-demo.js';
import { outroScene } from './scenes/s09-outro.js';
import { waitScene } from './scenes/s10-wait.js';

/**
 * 「수어링고 최종 발표」 — 발표자가 → 를 누를 때마다 한 박자씩 나아가는 3D 발표 자료. 각본은 ../각본.md.
 * 엔진은 ../app-tour 와 같다. 다른 점은 '박자':
 *   장면 하나 = { id, name, beats:[초…], camera:[{at,pos,tgt,dur}], enter(ctx), update(t,dt,ctx), exit(ctx) }
 *   → 를 누르면 다음 박자 시각까지 재생하고 멈춘다. 멈춰 있는 동안에도 친구는 ctx.now 로 숨 쉰다.
 *   update 는 되도록 t 로만 상태를 계산한다 (← 로 되돌아가도 같은 그림).
 * 주소 #장면.박자 (예: #3.2) 로 바로 간다. 발표자 창(presenter.html)과 BroadcastChannel 'suri-deck' 으로 박자를 맞춘다.
 */
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function paintBackground() {
  const c = $('bg'), W = Math.ceil(innerWidth / 2), H = Math.ceil(innerHeight / 2);
  if (!W || !H) return;
  c.width = W; c.height = H; const g = c.getContext('2d'); g.clearRect(0, 0, W, H);
  const S = Math.min(W, H);
  const blots = [[-.02, .02, .34, .26, '#FFE08A', 3], [.08, .12, .16, .12, '#FFC83D', 4], [1.0, 1.0, .36, .3, '#A9CFEA', 5], [.9, .94, .18, .14, '#7CC6A4', 6], [1.02, .04, .2, .16, '#F2937A', 7], [-.02, .98, .22, .18, '#93C47D', 8]];
  for (const [x, y, rx, ry, col, seed] of blots) washBlob(g, x * W, y * H, rx * S * 1.4, ry * S * 1.4, col, { seed, alpha: .02, layers: 26, vari: .24 });
}
const SCENE_COLOR = ['#FFC83D', '#93C47D', '#A9CFEA', '#A9CFEA', '#F2937A', '#F2937A', '#FFC83D', '#7CC6A4', '#F2937A', '#93C47D'];

function wrapChars(el, step = .03, base = .2) {
  let i = 0;
  const walk = node => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const c of ch.textContent) { if (c === ' ') { frag.append(' '); continue; } const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; s.style.animationDelay = (base + i++ * step) + 's'; frag.append(s); }
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== 'BR') walk(ch);
    }
  };
  walk(el);
}

async function boot() {
  paintBackground();
  let bgT; addEventListener('resize', () => { clearTimeout(bgT); bgT = setTimeout(paintBackground, 250); });
  try { await Promise.race([Promise.all(['700 64px "Gowun Batang"', '64px "Gowun Batang"', '20px "Gowun Dodum"'].map(f => document.fonts.load(f, '가나다123'))), new Promise(r => setTimeout(r, 3000))]); } catch { }
  const data = await loadData();
  const stage = new Stage($('stage'));
  stage.controls.enableZoom = false;
  stage.controls.enabled = false;      // 발표 중 실수로 카메라를 돌리지 않게 (마우스는 레이저 포인터로 쓴다)
  Diagram.renderer = stage.renderer;
  const fx = new Sparkles(stage.scene);
  const phone = new Phone(data);

  // ---------- HUD ----------
  const fig = { tpl: null, nums: [], from: [], p: 1, src: null };
  const hud = {
    /** 표지 제목 */
    title(h, p) {
      const el = $('title');
      if (!h) { el.classList.add('hidden'); el.dataset.k = ''; return; }
      if (el.dataset.k === h + p) return; el.dataset.k = h + p;
      el.classList.remove('hidden'); $('titleH').innerHTML = h; $('titleP').innerHTML = p || ''; wrapChars($('titleH'), .06, .25);
    },
    /** 왼쪽 위 제목: 평가 항목 + 지금 박자의 한 줄 */
    head(kicker, text) {
      const el = $('head'), k = (kicker || '') + '|' + (text || '');
      if (el.dataset.k === k) return; el.dataset.k = k;
      if (!text) { el.classList.remove('show'); return; }
      $('headK').innerHTML = kicker || ''; $('headH').innerHTML = text;
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); wrapChars($('headH'), .025, .1);
    },
    figure(big, lab) {
      const el = $('figure');
      if (!big) { el.classList.remove('show'); fig.tpl = null; fig.nums = []; fig.src = null; return; }
      if (big !== fig.src) {
        const nums = [...big.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map(m => m[0]);
        fig.from = fig.nums.length === nums.length ? fig.nums.map(n => parseFloat(n.replace(/,/g, ''))) : nums.map(() => 0);
        fig.nums = nums; fig.tpl = big.replace(/\d[\d,]*(?:\.\d+)?/g, '\u0000'); fig.src = big; fig.p = 0;
        $('figLab').innerHTML = lab || ''; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      }
      el.classList.add('show');
    },
    note(html) {
      const el = $('note');
      if (!html) { el.classList.remove('show'); el.dataset.t = ''; return; }
      if (el.dataset.t !== html) { el.dataset.t = html; el.innerHTML = html; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      el.classList.add('show');
    },
    badge(text) { $('badge').innerHTML = text || ''; $('badge').classList.toggle('show', !!text); },
    lists(cols) {
      const el = $('lists');
      if (!cols) { el.hidden = true; el.innerHTML = ''; return; }
      if (!el.hidden) return;
      el.innerHTML = cols.map((c, i) => `<div class="col ${c.kind}" style="animation-delay:${.2 + i * .25}s"><h3>${c.title}</h3><ul>${c.items.map((t, k) => `<li style="animation-delay:${.6 + i * .25 + k * .14}s">${t}</li>`).join('')}</ul></div>`).join('');
      el.hidden = false;
    },
    /** 오른쪽 아래 링크 버튼 (시연: 실제 앱 열기) */
    link(label, url) { const el = $('link'); if (!label) { el.classList.remove('show'); return; } el.textContent = label; el.href = url; el.classList.add('show'); },
  };
  let toastTimer;
  const toast = (msg, ms = 2200) => { const e = $('toast'); e.innerHTML = msg; e.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('show'), ms); };
  function tickFigure(dt) {
    if (!fig.tpl || fig.p >= 1) return;
    fig.p = Math.min(1, fig.p + dt / (reduced ? .01 : .9));
    const k = 1 - Math.pow(1 - fig.p, 3); let i = 0;
    $('figBig').innerHTML = fig.tpl.replace(/\u0000/g, () => {
      const s = fig.nums[i], to = parseFloat(s.replace(/,/g, '')), from = fig.from[i++] ?? 0, dec = (s.split('.')[1] || '').length;
      let out = (from + (to - from) * k).toFixed(dec);
      if (s.includes(',')) out = Number(out).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      return out;
    });
  }

  // ---------- 장면 ----------
  const ctx = { THREE, stage, data, hud, fx, phone, toast, prevT: 0, now: 0,
    crossed: a => ctx.prevT < a && t >= a,
  };
  window.__app = ctx;
  // 마지막(10)은 대기 화면: 평가 장면 목록(ORDER) · 한눈에 보기 · 진행 띠에는 넣지 않는다
  const scenes = [coverScene, overviewScene, usecaseScene, classScene, seq1Scene, seq2Scene, uiScene, testScene, demoScene, outroScene, waitScene].map(f => f(ctx));
  const WAIT = scenes.length - 1;
  scenes.slice(0, WAIT).forEach((s, i) => { if (s.id !== ORDER[i]) console.warn('장면 순서가 notes.js 와 다르다', s.id, ORDER[i]); });

  // 평가 항목 칩
  SECTIONS.forEach((name, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i>${'①②③④⑤⑥'[i]}</i>${name}`; b.onclick = () => go(scenes.findIndex(s => NOTES[s.id].sect === i)); $('sects').append(b); });

  let si = 0, bi = 0, t = 0, cur = null, since = 0;
  const target = () => cur.beats[bi];
  function enter(i, b = 0, snap = false) {
    if (cur) cur.exit?.(ctx);
    si = clamp(i, 0, scenes.length - 1); cur = scenes[si]; bi = clamp(b, 0, cur.beats.length - 1);
    t = snap ? target() : (bi > 0 ? cur.beats[bi - 1] : 0); ctx.prevT = t; since = 0;
    stage.root.clear(); fx.clear(); phone.reset();
    hud.figure(null); hud.title(null); hud.head(null); hud.note(null); hud.badge(null); hud.lists(null); hud.link(null);
    stage.disc.position.set(0, 0, 0); stage.disc.scale.set(1, 1, 1); stage.disc.visible = true;
    cur.enter(ctx);
    stage.userHold = 0;
    document.body.classList.toggle('waiting', si === WAIT);
    const sect = NOTES[cur.id].sect;
    [...$('sects').children].forEach((b, k) => { b.classList.toggle('on', k === sect); b.classList.toggle('done', k < sect); });
    applyStatic(); cur.update(t, 0, ctx); broadcast();
  }
  function setBeat(b, jump = false) {
    bi = clamp(b, 0, cur.beats.length - 1);
    if (jump) { t = target(); ctx.prevT = t; stage.userHold = 0; }
    broadcast();
  }

  // 붓질 전환
  let tr = null;
  function go(i, b = 0, snap = false) {
    if (tr || i < 0 || i >= scenes.length) return;
    if (i === si) { setBeat(b, true); return; }
    if (reduced) { enter(i, b, snap); return; }
    const W = innerWidth, H = innerHeight, sw = H * .48, ys = [H * .17, H * .5, H * .83];
    const cols = ['#FFE08A', SCENE_COLOR[i % SCENE_COLOR.length], '#FFE08A'];
    $('wipeSvg').setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('wipeSvg').innerHTML = `<g filter="url(#brushEdge)">${ys.map((y, k) => {
      const a = k % 2 ? W + sw : -sw, bb = k % 2 ? -sw : W + sw, d = k % 2 ? -1 : 1;
      const path = `M${a} ${y + 24 * d} C ${W * .3} ${y - 50}, ${W * .7} ${y + 50}, ${bb} ${y - 24 * d}`;
      const attr = 'pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="1" fill="none" stroke-linecap="round"';
      const streaks = [-.3, -.12, .1, .27].map((o, j) => `<path transform="translate(0 ${o * sw})" d="${path}" ${attr} stroke="${j % 2 ? '#FFFDF6' : '#2E2620'}" stroke-opacity="${j % 2 ? .28 : .05}" stroke-width="${sw * [.035, .02, .05, .025][j]}"/>`).join('');
      return `<g data-k="${k}"><path d="${path}" ${attr} stroke="${cols[k]}" stroke-width="${sw}"/>${streaks}</g>`;
    }).join('')}</g>`;
    tr = { p: 0, to: i, b, snap, swapped: false, els: [...$('wipeSvg').querySelectorAll('g[data-k]')] };
    const sect = NOTES[scenes[i].id].sect;
    $('wipeLabel').innerHTML = `<small>${sect >= 0 ? '평가 ' + '①②③④⑤⑥'[sect] + ' · ' + SECTIONS[sect] : '수어링고 최종 발표'}</small>${scenes[i].name}`;
  }
  function tickWipe(dt) {
    if (!tr) return;
    tr.p = Math.min(1, tr.p + dt / 1.5);
    const p = tr.p;
    tr.els.forEach((g, k) => {
      const o = p < .5 ? 1 - easeInOut(span(p, k * .07, .34 + k * .07)) : -easeInOut(span(p, .56 + k * .07, .86 + k * .07));
      for (const e of g.children) e.setAttribute('stroke-dashoffset', o.toFixed(4));
    });
    const lp = span(p, .3, .44) * (1 - span(p, .58, .7)), L = $('wipeLabel');
    L.style.opacity = lp; L.style.transform = `translate(-50%,-50%) rotate(${-1.5 + 1.5 * lp}deg) translateY(${(1 - easeOut(span(p, .3, .48))) * 14}px)`;
    if (p >= .5 && !tr.swapped) { tr.swapped = true; enter(tr.to, tr.b, tr.snap); }
    if (p >= 1) { tr = null; $('wipeSvg').innerHTML = ''; }
  }

  function applyStatic() {
    const cam = cur.camera; let a = cam[0];
    for (const k of cam) if (k.at <= t) a = k;
    const b = cam[Math.min(cam.length - 1, cam.indexOf(a) + 1)];
    if (stage.userHold <= 0 && !cur.freeCam) {
      const dur = b.dur ?? 2.2, k = b === a ? 1 : easeInOut(clamp((t - b.at + dur) / dur));
      const tgt = a.tgt.map((v, i) => lerp(v, b.tgt[i], k));
      const dolly = reduced ? 1 : 1 + .14 * (1 - (1 - Math.pow(1 - clamp(since / 1.6), 3)));
      stage.camera.position.fromArray(a.pos.map((v, i) => tgt[i] + (lerp(v, b.pos[i], k) - tgt[i]) * dolly));
      // 멈춰 있을 때도 아주 조금 떠다닌다 (사진처럼 굳지 않게)
      if (!reduced) { stage.camera.position.x += Math.sin(ctx.now * .23) * .05; stage.camera.position.y += Math.sin(ctx.now * .31) * .03; }
      stage.controls.target.fromArray(tgt);
    }
    // 박자 점
    const dots = $('beats');
    if (dots.dataset.n !== String(cur.beats.length) + cur.id) { dots.dataset.n = String(cur.beats.length) + cur.id; dots.innerHTML = cur.beats.map(() => '<i></i>').join(''); }
    [...dots.children].forEach((d, k) => { d.classList.toggle('on', k === bi); d.classList.toggle('done', k < bi); });
    $('count').textContent = `${si} · ${bi + 1}/${cur.beats.length}`;
    const n = NOTES[cur.id];
    if (!cur.noHead) hud.head(n.sect >= 0 ? `평가 ${'①②③④⑤⑥'[n.sect]} · ${SECTIONS[n.sect]}` : '', n.beats[bi]?.[0] || '');
    if (!$('notes').hidden) { $('notesNow').textContent = n.beats[bi]?.[1] || ''; }
  }


  // ---------- 한눈에 보기 (G) ----------
  // 장면 카드 10장. 큰 그림 = 박자 썸네일(thumbs/장면.박자.jpg, tools/shoot-deck.cjs 로 찍은 것). 박자 칸을 누르면 그 박자로 바로 간다
  const thumb = (i, b) => `thumbs/${i}.${b}.jpg`;
  function buildGrid() {
    const host = $('gridCards'); host.innerHTML = '';
    scenes.slice(0, WAIT).forEach((sc, i) => {
      const n = NOTES[sc.id], sect = n.sect;
      const card = document.createElement('div'); card.className = 'sc'; card.style.setProperty('--r', ((i * 37) % 7 - 3) * .35 + 'deg'); card.style.transitionDelay = (i * .03) + 's';
      const title = b => n.beats[b]?.[0] || sc.name;
      card.innerHTML = `<div class="hd"><b>${i}</b><strong>${sc.name}</strong><em>${sect >= 0 ? '①②③④⑤⑥'[sect] + ' ' + SECTIONS[sect] : '표지'}</em></div>
        <div class="big" style="background-image:url(${thumb(i, 0)})"></div><div class="bt">${title(0)}</div>
        <div class="beats">${sc.beats.map((_, b) => `<button type="button" data-b="${b}" style="background-image:url(${thumb(i, b)})" title="${title(b)}">${b + 1}</button>`).join('')}</div>`;
      const big = card.querySelector('.big'), bt = card.querySelector('.bt');
      big.onclick = () => { closeGrid(); go(i, 0, true); };
      for (const btn of card.querySelectorAll('.beats button')) {
        const b = Number(btn.dataset.b);
        btn.onmouseenter = () => { big.style.backgroundImage = `url(${thumb(i, b)})`; bt.textContent = title(b); };
        btn.onclick = e => { e.stopPropagation(); closeGrid(); go(i, b, true); };
      }
      host.append(card);
    });
  }
  function openGrid() {
    if (!$('gridCards').children.length) buildGrid();
    [...$('gridCards').children].forEach((c, k) => { c.classList.toggle('on', k === si); c.querySelectorAll('.beats button').forEach((b, j) => b.classList.toggle('on', k === si && j === bi)); });
    $('grid').classList.add('show'); $('grid').setAttribute('aria-hidden', 'false');
  }
  function closeGrid() { $('grid').classList.remove('show'); $('grid').setAttribute('aria-hidden', 'true'); }
  const gridOpen = () => $('grid').classList.contains('show');
  $('gridBtn').onclick = () => gridOpen() ? closeGrid() : openGrid();
  $('gridClose').onclick = closeGrid;

  // ---------- 12분 진행 띠 (T 로 숨김) ----------
  // 노랑 = 지금 박자가 계획표(notes.js 의 sec)에서 어디쯤인지. 점 = 실제로 흐른 시간(첫 → 부터, R 로 0). 계획보다 20초 넘게 늦으면 점이 빨강
  let clock0 = 0;
  const startClock = () => { if (!clock0 && si < WAIT) clock0 = performance.now(); };
  const PLAN = ORDER.map(k => NOTES[k].sec), TOTALP = PLAN.reduce((a, b) => a + b, 0);
  (() => {      // 평가 항목 경계 눈금
    let acc = 0; const ticks = $('progTicks');
    ORDER.forEach((k, i) => { if (i && NOTES[k].sect !== NOTES[ORDER[i - 1]].sect) { const d = document.createElement('i'); d.style.left = (100 * acc / TOTALP) + '%'; ticks.append(d); } acc += PLAN[i]; });
  })();
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function tickProgress() {
    if (si >= WAIT) return;
    const before = PLAN.slice(0, si).reduce((a, b) => a + b, 0);
    const planned = before + PLAN[si] * (bi + 1) / cur.beats.length;
    $('progFill').style.width = (100 * planned / TOTALP) + '%';
    const real = clock0 ? (performance.now() - clock0) / 1000 : 0, dot = $('progDot');
    dot.style.left = Math.min(100, 100 * real / TOTALP) + '%'; dot.classList.toggle('late', real > planned + 20); dot.hidden = !clock0;
    $('progTime').textContent = clock0 ? `${fmt(real)} / ${fmt(TOTALP)}` : `계획 ${fmt(planned)} / ${fmt(TOTALP)}`;
  }

  // ---------- 레이저 포인터 (L 로 끔) ----------
  // 마우스를 따라 물감 점이 움직이고, 누르면 그 자리에 물감이 번진다. 1.6초 가만히 있으면 사라진다
  const laser = { on: true, x: -99, y: -99, tx: -99, ty: -99, idle: 9 };
  addEventListener('pointermove', e => { laser.tx = e.clientX; laser.ty = e.clientY; laser.idle = 0; });
  addEventListener('pointerdown', e => {
    if (!laser.on || e.target.closest('button,a,#grid,.sects')) return;
    const r = document.createElement('div'); r.className = 'splash'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    r.style.setProperty('--rot', (Math.random() * 360) + 'deg'); document.body.append(r); setTimeout(() => r.remove(), 1600);
  });
  function tickLaser(dt) {
    laser.idle += dt;
    const k = 1 - Math.pow(.0005, dt);
    laser.x += (laser.tx - laser.x) * k; laser.y += (laser.ty - laser.y) * k;
    const el = $('laser'); el.style.transform = `translate(${laser.x}px, ${laser.y}px)`;
    el.style.opacity = laser.on && laser.idle < 1.6 ? 1 : 0;
  }
  // ---------- 넘기기 ----------
  function next() {
    if (tr) return;
    if (si === WAIT) { go(0); return; }
    startClock();
    if (t < target() - .05) { t = target(); ctx.prevT = t - .001; return; }      // 아직 움직이는 중이면 끝까지 건너뛴다
    if (bi < cur.beats.length - 1) setBeat(bi + 1);
    else if (si < scenes.length - 1) go(si + 1);
  }
  function prev() {
    if (tr || si === WAIT) return;
    if (bi > 0) setBeat(bi - 1, true);
    else if (si > 0) go(si - 1, scenes[si - 1].beats.length - 1, true);
  }
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea')) return;
    if (e.key === 'g' || e.key === 'G') { gridOpen() ? closeGrid() : openGrid(); return; }
    if (gridOpen()) { if (e.key === 'Escape') closeGrid(); return; }
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
    else if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('nohud');
    else if (e.key === 'n' || e.key === 'N') { $('notes').hidden = !$('notes').hidden; applyStatic(); }
    else if (e.key === 'p' || e.key === 'P') window.open('presenter.html', 'suri-presenter', 'width=980,height=700');
    else if (e.key === 'Home') go(0);
    else if (e.key === 'w' || e.key === 'W') go(WAIT);
    else if (e.key === 'l' || e.key === 'L') { laser.on = !laser.on; document.body.classList.toggle('nolaser', !laser.on); toast(laser.on ? '레이저 포인터 켬 · 누르면 물감이 번져요' : '레이저 포인터 끔'); }
    else if (e.key === 't' || e.key === 'T') { document.body.classList.toggle('noprog'); toast(document.body.classList.contains('noprog') ? '진행 띠 숨김' : '진행 띠 보임'); }
    else if (e.key === 'r' || e.key === 'R') { clock0 = 0; toast('발표 시계를 0으로 · 다음 → 부터 다시 셉니다'); }
    else if (/^[0-9]$/.test(e.key)) go(Number(e.key));
  });
  $('stage').addEventListener('click', e => { if (e.detail === 1 && !stage.userHold) { /* 클릭으로 넘기지 않는다: 카메라 돌리기와 헷갈린다 */ } });

  // ---------- 발표자 창 ----------
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('suri-deck') : null;
  function broadcast() { chan?.postMessage({ type: 'state', si, bi, id: cur.id, name: cur.name, beats: cur.beats.length }); location.replace('#' + si + '.' + bi); }
  if (chan) chan.onmessage = e => {
    const m = e.data;
    if (m.type === 'next') next(); else if (m.type === 'prev') prev();
    else if (m.type === 'go') go(m.si, m.bi || 0, true);
    else if (m.type === 'hello') broadcast();
  };

  // 처음 열 장면은 미리 준비가 주소(#장면.박자)를 덮어쓰기 전에 읽어 둔다
  const hash0 = location.hash, wait0 = new URLSearchParams(location.search).has('wait');
  // ---------- 미리 준비: 모든 장면을 한 번씩 그려 둔다 ----------
  // UML 판의 조각 그림, 글자 스프라이트, 셰이더를 처음 열 때가 아니라 지금(불러오는 화면 뒤에서) 만든다. 장면을 넘길 때 멈칫하지 않게
  for (let i = 0; i < scenes.length; i++) {
    $('loading').textContent = `그림을 미리 그리는 중… ${i + 1} / ${scenes.length}`;
    enter(i, scenes[i].beats.length - 1, true);
    for (const d of Diagram.all) d.buildAll();
    cur.update(t, 0, ctx); stage.renderer.compile(stage.scene, stage.camera); stage.renderer.render(stage.scene, stage.camera);
    await new Promise(r => setTimeout(r, 0));
  }
  const fromHash = (h = location.hash) => { const m = /#(\d+)(?:\.(\d+))?/.exec(h); return m ? [Number(m[1]), m[2] ? Number(m[2]) : 0] : null; };
  const h0 = wait0 ? [WAIT, 0] : (fromHash(hash0) || [0, 0]);
  enter(h0[0], h0[1], true);
  $('loading').classList.add('done');
  ctx.state = () => ({ scene: si, beat: bi, t, target: target(), name: cur.name });
  ctx.go = (i, b = 0) => { enter(i, b, true); };
  window.__deckBeats = () => scenes.flatMap((s, i) => s.beats.map((_, b) => i + '.' + b));

  const clock = new THREE.Clock(); let boilAcc = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), window.__maxDt || .05);
    ctx.prevT = t;
    if (!tr) { const T = target(); if (t < T) t = Math.min(T, t + dt); }
    tick(dt);
  }
  function tick(dt) {
    since += dt; ctx.now += dt;
    G.scene.value = reduced ? 1 : smooth(span(since, .35, 1.9));
    stage.root.scale.setScalar(reduced ? 1 : .97 + .03 * easeOut(clamp(since / 1.2)));
    if (!reduced && (boilAcc += dt) > .16) { boilAcc = 0; G.boil.value = G.boil.value % 4 + 1; $('roughNoise').setAttribute('seed', G.boil.value); }
    fx.update(dt);
    stage.root.traverse(o => o.userData.actor?.tick(dt));
    cur.update(t, dt, ctx);
    applyStatic(); tickFigure(dt); tickWipe(dt); tickProgress(); tickLaser(dt);
    stage.update(dt);
  }
  frame();
}

boot().catch(err => { console.error(err); $('loading').textContent = '불러오기 실패: ' + err.message; });
