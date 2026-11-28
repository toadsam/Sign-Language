// 화면 없는 Chrome 을 띄워 조종하는 작은 도구 (Chrome DevTools Protocol). shoot-app.cjs 와 shoot-tour.cjs 가 쓴다.
// 사용자의 Chrome 은 건드리지 않는다: 따로 띄운 것만 끝낸다.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const REPO = path.join(__dirname, '../../../..');
const WebSocket = require(path.join(REPO, 'frontendcodes/node_modules/ws'));
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch({ width = 375, height = 812, scale = 3, port = 9377, gpu = false, fresh = false } = {}) {
  if (!CHROME) throw new Error('Chrome/Edge 를 찾지 못했다. CHROME 환경변수로 경로를 알려 준다');
  const prof = path.join(os.tmpdir(), 'tour-cr-' + port);   // 경로가 길면 Chrome 이 조용히 실패한다
  if (fresh) fs.rmSync(prof, { recursive: true, force: true });   // 처음 켠 앱 상태(로그인 전)에서 시작
  const args = ['--headless=new', '--no-first-run', '--hide-scrollbars', '--mute-audio', '--remote-debugging-port=' + port, '--user-data-dir=' + prof,
    `--window-size=${width},${height}`, '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'];
  if (!gpu) args.unshift('--disable-gpu'); else args.unshift('--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist');
  const proc = spawn(CHROME, args, { stdio: 'ignore' });
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); target = list.find(t => t.type === 'page'); } catch { }
  }
  if (!target) { proc.kill(); throw new Error('Chrome 에 붙지 못했다'); }
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 512 * 1024 * 1024 });
  await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
  let id = 0; const wait = new Map(); const logs = [];
  ws.on('message', raw => {
    const m = JSON.parse(raw);
    if (m.id && wait.has(m.id)) { const { res, rej } = wait.get(m.id); wait.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') logs.push('예외: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push('오류: ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; wait.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });

  const page = {
    logs, send, sleep,
    async goto(url, ms = 2500) { await send('Page.navigate', { url }); await sleep(ms); },
    /** 페이지에서 JS 실행. 결과는 JSON 으로 돌아온다 */
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async shot(file, clip) {
      const p = file.endsWith('.webp') ? { format: 'webp', quality: 92 } : { format: 'png' }; if (clip) p.clip = { ...clip, scale: 1 };
      const r = await send('Page.captureScreenshot', p);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    /** 보이는 글자가 정확히 text 인(또는 aria-label 이 text 인) 요소의 가운데를 누른다 */
    async tap(text, { nth = 0, contains = false } = {}) {
      const pt = await page.eval(`
        const want = ${JSON.stringify(text)}, contains = ${contains};
        const ok = s => s && (contains ? s.includes(want) : s.trim() === want);
        const els = [...document.querySelectorAll('body *')].filter(e => {
          const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) return false;
          if (ok(e.getAttribute('aria-label'))) return true;
          return [...e.childNodes].some(n => n.nodeType === 3 && ok(n.textContent));
        });
        const e = els[${nth}]; if (!e) return null;
        let r = e.getBoundingClientRect();
        // 아래 메뉴 띠에 가려지는 자리면 화면 가운데로 올린 뒤 누른다
        if (r.top < 0 || r.bottom > innerHeight - 70) { e.scrollIntoView({ block: 'center' }); await new Promise(f => setTimeout(f, 400)); r = e.getBoundingClientRect(); }
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
      if (!pt) throw new Error('누를 곳을 찾지 못했다: ' + text);
      await page.click(pt.x, pt.y); return pt;
    },
    async click(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await sleep(90);   // 누르는 느낌 연출이 있는 버튼은 너무 빨리 떼면 눌린 것으로 치지 않는다
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async type(text) { await send('Input.insertText', { text }); },
    /** 이름 → 화면에서의 자리. spec 값: 'aria:라벨' | 'text:글자' | 'css:선택자' (뒤에 #n 을 붙이면 n번째) */
    async rects(spec) {
      return page.eval(`
        const spec = ${JSON.stringify(spec)}, out = {};
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        for (const [name, q0] of Object.entries(spec)) {
          let q1 = q0, up = 0; while (q1.endsWith('^')) { q1 = q1.slice(0, -1); up++; }   // 끝의 ^ 하나마다 부모로 한 칸 올라간다
          const [q, nth = '0'] = q1.split('#'); const kind = q.slice(0, q.indexOf(':')), want = q.slice(q.indexOf(':') + 1);
          let els = [];
          if (kind === 'css') els = [...document.querySelectorAll(want)];
          else if (kind === 'aria') els = [...document.querySelectorAll('[aria-label]')].filter(e => e.getAttribute('aria-label') === want || e.getAttribute('aria-label').startsWith(want));
          else if (kind === 'has') els = [...document.querySelectorAll('body *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.includes(want)));
          else els = [...document.querySelectorAll('body *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim() === want));
          let e = els.filter(vis)[Number(nth)]; if (!e) { out[name] = null; continue; }
          for (let k = 0; k < up; k++) e = e.parentElement;
          const r = e.getBoundingClientRect(); out[name] = [r.left, r.top, r.width, r.height].map(v => Math.round(v * 10) / 10);
        }
        return out;`);
    },
    /** q('aria:..' | 'text:..' | 'css:..')가 화면에 나타날 때까지 기다린다 */
    async until(q, ms = 20000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if ((await page.rects({ x: q })).x) { await sleep(700); return true; } await sleep(400); }
      throw new Error('나타나지 않았다: ' + q);
    },
    async close() { try { await send('Browser.close'); } catch { } ws.close(); await sleep(300); try { proc.kill(); } catch { } },
  };
  return page;
}

module.exports = { launch, sleep, REPO };
