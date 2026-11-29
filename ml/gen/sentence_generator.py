"""문장 GPT 추론: 동작 단위 열 → 동작 (공유 인터페이스 ②).

설계 참고: sign-motion-gloss (코드 복사 없음)

  gen = load_sentence_generator("/data/runs/sent_gpt_<태그>", device="cuda")
  out = gen.generate(["S:서울", "W:WORD0123"], signer=None, seed=0)
  # {"fps": 30, "motion": [T, 125, 3] float32, "tokens": [...],
  #  "segments": [{"unit", "start", "end"}],   프레임, end는 포함하지 않음, 연결 · 휴지 구간은 빠짐
  #  "source": "model" | "baseline", "unknown_units": [...]}  학습에 없는 단위(빼고 만든다)

모델: 일정표(단위 길이 = 학습 몫 중앙값, 연결 · 앞뒤 휴지 = 중앙값 토큰 수)를 만들고 자기회귀로 토큰을 쓴 뒤
VQ 디코더로 한 번에 복원한다. signer=None이면 학습 화자 전부 × per_signer개를 만들어 서로 가장 비슷한 것
(medoid, 55점 프레임 거리)을 고른다. 정답은 보지 않는다. 화자 이름을 주면 그 화자 조건으로 하나 만든다.
기준선 A(mode="baseline"): run 폴더 baseline.npz의 단위 대표 동작을 이어 붙이고 사이를 직선 보간한다.

2026-11-16 재훈 (통합, 브랜치 jjh-accuracy): word_source="exemplar" 선택지.
  낱말 데이터에서 온 단위(W:)를 모델이 만들면 읽는 모델이 1%만 원래 낱말로 읽었다(대표 동작은 86%, docs/ai-log/jaehun.md 11-16).
  그래서 이 선택지를 켜면 문장은 지금처럼 모델이 통째로 만들고, W: 단위 구간만 baseline.npz의 대표 동작으로 바꿔 끼운다.
  S: 단위와 휴지 · 얼굴은 모델이 만든 그대로다. 끼운 자리 앞뒤는 손목이 움직일 거리에 맞춘 길이로 직선 보간한다.
  이때 motion 길이는 tokens × down 과 달라진다(tokens 는 모델이 쓴 것 그대로 돌려준다). 기본값 "model"은 예전과 똑같다.
  word_trim 기본값 0.1 은 재서 고른 값이다: 문장 안 W 구간이 읽힌 비율이 0 → 95%, 0.1 → 93%, 0.2 → 77% 였고,
  구간 길이는 73 → 62 → 58 프레임이었다. 0.1 이 거의 그대로 읽히면서 손이 쉬는 시간을 줄인다.

2026-11-29 지헌: W: 단위를 단어 모델(단어 GPT 묶음, word_run_dir)로 만드는 선택지 두 개.
  문장 모델이 W: 단위를 만들면 1%인데, 같은 낱말을 단어 모델(d384 g2 12명×2)이 만들면 84%가 읽혔다(ai-log 11-28).
  word_model   A. 좌표 끼우기. 문장은 모델이 통째로 만들고, W: 구간만 단어 모델 동작(앞뒤 쉬는 부분을 word_trim으로 뺀 것)으로
               바꿔 끼운다. 끼우는 방법은 exemplar와 같고(splice_exemplars), 앞뒤 이음은 직선 대신 앞뒤 속도를 잇는
               곡선(smooth=True, 3차 Hermite)이다.
  word_tokens  B. 토큰 끼우기. 단어 모델 토큰(앞뒤 쉬는 부분을 뺀 것)을 일정표의 W: 자리에 고정하고, 문장 모델이 나머지
               (휴지 · 연결 · S: 단위)를 그 토큰을 보며 이어 쓴다. 디코더가 한 번에 복원하므로 motion 길이 = tokens × down.
               연결은 부드럽지만 디코더가 앞뒤 토큰을 섞어 복원해 W 구간이 흐려진다(11-29 측정: 혼자 복원 85% →
               앞뒤 토큰 4개만 붙여도 17.5%).
  두 모델이 같은 자모표(E5)를 써야 한다(불러올 때 코드북을 비교한다). 단어 모델에 없는 W: 단위는 문장 모델 것 그대로다.

2026-11-29 지헌: 예가 적은 S: 단위를 실제 사람 토큰으로 고정하는 선택지 (s_tokens).
  학습 몫에 예가 적은 S: 단위(예: 만나다 11개)는 모델이 모양을 못 외워 앞뒤 낱말에 따라 흔들렸다(「다음에 카페에서 만나다」의
  만나다가 알아볼 수 없게 나옴). s_tokens.json(build_s_tokens.py: 학습 몫 실제 구간 중 대표 하나의 토큰)을 주면
  학습 예가 s_token_max_count 개 미만인 S: 단위 자리를 그 토큰으로 고정하고, 나머지(휴지 · 연결 · 다른 단위)는 모델이
  이어 쓴다. word_tokens 와 같은 토큰 고정이다. 주지 않으면 예전과 똑같다.
"""
import json
from pathlib import Path

