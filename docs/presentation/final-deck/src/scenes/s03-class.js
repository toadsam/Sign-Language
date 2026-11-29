import { span, backOut } from '../util.js';
import { Diagram } from '../deck.js';

/**
 * 장면 3 · 클래스 다이어그램 (평가 ②). 실제 코드의 클래스 · 필드 · 메서드 이름 그대로 (11/29 코드에서 확인).
 *  b0 세 묶음(앱 · 백엔드 · AI)  b1 백엔드 generation 확대  b2 AI 확대 + 계약 ①~⑤ 번호표
 * 표기: 칸 위 = 필드(- 비공개), 아래 = 메서드(+ 공개). 실선 화살표 = 가진다/부른다(연관 · 의존), 점선 + 빈 화살촉 = 구현(실현). 선 끝 숫자 = 다중성
 */
export function classScene(ctx) {
  const { stage } = ctx;
  let D;
  const B = [3.2, 6.6, 10.6];
  function items() {
    const L = [], a0 = .4;
    const P = (at, x, y, w, h, title, sub, tone = 'plain') => L.push({ k: 'pkg', at, x, y, w, h, title, sub, tone });
    // 칸 하나: 필드 위, 빈 줄, 메서드 아래. 높이는 deck.js drawItem 의 줄 배치(제목 40 · 첫 줄 +52 · 줄 간격 27)에 맞춘다
    const X = (at, x, y, w, title, fields, methods, tone, o = {}) => {
      const lines = [...fields, ...(fields.length && methods.length ? [''] : []), ...methods];
      const h = lines.length ? 98 + lines.length * 27 + (o.stereo ? 18 : 0) : 70;
      L.push({ k: 'box', at, x, y, w, h, title, lines, tone, size: 26, lsize: 20, lh: 27, ...o });
    };
    const E = (at, pts, o = {}) => L.push({ k: 'line', at, pts, arrow: 'end', width: 2.6, ...o });
    const M = (at, x, y, t) => L.push({ k: 'text', at, x, y, text: t, size: 22, weight: 700, color: '#C9573A' });      // 다중성
    P(a0, 40, 120, 600, 1190, '앱', 'frontendcodes/');
    P(a0 + .15, 700, 120, 820, 1190, '백엔드', 'backend/ · Spring');
    P(a0 + .3, 1580, 120, 780, 1190, 'AI', 'ml/');
    // ── 앱
    X(a0 + .6, 70, 165, 540, 'translator.tsx', ['- motion: MotionResult'], ['motionNoteFor(m, explicit)'], 'new', { stereo: 'screen', tape: '바꿈' });
    X(a0 + .7, 70, 377, 540, 'SignPlayer', ['props: motion (MotionResponse)'], ['Three.js 로 재생'], 'new');
    X(a0 + .8, 70, 571, 540, 'FollowAlong', ['friend · mine: 55점 좌표'], ['scoreFollow(mine, friend) → 0~100'], 'new');
    X(a0 + .9, 70, 765, 540, 'lib/api/generate.ts', [], ['requestMotion(text)', '오류 4가지(꺼짐·바쁨·시간 초과·형식)'], 'new');
    X(a0 + 1, 70, 935, 540, 'quiz · wrongnote · bookmark', [], [], 'old', { size: 24 });
    X(a0 + 1.05, 70, 1020, 540, 'login · learn · mypage', [], [], 'old', { size: 24 });
    // ── 백엔드
    X(a0 + .7, 730, 165, 370, 'GenerationController', ['- generation'], ['+ generate(request)'], 'new');
    X(a0 + .75, 1130, 165, 370, 'RecognitionController', ['- client'], ['+ recognize(request)'], 'new');
    X(a0 + .8, 730, 365, 370, 'GenerationService', ['- translator', '- inference', '- settings'], ['+ generate(text)'], 'new');
    X(a0 + .9, 1130, 365, 370, 'InferenceClient', ['- settings · http'], ['+ translate(text)', '+ generate(gloss, question)'], 'new');
    X(a0 + 1, 730, 620, 370, 'GlossTranslator', ['- vocabulary', '- synonyms'], ['+ translate(text): Gloss'], 'new');
    X(a0 + 1.05, 1130, 620, 370, 'WordVocabulary', ['- mapped: Set<String>'], ['+ contains(word)'], 'new', { noTape: true });
    X(a0 + 1.1, 1130, 815, 370, 'SynonymReplacer', ['- index · openAi'], ['+ replace(sentence, words)'], 'new', { noTape: true });
    X(a0 + 1.15, 730, 850, 370, 'AuthController', [], ['JwtService · GoogleAuth'], 'old');
    X(a0 + 1.2, 730, 1015, 770, 'TranslateController · QuizController · DictionaryLoader', [], [], 'old', { size: 22 });
    E(a0 + 1.3, [[915, 344], [915, 363]], { tone: 'new' }); M(a0 + 1.35, 940, 352, '1');
    E(a0 + 1.35, [[915, 598], [915, 618]], { tone: 'new' }); M(a0 + 1.4, 940, 606, '1');
    E(a0 + 1.4, [[1100, 450], [1128, 450]], { tone: 'new' }); M(a0 + 1.45, 1114, 428, '1');
    E(a0 + 1.45, [[1100, 700], [1128, 700]], { tone: 'new' }); M(a0 + 1.5, 1114, 678, '1');
    E(a0 + 1.5, [[1100, 790], [1112, 790], [1112, 900], [1128, 900]], { tone: 'new' }); M(a0 + 1.55, 1085, 880, '0..1');
    // ── AI
    X(a0 + .8, 1610, 165, 720, 'serve.app', ['- generator · translator · recognizer'], ['POST /generate · /translate · /recognize'], 'new', { stereo: 'FastAPI' });
    X(a0 + .9, 1610, 380, 340, 'Generator', [], ['+ generate(gloss) → 동작'], 'new', { stereo: 'protocol', noTape: true });
    X(a0 + 1, 1990, 380, 340, 'SentenceGenerator', ['- model · decoder', '- word_source'], ['+ generate(units)', '+ decode(tokens)'], 'new', { noTape: true });
    X(a0 + 1.05, 1610, 548, 340, 'SentenceGPT', ['nn.Module'], ['+ generate(…) → 토큰'], 'new', { noTape: true });
    X(a0 + 1.1, 1990, 640, 340, 'MotionVQVAE (자모표)', ['- encoder · decoder', '- quantizer: 512칸'], ['+ encode(x)', '+ decode(idx)'], 'yellow', { noTape: true });
    X(a0 + 1.15, 1610, 750, 340, 'Recognizer', ['- classes: 3,000'], ['+ score(motion) → top5'], 'mint', { noTape: true });
    X(a0 + 1.2, 1990, 900, 340, 'common/data.py', ['npy [T,375] + meta'], ['사람 단위 분할표'], 'yellow', { noTape: true });
    X(a0 + 1.25, 1610, 1100, 720, 'eval/compare.py — 조건별 자동 채점 (B1 · Ours-H)', [], [], 'mint', { noTape: true, size: 22 });
    E(a0 + 1.4, [[1780, 362], [1780, 378]], { tone: 'new' }); M(a0 + 1.45, 1805, 370, '1');
    E(a0 + 1.45, [[1990, 455], [1952, 455]], { tone: 'new', dash: [10, 8], open: true, label: '구현', labelAt: [1971, 432], lsize: 18 });
    E(a0 + 1.5, [[2160, 613], [2160, 638]], { tone: 'new' }); M(a0 + 1.55, 2185, 626, '1');
    E(a0 + 1.55, [[1990, 570], [1970, 570], [1970, 630], [1952, 630]], { tone: 'new' }); M(a0 + 1.6, 1965, 650, '1');
    E(a0 + 1.6, [[1640, 362], [1640, 748]], { tone: 'new' }); M(a0 + 1.65, 1668, 735, '0..1');
    E(a0 + 1.65, [[2160, 898], [2160, 875]], {}); M(a0 + 1.7, 2185, 888, '*');
    // 묶음 사이 (HTTP)
    E(a0 + 1.7, [[610, 840], [660, 840], [660, 250], [728, 250]], { tone: 'new', width: 3.4, label: 'HTTP', labelAt: [660, 470], lsize: 18 });
    E(a0 + 1.75, [[1500, 450], [1545, 450], [1545, 250], [1608, 250]], { tone: 'new', width: 3.4, label: 'HTTP', labelAt: [1545, 350], lsize: 18 });
    // 범례는 백엔드 묶음 안 왼쪽 아래에 두 줄로 (한 줄이면 묶음 테두리와 계약 쪽지에 걸린다)
    L.push({ k: 'text', at: a0 + 1.9, x: 970, y: 1250, text: '- 필드 · + 메서드 · → 연관(가진다/부른다)', size: 20, weight: 400, fam: 'body', color: '#6B5D4F' });
    L.push({ k: 'text', at: a0 + 1.9, x: 970, y: 1284, text: '⇢ 구현 · 1 · 0..1 · * 다중성', size: 20, weight: 400, fam: 'body', color: '#6B5D4F' });
    // 계약 번호표 (b2)
    const tg = B[1] + .6;
    L.push({ k: 'tag', at: tg, x: 660, y: 560, text: '⑤', sub: 'API JSON' });
    L.push({ k: 'tag', at: tg + .25, x: 1545, y: 300, text: '⑤' });
    L.push({ k: 'tag', at: tg + .5, x: 2370, y: 985, text: '①', sub: '동작' });
    L.push({ k: 'tag', at: tg + .75, x: 2370, y: 750, text: '②', sub: '토큰' });
    L.push({ k: 'tag', at: tg + 1, x: 1580, y: 455, text: '③', sub: 'generate' });
    L.push({ k: 'tag', at: tg + 1.25, x: 1580, y: 830, text: '④', sub: 'score' });
    L.push({ k: 'note', at: tg + 1.6, x: 1180, y: 1188, w: 1170, h: 110, title: '계약 ①~⑤ — docs/contracts.md · 형식을 바꿀 때는 팀 승인', lines: [], fill: '#FFF3C4' });
    return L;
  }
  return {
    id: 'classes', name: '클래스 다이어그램',
    beats: B,
    camera: [{ at: 0, pos: [0, .5, 9.3], tgt: [0, .5, 1] }],
    enter() {
      D = D || new Diagram(8, 4.5, items());      // 한 번 만든 판은 다시 쓴다 (장면을 오갈 때 멈칫하지 않게)
      D.group.position.set(0, .5, 1); stage.root.add(D.group);
      stage.disc.visible = false;
      const full = D.frame(0, 0, 2400, 1350), be = D.frame(690, 60, 840, 1290), ai = D.frame(1520, 60, 880, 1300);
      this.camera = [{ at: 0, ...full }, { at: B[0] + 2.4, ...be, dur: 2 }, { at: B[1] + 2.4, ...ai, dur: 2 }];
    },
    update(t) {
      D.group.scale.setScalar(Math.max(.001, backOut(span(t, 0, .8))));
      D.update(t);
    },
    diagrams: () => [D],
  };
}
