// 실제 AI 서버 응답(/api/sign/generate)을 발표 자료가 쓰는 share/real.json 으로 바꾼다.
// 실행: node tools/build-real.cjs data/resp-today-friend.json
//       node tools/build-real.cjs data/resp-next-cafe.json real-demo.json "설명"   (시연 장면용 — 파일 이름과 설명을 따로 준다)
// 응답: { fps, joints(125), frames, data(base64 float32 [T×J×3]), segments:[{gloss,start,end}], unknown, source }
// 3D 친구(skeleton.js Actor)는 상체 13 + 손 42 = 앞 55점만 쓴다. 결과는 share/real.json (모델이 만든 동작 = 공개 API 응답과 같은 것).
const fs = require('node:fs');
const path = require('node:path');
const src = process.argv[2], outName = process.argv[3] || 'real.json';
if (!src) { console.error('응답 JSON 경로를 준다'); process.exit(1); }
const r = JSON.parse(fs.readFileSync(src, 'utf8'));
const buf = Buffer.from(r.data, 'base64');
const f32 = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
const J = r.joints, T = r.frames, r3 = v => Math.round(v * 1000) / 1000;
if (f32.length !== T * J * 3) throw new Error(`길이가 맞지 않다: ${f32.length} != ${T}×${J}×3`);
const frames = [];
for (let t = 0; t < T; t++) {
  const P = [];
  for (let j = 0; j < 55; j++) { const o = (t * J + j) * 3; P.push([r3(f32[o]), r3(f32[o + 1]), r3(f32[o + 2])]); }
  frames.push(P);
}
const out = { text: r.text || '', fps: r.fps || 30, segments: r.segments, unknown: r.unknown || [], source: r.source, frames,
  note: process.argv[4] || '11/28 배포 서버(끼워 넣기 켬)에서 받은 실제 응답. 「친구」는 저장된 대표 동작, 「오늘」 · 「만나다」와 이음은 모델이 만든 것' };
fs.writeFileSync(path.join(__dirname, '../share', outName), JSON.stringify(out));      // 모델 출력이라 공개 배포에도 올린다
console.log('share/' + outName, T, '장 ·', r.segments.map(s => `${s.gloss}[${s.start},${s.end})`).join(' '));