import numpy as np
import torch

from gen.sentence_data import encode_condition, make_schedule, sha256_path
from gen.sentence_gpt import SentenceGPT
from gen.sentence_motion import BODY_HANDS, WRISTS, concat_with_interp

# 끼운 자리 앞뒤를 잇는 직선 보간 길이: 손목이 어깨너비 1만큼 움직이면 8프레임, 3~14프레임 사이
BRIDGE_PER_UNIT, BRIDGE_MIN, BRIDGE_MAX = 8.0, 3, 14
MIN_ACTIVE = 8
WORD_SOURCES = ("model", "exemplar", "word_model", "word_tokens")
WORD_MODEL_SOURCES = ("word_model", "word_tokens")


def active_span(clip, trim):
    """대표 동작 [t, 55, 3]에서 손이 쉬는 자리에 머무는 앞뒤를 뺀 구간 (start, end_exclusive).

    낱말 데이터의 클립은 손을 내린 자세에서 시작해 내린 자세로 끝난다. 문장 속에 그대로 끼우면 낱말마다 손이
    내려갔다 올라온다. 앞은 첫 프레임, 뒤는 끝 프레임의 손목 자리를 "쉬는 자리"로 보고, 가장 멀리 간 거리의
    trim 배보다 가까운 앞뒤를 뺀다. trim 이 0 이면 통째로 쓴다."""
    clip = np.asarray(clip, dtype=np.float32)
    n = len(clip)
    if trim <= 0 or n < MIN_ACTIVE:
        return 0, n
    wrists = clip[:, list(WRISTS)]
    lead = np.linalg.norm(wrists - wrists[0], axis=-1).max(-1)
    tail = np.linalg.norm(wrists - wrists[-1], axis=-1).max(-1)
    reach = float(max(lead.max(), tail.max()))
    if reach < 1e-6:
        return 0, n
    start = int(np.argmax(lead > trim * reach))
    end = n - int(np.argmax(tail[::-1] > trim * reach))
    return (start, end) if end - start >= MIN_ACTIVE else (0, n)


