// 공개 웹 배포용으로 발표 자료를 한 폴더에 모은다. GitHub Pages 의 …/Sign-Language/ppt/ 가 된다.
// 실행: node docs/presentation/final-deck/tools/build-web.cjs <출력 폴더>   (배포 워크플로가 frontendcodes/dist/ppt 로 부른다)
//  - 올리는 것: index.html · presenter.html · src/ · screens/ · thumbs/ · share/(실제 AI 응답 = 모델 출력)
//  - 올리지 않는 것: data/(AI Hub 파생물), vendor/(글꼴 24MB), tools/
//  - 웹판은 글꼴을 Google Fonts, Three.js 를 jsDelivr 에서 받는다 (로컬판은 vendor/ 라 인터넷 없이 열린다)
const fs = require('node:fs');
const path = require('node:path');
const HERE = path.join(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(HERE, 'web-out'));
const THREE_V = '0.186.1';      // vendor.cjs 가 복사하는 frontendcodes 의 three 와 같은 판

fs.rmSync(OUT, { recursive: true, force: true });
const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
};
for (const d of ['src', 'screens', 'thumbs', 'share']) {
  if (!fs.existsSync(path.join(HERE, d))) throw new Error(`${d}/ 가 없다`);
  copyDir(path.join(HERE, d), path.join(OUT, d));
}
const FONT_LINK = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&display=swap">';
function webify(file) {
  let s = fs.readFileSync(path.join(HERE, file), 'utf8');
  const before = s;
  s = s.replace(/<!-- 글꼴과 Three\.js 는 vendor\/[^\r\n]*-->\r?\n/, FONT_LINK + '\n');
  s = s.replace(/^[ \t]*@font-face \{[^\r\n]*vendor\/fonts[^\r\n]*\}\r?\n/gm, '');
  s = s.replace(/<style>@font-face\{[^<]*vendor\/fonts[^<]*<\/style>/, FONT_LINK);
  s = s.replace('"./vendor/three/build/three.module.js"', `"https://cdn.jsdelivr.net/npm/three@${THREE_V}/build/three.module.js"`);
  s = s.replace('"./vendor/three/examples/jsm/"', `"https://cdn.jsdelivr.net/npm/three@${THREE_V}/examples/jsm/"`);
  if (s.includes('vendor/')) throw new Error(`${file} 에 vendor/ 가 남았다`);
  if (s === before) throw new Error(`${file} 를 바꾸지 못했다`);
  fs.writeFileSync(path.join(OUT, file), s);
}
webify('index.html');
webify('presenter.html');
let size = 0;
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else size += fs.statSync(p).size; } };
walk(OUT);
console.log('웹판 →', OUT, (size / 1e6).toFixed(1), 'MB');
