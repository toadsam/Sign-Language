"""예가 적은 S: 단위를 실제 사람 토큰으로 고정했을 때 비교 (2026-11-29 지헌). 읽는 모델은 S: 낱말을 거의 모르므로
(3,000단어가 낱말 데이터 기준) 실제 동작과의 거리(DTW, 55점)와 문맥에 따른 흔들림으로 잰다.

  heldout   heldout 문장(학습에 없음) 중 예가 적은 S: 단위가 든 것을 그대로 만들어, 그 단위 구간을 실제 사람 구간과 비교
            (rare_dtw: 낮을수록 실제와 가깝다), 다른 단위 구간(other_dtw: 건드리지 않은 쪽이 나빠지지 않았는지), 경계 튐
  context   예가 적은 S: 단위 하나를 서로 다른 문맥 4개(혼자 · heldout 문장 앞 · 가운데 · 끝)에 넣어
            그 구간끼리의 거리(spread: 낮을수록 문맥에 덜 흔들린다)

  python -m gen.s_tokens_eval --run <문장 run> --s-tokens s_tokens.json --word-run <단어 묶음> --tokens ... --meta ...
      --split ... --sen-val ... --out result.json [--limits 0 20 50]
"""
import argparse
import itertools
import json
import random
import time
from pathlib import Path

import numpy as np

from gen.sentence_data import load_inputs, select
from gen.sentence_eval import real_segments
from gen.sentence_generator import load_s_tokens, load_sentence_generator, load_word_fn
from gen.sentence_motion import as_points, boundary_jerk, dtw_distance


def seg_tuples(out):
    return [(s["unit"], s["start"], s["end"]) for s in out["segments"]]


def heldout(gen, rows, rare, seed):
    rare_d, other_d, jerks = [], [], []
    for k, r in enumerate(rows):
        units = [s[0] for s in r["segments"]]
        out = gen.generate(units, None, seed + k)
        real = gen.decode(r["tokens"])
        m, rm = as_points(out["motion"]), as_points(real)
        for (u, a, b), (_, c, d) in zip(seg_tuples(out), real_segments(r, len(real))):
            dist = dtw_distance(m[a:b], rm[c:d])
            if dist is not None:
                (rare_d if u in rare else other_d).append(dist)
        jerks += boundary_jerk(out["motion"], seg_tuples(out))
    return {"rare_dtw": round(float(np.mean(rare_d)), 4), "rare_n": len(rare_d),
            "other_dtw": round(float(np.mean(other_d)), 4), "other_n": len(other_d),
            "jerk": round(float(np.mean(jerks)), 4)}


def contexts_for(unit, sents, k):
    base = [s[0] for s in sents[k % len(sents)]["segments"]]
    mid = len(base) // 2
    return [[unit], [unit] + base, base[:mid] + [unit] + base[mid:], base + [unit]]


def context_spread(gen, units, sents, seed, keep=None):
    spreads = []
    for k, u in enumerate(units):
        parts = []
        for j, seq in enumerate(contexts_for(u, sents, k)):
            out = gen.generate(seq, None, seed + 10 * k + j)
            hit = [x for x in out["segments"] if x["unit"] == u]
            if not hit:
                continue
            s = hit[0]
            parts.append(as_points(out["motion"])[s["start"]:s["end"]])
            if keep is not None:
                keep.append((u, seq, out))
        d = [dtw_distance(a, b) for a, b in itertools.combinations(parts, 2)]
        d = [x for x in d if x is not None]
        if d:
            spreads.append(float(np.mean(d)))
    return {"spread": round(float(np.mean(spreads)), 4), "units": len(spreads)}


def main(argv=None):
    ap = argparse.ArgumentParser()
    for k in ("run", "s_tokens", "word_run", "tokens", "meta", "split", "sen_val", "out"):
        ap.add_argument("--" + k.replace("_", "-"), required=k != "word_run")
    ap.add_argument("--limits", type=int, nargs="+", default=[0, 20, 50])
    ap.add_argument("--rows", type=int, default=150)
    ap.add_argument("--units", type=int, default=40)
    ap.add_argument("--seed", type=int, default=1129)
    ap.add_argument("--device", default="cuda")
    a = ap.parse_args(argv)
    t00 = time.time()
    sampling = {"word_source": "word_tokens"} if a.word_run else {}
    gen = load_sentence_generator(a.run, a.device, **sampling, word_run_dir=a.word_run)
    full = load_s_tokens(a.s_tokens, gen.decoder, max_count=10 ** 9)
    counts = gen.stats["unit_count"]
    tokens, metas, split, sen_val, _ = load_inputs(a.tokens, a.meta, a.split, a.sen_val)
    sel = select(tokens, metas, split, sen_val)
    rare_all = {u for u in full if counts.get(u, 0) < max(a.limits)}
    rows = [r for r in sel["test"] if not gen.known([s[0] for s in r["segments"]])[1]]
    random.Random(a.seed).shuffle(rows)
    with_rare = [r for r in rows if any(s[0] in rare_all for s in r["segments"])][:a.rows]
    plain = [r for r in rows if len(r["segments"]) >= 2]
    units = sorted(rare_all)
    random.Random(a.seed).shuffle(units)
    units = units[:a.units]
    res = {"rows": len(with_rare), "units": units, "by_limit": {}}
    for lim in a.limits:
        gen.s_tokens = {u: t for u, t in full.items() if counts.get(u, 0) < lim}
        row = {"forced_units": len(gen.s_tokens), **heldout(gen, with_rare, rare_all, a.seed),
               **context_spread(gen, units, plain, a.seed)}
        res["by_limit"][str(lim)] = row
        print(lim, json.dumps(row), f"{time.time() - t00:.0f}s", flush=True)
    Path(a.out).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