def splice_exemplars(motion, segs, clips, trim=0.0, smooth=False):
    """모델이 만든 문장 motion [T, 125, 3]에서 clips {구간 번호: 대표 동작 [t, 55, 3]}의 구간만 바꿔 끼운다.

    → (새 motion, 새 segments). 바꾼 구간의 얼굴은 모델이 만든 그 구간의 얼굴을 길이에 맞춰 쓴다.
    끼운 조각의 앞뒤에는 보간 프레임이 들어가고, 그 프레임은 어느 구간에도 들지 않는다.
    smooth=False 는 직선 보간(재훈 11-16), True 는 앞 조각 끝 속도와 뒤 조각 시작 속도를 잇는 3차 Hermite 곡선이다
    (직선은 이음 순간 속도가 갑자기 바뀌어 손목이 튄다)."""
    motion = np.asarray(motion, dtype=np.float32)
    pieces, out, cursor, prev_end, pending = [], [], 0, 0, False
    wrists = list(WRISTS)

    def push(x):
        nonlocal cursor
        if len(x):
            pieces.append(np.asarray(x, dtype=np.float32))
            cursor += len(x)

    def bridge(nxt):
        """nxt = 이어질 조각 (첫 프레임이 목표)."""
        if not pieces:
            return
        last, target = pieces[-1][-1], nxt[0]
        dist = float(np.linalg.norm(target[wrists] - last[wrists], axis=-1).max())
        n = int(np.clip(np.ceil(dist * BRIDGE_PER_UNIT), BRIDGE_MIN, BRIDGE_MAX))
        w = np.linspace(0, 1, n + 2, dtype=np.float32)[1:-1, None, None]
        if not smooth:
            push(last[None] * (1 - w) + target[None] * w)
            return
        span = n + 1  # 프레임 간격 수. 속도(프레임당)를 곡선 변수 기준으로 바꾼다
        v0 = (last - pieces[-1][-2]) * span if len(pieces[-1]) >= 2 else np.zeros_like(last)
        v1 = (nxt[1] - nxt[0]) * span if len(nxt) >= 2 else np.zeros_like(last)
        h00, h10 = 2 * w ** 3 - 3 * w ** 2 + 1, w ** 3 - 2 * w ** 2 + w
        h01, h11 = -2 * w ** 3 + 3 * w ** 2, w ** 3 - w ** 2
        push(h00 * last[None] + h10 * v0[None] + h01 * target[None] + h11 * v1[None])

    for i, seg in enumerate(segs):
        a, b = int(seg["start"]), int(seg["end"])
        if i not in clips:
            part = motion[prev_end:b]
            if pending and len(part):
                bridge(part)
            push(part)
            out.append({"unit": seg["unit"], "start": cursor - (b - a), "end": cursor})
            pending = False
        else:
            head = motion[prev_end:a]
            if len(head):
                if pending:
                    bridge(head)
                push(head)
            clip = np.asarray(clips[i], dtype=np.float32)
            s, e = active_span(clip, trim)
            body = clip[s:e]
            piece = motion[np.linspace(a, b - 1, len(body)).round().astype(int)].copy()
            piece[:, BODY_HANDS] = body
            bridge(piece)
            start = cursor
            push(piece)
            out.append({"unit": seg["unit"], "start": start, "end": cursor})
            pending = True
        prev_end = b
    tail = motion[prev_end:]
    if len(tail):
        if pending:
            bridge(tail)
        push(tail)
    return np.concatenate(pieces, 0).astype(np.float32), out


