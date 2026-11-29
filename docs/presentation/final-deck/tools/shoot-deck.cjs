// 발표 화면을 박자마다 찍어 확인한다 (화면 없는 Chrome). 서버: python tools/serve.py 8770
// 실행: node tools/shoot-deck.cjs 1.0 1.2 3.1 …   (장면.박자)  →  tools/shots/d1_2.png
//       node tools/shoot-deck.cjs all              모든 박자
// 숨은 창에서는 시간이 거의 흐르지 않으므로 __maxDt 로 크게 넘기고, 박자 끝에 멈춘 뒤 찍는다.
const path = require('node:path');
const fs = require('node:fs');
const { launch } = require('./cdp.cjs');
const URL = process.env.DECK || 'http://127.0.0.1:8770/';

(async () => {
  let shots = process.argv.slice(2);
  const page = await launch({ width: 1600, height: 900, scale: 1, port: 9380, gpu: true });
  fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
  try {
    await page.goto(URL + '#0.0', 5000);
    for (let i = 0; i < 60; i++) { if (await page.eval(`return !!window.__app?.state && document.getElementById('loading').classList.contains('done')`)) break; await page.sleep(500); }
    if (shots[0] === 'all') {
      const list = await page.eval(`return JSON.stringify(window.__deckBeats())`);
      shots = JSON.parse(list);
    }
    for (const s of shots) {
      const [scene, beat = '0'] = s.split('.');
      await page.eval(`window.__maxDt = .3; window.__app.go(${scene}, ${beat});`);
      for (let i = 0; i < 100; i++) { await page.sleep(100); if (await page.eval(`const s = window.__app.state(); return s.scene === ${scene} && s.t >= s.target - .01`)) break; }
      await page.sleep(1800);   // 물감 번짐 · 숫자 굴리기가 끝나게
      const st = await page.eval(`return JSON.stringify(window.__app.state())`);
      await page.shot(path.join(__dirname, 'shots', `d${scene}_${beat}.png`));
      console.log(s, st);
    }
    if (page.logs.length) console.log('페이지 기록:\n  ' + [...new Set(page.logs)].slice(0, 12).join('\n  '));
  } finally { await page.close(); }
})().catch(e => { console.error(e); process.exit(1); });
