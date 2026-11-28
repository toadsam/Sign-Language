// 인터넷 없이 발표할 수 있게 Three.js 와 글꼴(고운바탕 · 고운돋움)을 vendor/ 에 복사한다.
// 실행: node tools/vendor.cjs   (frontendcodes/node_modules 가 있어야 한다: cd frontendcodes && npm install)
// vendor/ 는 git 에 올리지 않는다(글꼴만 24MB). Three.js 는 MIT, 글꼴은 SIL OFL 이라 라이선스 파일을 같이 둔다.
const fs = require('node:fs');
const path = require('node:path');
const HERE = path.join(__dirname, '..');
const NM = path.join(HERE, '../../../frontendcodes/node_modules');
const OUT = path.join(HERE, 'vendor');
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); return fs.statSync(to).size; };
let total = 0;
const three = path.join(NM, 'three');
for (const f of ['build/three.module.js', 'build/three.core.js', 'LICENSE',
  'examples/jsm/controls/OrbitControls.js', 'examples/jsm/geometries/RoundedBoxGeometry.js',
  'examples/jsm/lines/LineMaterial.js', 'examples/jsm/lines/LineSegments2.js', 'examples/jsm/lines/LineSegmentsGeometry.js'])
  total += copy(path.join(three, f), path.join(OUT, 'three', f));
const gf = path.join(NM, '@expo-google-fonts');
for (const [pkg, file] of [['gowun-batang', '400Regular/GowunBatang_400Regular.ttf'], ['gowun-batang', '700Bold/GowunBatang_700Bold.ttf'], ['gowun-dodum', '400Regular/GowunDodum_400Regular.ttf']])
  total += copy(path.join(gf, pkg, file), path.join(OUT, 'fonts', path.basename(file)));
total += copy(path.join(gf, 'gowun-batang', 'LICENSE_FONT'), path.join(OUT, 'fonts', 'OFL-gowun.txt'));
console.log('vendor/ 준비 완료', (total / 1e6).toFixed(1), 'MB · three', require(path.join(three, 'package.json')).version);
