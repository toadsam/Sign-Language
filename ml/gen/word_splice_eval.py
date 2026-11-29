"""문장 속 W: 단위를 무엇으로 만들지(word_source) 비교한다. 읽는 모델 점수 + 경계 튐 + 길이 + 시간.

  model        문장 모델이 통째로 (지금 서비스)
  exemplar     baseline.npz 대표 동작(실제 사람 동작)을 좌표로 끼움 (재훈 11-16)
  word_model   A. 단어 모델 동작을 좌표로 끼움
  word_tokens  B. 단어 모델 토큰을 문장 모델 토큰 자리에 고정하고 나머지를 문장 모델이 이어 씀

낱말: test 화자(REAL03, REAL12) 클립이 있고, 읽는 모델 · 문장 모델 · 단어 모델 · baseline.npz 에 모두 있는 W: 단위 --words 개.
  single    [W] 하나만 입력 (단어 하나 입력)
  sentence  heldout 문장(test 몫, 글로스 2개 이상)의 가운데에 W 를 넣은 문장. W 구간과 그 문장의 S: 구간을 읽는다.
            경계 튐(boundary_jerk)은 W 앞뒤 경계와 S: 끼리의 경계를 따로 낸다. 실제 문장 동작의 경계 튐도 참고로 낸다.
판정: 읽는 모델 top5 안의 낱말이 정답 WORD ID 이거나, 글로스 표 이름이 같으면 맞음(stage_table 과 같음).
생성은 서비스와 같다: 화자 지정 없이 학습 화자 medoid, 문장 run generator.json 의 sampling.

ml/ 에서:
  python -m gen.word_splice_eval --run <문장 run> --word-run <단어 GPT 묶음> --recog <읽는 모델 run> \\
      --table <글로스 표 v2> --tokens /data/runs/tokens_e5.json --meta /data/full_all/meta.jsonl \\
      --split splits/full_sen.json --sen-val gen/splits/sen_val_v1.json --out <json> [--samples <폴더>]
"""
import argparse
import json
from pathlib import Path
import random
import time

import numpy as np
import torch

from gen.sentence_data import load_inputs, select
from gen.sentence_eval import real_segments
from gen.sentence_generator import WORD_SOURCES, load_sentence_generator, load_word_fn
from gen.sentence_motion import boundary_jerk