class SentenceGenerator:
    def __init__(self, model, vocab, signers, context, stats, decoder, device="cpu", baseline=None,
                 mode="model", top_k=10, temperature=1.0, guidance=1.0, per_signer=1, down=4,
                 word_source="model", word_trim=0.1, word_fn=None, s_tokens=None):
        """word_fn(WORD ID, seed) → (동작 [t, 125, 3], 토큰 목록) 또는 None(그 낱말을 못 만듦). word_model · word_tokens 용."""
        if mode not in ("model", "baseline"):
            raise ValueError("mode must be model or baseline")
        if word_source not in WORD_SOURCES:
            raise ValueError(f"word_source must be one of {WORD_SOURCES}")
        if word_source == "exemplar" and baseline is None:
            raise ValueError("word_source exemplar needs baseline.npz")
        if word_source in WORD_MODEL_SOURCES and word_fn is None:
            raise ValueError(f"word_source {word_source} needs a word model (word_run_dir)")
        if mode == "baseline" and baseline is None:
            raise ValueError("baseline mode needs baseline.npz")
        self.model, self.vocab, self.signers, self.context = model, vocab, signers, context
        self.stats, self.decoder, self.device, self.baseline = stats, decoder, torch.device(device), baseline
        self.mode, self.top_k, self.temperature, self.guidance = mode, top_k, temperature, guidance
        self.per_signer, self.down = per_signer, down
        self.word_source, self.word_trim, self.word_fn = word_source, float(word_trim), word_fn
        self.s_tokens = {u: list(t) for u, t in (s_tokens or {}).items() if u.startswith("S:") and t}

    def known(self, units):
        if self.mode == "baseline":
            ok = lambda u: u in self.baseline["motions"]
        else:
            ok = lambda u: u in self.vocab and u in self.stats["unit_tokens"] and not u.startswith("<")
        return [u for u in units if ok(u)], [u for u in units if not ok(u)]

    def condition_tensors(self, schedules, signer_ids):
        """일정표 목록 → (조건 [B, L] 다섯 개, signer [B], 길이 목록). 짧은 것은 뒤를 채운다(인과적이라 무관)."""
        L = max(len(c) for c, _, _ in schedules)
        arr = np.zeros((5, len(schedules), L), dtype=np.int64)
        arr[1:3] = 1
        for i, (cond, phase, _) in enumerate(schedules):
            cur, prev, nxt = encode_condition(cond, self.vocab, self.context)
            ph = np.asarray(phase, dtype=np.int64)
            n = len(cond)
            arr[0, i, :n], arr[1, i, :n], arr[2, i, :n] = cur, prev, nxt
            arr[3, i, :n], arr[4, i, :n] = ph[:, 0], ph[:, 1]
        t = [torch.from_numpy(a).to(self.device) for a in arr]
        return t, torch.tensor(signer_ids, dtype=torch.long, device=self.device), [len(s[0]) for s in schedules]

    @torch.no_grad()
    def sample_tokens(self, schedules, signer_ids, seed=None, forced=None):
        """forced: 일정표마다 위치별 고정 토큰 목록(-1은 뽑기) 또는 None."""
        conds, sig, lengths = self.condition_tensors(schedules, signer_ids)
        fixed = None
        if forced is not None:
            arr = np.full((len(schedules), max(lengths)), -1, dtype=np.int64)
            for i, f in enumerate(forced):
                if f is not None:
                    arr[i, :len(f)] = f
            fixed = torch.from_numpy(arr).to(self.device)
        devices = [self.device.index or 0] if self.device.type == "cuda" else []
        with torch.random.fork_rng(devices=devices):
            if seed is not None:
                torch.manual_seed(seed)
            out = self.model.generate(*conds, sig, top_k=self.top_k, temperature=self.temperature,
                                      guidance=self.guidance, forced=fixed)
        return [row[:n] for row, n in zip(out.tolist(), lengths)]

    @torch.no_grad()
    def decode(self, tokens):
        m = self.decoder.decode(torch.tensor([tokens], dtype=torch.long, device=self.device))
        return m[0].float().cpu().numpy().reshape(-1, 125, 3)

    def _baseline(self, units):
        parts = [self.baseline["motions"][u] for u in units]
        body, spans = concat_with_interp(parts, int(self.baseline["gap"]))
        motion = np.repeat(self.baseline["rest"][None], len(body), 0).copy()
        motion[:, BODY_HANDS] = body
        segs = [{"unit": u, "start": int(a), "end": int(b)} for u, (a, b) in zip(units, spans)]
        return motion.astype(np.float32), [], segs

    def _word_parts(self, units, seed):
        """W: 단위 → {"motion": 단어 모델 동작 [t, 125, 3], "tokens": 앞뒤 쉬는 부분을 뺀 토큰}. 같은 단위는 한 번만 만든다."""
        parts = {}
        for k, unit in enumerate(dict.fromkeys(u for u in units if u.startswith("W:"))):
            got = self.word_fn(unit[2:], None if seed is None else seed + k)
            if got is None:
                continue
            motion, tokens = np.asarray(got[0], dtype=np.float32).reshape(-1, 125, 3), list(got[1])
            s, e = active_span(motion[:, BODY_HANDS], self.word_trim)
            t0, t1 = s // self.down, -(-e // self.down)
            parts[unit] = {"motion": motion, "tokens": tokens[t0:t1] or tokens}
        return parts

    def generate(self, units, signer=None, seed=None):
        units = list(units)
        known, unknown = self.known(units)
        if not known:
            return {"fps": 30, "motion": np.zeros((0, 125, 3), np.float32), "tokens": [], "segments": [],
                    "source": self.mode, "unknown_units": unknown}
        if self.mode == "baseline":
            motion, tokens, segs = self._baseline(known)
            return {"fps": 30, "motion": motion, "tokens": tokens, "segments": segs, "source": "baseline",
                    "unknown_units": unknown}
        words = self._word_parts(known, seed) if self.word_source in WORD_MODEL_SOURCES else {}
        fixed = {u: p["tokens"] for u, p in words.items()} if self.word_source == "word_tokens" else {}
        fixed.update({u: self.s_tokens[u] for u in known if u in self.s_tokens})
        forced = None
        if fixed:
            schedule = make_schedule(known, self.stats, unit_tokens={u: len(t) for u, t in fixed.items()})
            forced = [-1] * len(schedule[0])
            for u, t0, t1 in schedule[2]:
                if u in fixed:
                    forced[t0:t1] = fixed[u]
        else:
            schedule = make_schedule(known, self.stats)
        if signer is not None:
            if signer not in self.signers:
                raise ValueError(f"untrained signer: {signer}")
            names = [signer]
        else:
            names = sorted(self.signers) * self.per_signer
        seqs = self.sample_tokens([schedule] * len(names), [self.signers[n] for n in names], seed,
                                  None if forced is None else [forced] * len(names))
        motions = [self.decode(s) for s in seqs]
        pick = 0
        if len(motions) > 1:
            x = torch.from_numpy(np.stack(motions)[:, :, BODY_HANDS])
            pick = int((x[:, None] - x[None]).norm(dim=-1).mean(dim=(2, 3)).sum(1).argmin())
        segs = [{"unit": u, "start": t0 * self.down, "end": t1 * self.down} for u, t0, t1 in schedule[2]]
        motion = motions[pick].astype(np.float32)
        if self.word_source == "exemplar":
            # 낱말 데이터에서 온 단위만 대표 동작으로 바꿔 끼운다 (대표 동작이 없는 단위는 모델 것 그대로)
            clips = {i: self.baseline["motions"][s["unit"]] for i, s in enumerate(segs)
                     if s["unit"].startswith("W:") and s["unit"] in self.baseline["motions"]}
            if clips:
                motion, segs = splice_exemplars(motion, segs, clips, self.word_trim)
        elif self.word_source == "word_model" and words:
            # 단어 모델 동작은 아직 앞뒤 쉬는 부분이 붙어 있다. splice_exemplars가 word_trim으로 뺀다.
            clips = {i: words[s["unit"]]["motion"][:, BODY_HANDS] for i, s in enumerate(segs) if s["unit"] in words}
            motion, segs = splice_exemplars(motion, segs, clips, self.word_trim, smooth=True)
        return {"fps": 30, "motion": motion, "tokens": seqs[pick], "segments": segs,
                "source": "model", "unknown_units": unknown}


