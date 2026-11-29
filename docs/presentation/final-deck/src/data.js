import * as THREE from 'three';

/**
 * 발표물이 쓰는 것을 읽는다.
 *  share/real.json    실제 AI 서버 응답(모델 출력, tools/build-real.cjs). 폰 속 3D 친구와 안내 친구의 기본 자세. 공개 배포에도 올린다
 *  data/tour.json     (있으면) app-tour 의 친구 자세. AI Hub 파생물이라 로컬 전용, 없어도 된다
 *  screens/           실제 앱 화면 그림과 덧그릴 자리 좌표 (tools/shoot-app.cjs 가 찍는다)
 */
export async function loadData() {
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' 를 읽지 못했어요 (' + r.status + ')'); return r.json(); });
  // 공개 배포(/ppt)에는 AI Hub 파생물(data/)을 올리지 않는다. 화면에 필요한 것은 실제 AI 응답(share/real.json, 모델 출력)뿐이고, 안내 친구의 기본 자세도 그 첫 프레임을 쓴다
  const opt = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
  const [tour, screens, real, realDemo] = await Promise.all([opt('data/tour.json'), get('screens/screens.json'), opt('share/real.json'), opt('share/real-demo.json')]);   // real-demo = 시연 장면의 폰 속 문장(없으면 real 을 쓴다)
  const loader = new THREE.TextureLoader(), tex = {};
  await Promise.all(Object.entries(screens).map(async ([name, s]) => {
    const t = await loader.loadAsync('screens/' + s.file);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; tex[name] = t;
  }));
  if (!tour && !real) throw new Error('share/real.json 이 없어요 (tools/build-real.cjs)');
  return { tour, screens, tex, real, realDemo };
}
