"""S: 단위마다 학습 몫 실제 사람 구간 중 대표 하나의 토큰 → s_tokens.json (2026-11-29 지헌).

예가 적은 S: 단위(만나다 11개 등)는 문장 모델이 모양을 못 외워 앞뒤 낱말에 따라 흔들린다. 서버가 이 파일을 받으면
그 자리를 실제 사람 토큰으로 고정하고 앞뒤 연결만 모델이 쓴다(sentence_generator.load_s_tokens).
대표 고르기는 기준선과 같다(build_baseline: 최대 32개 복원 → 55점 medoid, 정답을 보지 않는다). 학습 몫만 쓴다.

  python -m gen.build_s_tokens --run <문장 run> --tokens /data/runs/tokens_e5.json --meta <meta.jsonl> \\
      --split ml/splits/full_sen.json --sen-val ml/gen/splits/sen_val_v1.json --out <폴더>/s_tokens.json
"""
import argparse
import json
from pathlib import Path

from gen.sentence_data import load_inputs, select
from gen.sentence_generator import load_sentence_generator
from gen.sentence_motion import build_baseline


def token_span(start, end, down):
    """프레임 구간 [start, end) → 토큰 구간 [t0, t1) (끝은 올림)."""
    return start // down, -(-end // down)


def build(gen, rows, down, counts, log=print):
    clip_tokens = {r["clip"]: r["tokens"] for r in rows}
    units = sorted(u for u in counts if u.startswith("S:"))
    table = build_baseline(rows, down, gen.decode, units=units, log=log)
    out = {}
    for u in units:
        if u not in table:
            continue
        info = table[u][1]
        t0, t1 = token_span(info["start"], info["end"], down)
        tokens = clip_tokens[info["clip"]][t0:t1]
        if tokens:
            out[u] = {"tokens": [int(t) for t in tokens], "count": int(counts[u]), "clip": info["clip"],
                      "candidates": info["candidates"]}
    return out


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--tokens", required=True)
    ap.add_argument("--meta", required=True)
    ap.add_argument("--split", required=True)
    ap.add_argument("--sen-val", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--device", default="cuda")
    a = ap.parse_args(argv)
    gen = load_sentence_generator(a.run, a.device, word_source="model")
    tokens, metas, split, sen_val, sources = load_inputs(a.tokens, a.meta, a.split, a.sen_val)
    sel = select(tokens, metas, split, sen_val)
    down = int(tokens["down"])
    units = build(gen, sel["train"], down, gen.stats["unit_count"])
    run_meta = json.loads((Path(a.run) / "generator.json").read_text(encoding="utf-8"))
    data = {"kind": "s_tokens", "down": down, "nb_code": int(tokens["nb_code"]),
            "vq_sha256": run_meta.get("vq_sha256"), "run": str(a.run), **sources, "units": units}
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"S units {len(units)} → {a.out}")


if __name__ == "__main__":
    main()