def load_model(path, device="cpu"):
    ck = torch.load(path, map_location="cpu", weights_only=True)
    if ck.get("kind") != "sentence_gpt":
        raise ValueError("not a sentence_gpt checkpoint")
    c = ck["config"]
    model = SentenceGPT(len(ck["units"]), ck["nb_code"], c["d"], c["layers"], c["heads"], c["max_len"],
                        len(ck["signers"]), c["dropout"])
    model.load_state_dict(ck["model"])
    return model.to(device).eval(), ck


def load_baseline(path):
    z = np.load(path, allow_pickle=False)
    units = json.loads(str(z["units"]))
    return {"motions": {u: z[f"m{i}"] for i, u in enumerate(units)}, "rest": z["rest"], "gap": int(z["gap"])}


def save_baseline(path, table, rest, gap):
    """table {unit: (동작 [t, 55, 3], info)}, rest [125, 3] (얼굴을 채울 자세), gap = 연결 보간 프레임 수."""
    units = sorted(table)
    arrays = {f"m{i}": table[u][0].astype(np.float32) for i, u in enumerate(units)}
    np.savez_compressed(path, units=json.dumps(units, ensure_ascii=False), rest=np.asarray(rest, np.float32),
                        gap=np.int64(gap), **arrays)


def load_word_fn(word_run_dir, device, decoder):
    """단어 GPT 묶음 → word_fn(WORD ID, seed). 문장 모델과 같은 자모표(코드북)인지 확인한다."""
    from gen.infer import Generator
    adapter = Generator(str(word_run_dir), device=device)._adapter
    if getattr(adapter, "kind", None) != "word_gpt":
        raise ValueError("word_run_dir must be a word_gpt bundle")
    same = (adapter.down == decoder.down and adapter.nb_code == decoder.quantizer.nb_code and torch.equal(
        adapter.decoder.quantizer.codebook.detach().cpu(), decoder.quantizer.codebook.detach().cpu()))
    if not same:
        raise ValueError("word model and sentence model use different VQ decoders")

    def word_fn(item, seed):
        if item not in adapter.classes:
            return None
        out = adapter.generate([item], seed, word_id=True)
        return out["motion"], out["tokens"]
    return word_fn