def pick_words(gen, rec_items, tokens, count, seed):
    test = {}
    for t in tokens["clips"].values():
        if t["type"] == "WORD" and t["signer"] in ("REAL03", "REAL12"):
            test.setdefault(t["item"], []).append(t)
    cands = sorted(i for i in test if gen.known([f"W:{i}"])[0] and i in rec_items
                   and f"W:{i}" in gen.baseline["motions"])
    random.Random(seed).shuffle(cands)
    return cands[:count]


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for k in ("run", "word-run", "recog", "table", "tokens", "meta", "split", "sen-val", "out"):
        ap.add_argument(f"--{k}", required=True)
    ap.add_argument("--words", type=int, default=100)
    ap.add_argument("--seed", type=int, default=1115)
    ap.add_argument("--sources", nargs="+", default=list(WORD_SOURCES))
    ap.add_argument("--samples", default=None, help="뷰어용 동작 npy 를 저장할 폴더 (문장 앞 5개)")
    ap.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    a = ap.parse_args(argv)
    from recog.infer import Recognizer
    t0 = time.time()
    gen = load_sentence_generator(a.run, a.device)
    word_fn = load_word_fn(a.word_run, a.device, gen.decoder)
    rec = Recognizer(a.recog, device=a.device)
    units = json.loads(Path(a.table).read_text(encoding="utf-8"))["units"]
    items_of = {}
    for u, info in units.items():
        if u.startswith("W:") and isinstance(info.get("name"), str):
            items_of.setdefault(info["name"], set()).add(u[2:])
    name = lambda u: (units.get(u) or {}).get("name") or u[2:]
    tokens, metas, split, sen_val, _ = load_inputs(a.tokens, a.meta, a.split, a.sen_val)
    sel = select(tokens, metas, split, sen_val)
    words = pick_words(gen, set(rec.items), tokens, a.words, a.seed)
    sentences, seen = [], set()
    for r in sel["test"]:
        us = tuple(s[0] for s in r["segments"])
        if len(us) >= 2 and us not in seen and not gen.known(list(us))[1]:
            seen.add(us)
            sentences.append(r)
    random.Random(a.seed).shuffle(sentences)

    def judge(motion, s, e, unit):
        nm = name(unit)
        ok_items = items_of.get(nm, set()) | ({unit[2:]} if unit.startswith("W:") else set())
        if not ok_items:
            return None
        top = [w for w, _ in rec.score(motion, active=(s, e - 1))["top5"]]
        hits = [w in ok_items or name(f"W:{w}") == nm for w in top]
        return hits[0], any(hits)

    real_jerk = []
    for r in sentences[:len(words)]:
        m = gen.decode(r["tokens"])
        rs = real_segments(r, len(m))
        real_jerk += boundary_jerk(m, rs)

    gen.word_fn = word_fn
    out = {"words": len(words), "sentences": len(sentences), "guidance": gen.guidance,
           "real_sentence_boundary_jerk": float(np.mean(real_jerk)), "sources": {}}
    samples = Path(a.samples) if a.samples else None
    for source in a.sources:
        gen.word_source = source
        rows = {"single": [], "w_in_sentence": [], "s_in_sentence": []}
        jerk_w, jerk_s, frames_w, secs = [], [], [], []
        for k, item in enumerate(words):
            u = f"W:{item}"
            o = gen.generate([u], None, a.seed + k)
            w = o["segments"][0]
            rows["single"].append(judge(o["motion"], w["start"], w["end"], u))
            base = [s[0] for s in sentences[k % len(sentences)]["segments"]]
            mid = len(base) // 2
            seq = base[:mid] + [u] + base[mid:]
            if torch.cuda.is_available():
                torch.cuda.synchronize()
            t = time.time()
            o = gen.generate(seq, None, a.seed + k)
            if torch.cuda.is_available():
                torch.cuda.synchronize()
            secs.append(time.time() - t)
            segs = [(s["unit"], s["start"], s["end"]) for s in o["segments"]]
            jumps = boundary_jerk(o["motion"], segs)
            for b, j in enumerate(jumps):  # 경계 b = segs[b] → segs[b+1]
                (jerk_w if mid - 1 <= b <= mid else jerk_s).append(j)
            for i, (unit, s, e) in enumerate(segs):
                res = judge(o["motion"], s, e, unit)
                if res is not None:
                    rows["w_in_sentence" if i == mid else "s_in_sentence"].append(res)
            frames_w.append(segs[mid][2] - segs[mid][1])
            if samples is not None and k < 5:
                samples.mkdir(parents=True, exist_ok=True)
                np.save(samples / f"{k}_{source}.npy", o["motion"].astype(np.float32))
                (samples / f"{k}_{source}.json").write_text(json.dumps(
                    {"units": seq, "names": [name(x) for x in seq], "segments": o["segments"]},
                    ensure_ascii=False), encoding="utf-8")
        rate = lambda xs, i: round(100 * float(np.mean([x[i] for x in xs if x is not None])), 1)
        out["sources"][source] = {
            **{f"{k}_top1": rate(v, 0) for k, v in rows.items()},
            **{f"{k}_top5": rate(v, 1) for k, v in rows.items()},
            "s_in_sentence_n": sum(x is not None for x in rows["s_in_sentence"]),
            "jerk_w_boundary": round(float(np.mean(jerk_w)), 4), "jerk_s_boundary": round(float(np.mean(jerk_s)), 4),
            "w_frames": round(float(np.mean(frames_w)), 1), "sentence_seconds": round(float(np.mean(secs)), 3)}
        print(json.dumps({source: out["sources"][source]}, ensure_ascii=False), flush=True)
    out["seconds"] = round(time.time() - t0, 1)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: v for k, v in out.items() if k != "sources"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