def load_s_tokens(path, decoder, vq_sha256=None, max_count=50):
    """s_tokens.json → {S: 단위: 토큰}. 학습 예가 max_count 개 미만인 단위만. 같은 자모표로 만든 것인지 확인한다."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if data.get("kind") != "s_tokens":
        raise ValueError("not an s_tokens file")
    if data["down"] != decoder.down or data["nb_code"] != decoder.quantizer.nb_code:
        raise ValueError("s_tokens made with a different VQ decoder")
    if vq_sha256 and data.get("vq_sha256") and data["vq_sha256"] != vq_sha256:
        raise ValueError("s_tokens VQ hash differs from the sentence run")
    return {u: v["tokens"] for u, v in data["units"].items() if v["count"] < max_count}


def load_sentence_generator(run_dir, device="cpu", mode="model", vq_path=None, word_run_dir=None,
                            s_tokens_path=None, s_token_max_count=50, **sampling):
    """run 폴더 → SentenceGenerator. vq_path를 주면 generator.json의 경로 대신 쓴다(해시는 그대로 확인).
    word_run_dir: 단어 GPT 묶음 폴더 (word_source가 word_model · word_tokens일 때 필요).
    s_tokens_path: s_tokens.json (주면 학습 예가 s_token_max_count 개 미만인 S: 단위를 실제 사람 토큰으로 고정).

    sampling: top_k(10), temperature(1.0), guidance(1.0), per_signer(1), word_source("model"), word_trim(0.1).
    generator.json에 "sampling"이 있으면 그것을 기본으로 쓰고, 인자로 준 값이 우선한다(서버는 인자를 못 넘김)."""
    from vq.model import load_vqvae
    run = Path(run_dir)
    meta = json.loads((run / "generator.json").read_text(encoding="utf-8"))
    sampling = {**(meta.get("sampling") or {}), **sampling}
    vocab_file = json.loads((run / "vocab.json").read_text(encoding="utf-8"))
    stats = json.loads((run / "schedule.json").read_text(encoding="utf-8"))
    vq = Path(vq_path or meta["vq_checkpoint"])
    if meta.get("vq_sha256") and sha256_path(vq) != meta["vq_sha256"]:
        raise ValueError("VQ decoder hash differs from training run")
    decoder, _ = load_vqvae(str(vq))
    decoder = decoder.to(device).eval()
    if decoder.down != vocab_file["down"]:
        raise ValueError("decoder down mismatch")
    baseline = load_baseline(run / "baseline.npz") if (run / "baseline.npz").exists() else None
    model, ck = (None, None) if mode == "baseline" else load_model(run / meta.get("checkpoint", "model.pt"), device)
    if model is not None and (ck["units"] != vocab_file["units"] or ck["nb_code"] != decoder.quantizer.nb_code):
        raise ValueError("checkpoint / vocab / decoder mismatch")
    word_fn = None
    if mode == "model" and sampling.get("word_source") in WORD_MODEL_SOURCES:
        if not word_run_dir:
            raise ValueError(f"word_source {sampling['word_source']} needs word_run_dir")
        word_fn = load_word_fn(word_run_dir, device, decoder)
    s_tokens = None
    if s_tokens_path:
        s_tokens = load_s_tokens(s_tokens_path, decoder, meta.get("vq_sha256"), int(s_token_max_count))
    return SentenceGenerator(model, vocab_file["units"], vocab_file["signers"], vocab_file["context"], stats,
                             decoder, device, baseline, mode, down=vocab_file["down"], word_fn=word_fn,
                             s_tokens=s_tokens, **sampling)
