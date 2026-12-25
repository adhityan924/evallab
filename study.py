"""Paired retrieval evaluation on Strata's frozen, public evidence only."""
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import ceil, isfinite
from pathlib import Path
from statistics import median
import sys
from tempfile import TemporaryDirectory
from time import perf_counter

HERE = Path(__file__).resolve().parent
STRATA = HERE.parent / "strata"
OUTPUT = HERE / "web" / "study.json"
DATASET = "8201b6c38428a230d9131d7640a0b383ac0d3bd595245c6715835ad06a511da4"
PATHS = ("baseline", "candidate")
MIN_CHECK_PCT, MAX_P95_MS = 95, 2000

sys.path.insert(0, str(STRATA))
from evaluate import CASES, CHECK
from fetch import MODELS, ROOT, digest
from retrieval import TITLES, ask, grounded, open_store
from models import Models


def provenance():
    files = [STRATA / "evaluate.py"] + [STRATA / "manuals" / (k + ".md") for k in sorted(TITLES)]
    if sha256(b"".join(p.read_bytes() for p in files)).hexdigest() != DATASET:
        raise ValueError("The approved questions or manuals changed. Review before recording.")
    versions = {}
    for task, (name, revision, expected) in MODELS.items():
        folder = ROOT / task
        if digest(folder / "model.safetensors") != expected:
            raise ValueError(f"Unexpected checkpoint for {name}")
        config = {f.name: digest(f) for f in sorted(folder.glob("*.json"))}
        versions[task] = dict(name=name, revision=revision, weights=expected, config=config)
    sources = [Path(__file__)] + [STRATA / f for f in ("store.py", "retrieval.py", "models.py")]
    manifest = dict(dataset=DATASET, models=versions, code={p.name: digest(p) for p in sources})
    fingerprint = sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()
    return dict(manifest, fingerprint=fingerprint)


def suite():
    for split, pairs in (("dev", CASES), ("check", CHECK)):
        for number, (question, target) in enumerate(pairs, 1):
            yield dict(id=f"{split[0].upper()}{number:02}", split=split, question=question,
                       target=target, critical=target is None or "rollback" in question.lower())


def dense(store, models, role, question):
    chunks = store.chunks(role)
    query = models.embed([question])[0]
    for p in chunks:
        p["vector"] = sum(a*b for a, b in zip(query, p.pop("embedding"), strict=True))
    hit = max(chunks, key=lambda p: p["vector"])
    abstained = hit["vector"] < .2
    if abstained:
        answer, mode = "I couldn't find enough evidence in the available documents.", "Insufficient evidence"
    else:
        answer, mode = grounded(question, hit, models)
    return dict(answer=answer, abstained=abstained, mode=mode, hits=[hit])


def grade(target, answer, abstained, hit):
    if target is None:
        if abstained:
            return True, "Unsupported question correctly declined."
        return False, "The manuals do not support this question. Expected an abstention."
    if abstained:
        if target in hit["excerpt"]:
            return False, "The leading passage contains the target phrase, but the answer was withheld."
        return False, "An answer was expected. The leading passage lacks the target phrase."
    if not answer or answer not in hit["excerpt"]:
        return False, "The answer is not a verbatim extract from the leading passage."
    if target not in answer:
        return False, ("The selected quote missed the target phrase." if target in hit["excerpt"]
                       else "The leading passage missed the target phrase.")
    return True, "The quote appears in the passage and contains the target phrase."


def measure(store, models, case, path):
    method = dense if path == "baseline" else ask
    start = perf_counter()
    response = method(store, models, "operator", case["question"])
    ms = round((perf_counter() - start) * 1000, 2)
    hit = response["hits"][0]
    passed, reason = grade(case["target"], response["answer"], response["abstained"], hit)
    fields = ("key", "title", "section", "start", "end", "excerpt", "vector", "score",
              "sentence_vector", "sentence_score")
    return dict(passed=passed, reason=reason, ms=ms, answer=response["answer"],
                mode=response["mode"], abstained=response["abstained"],
                hit={k: hit.get(k) for k in fields})


def metrics(cases, path):
    times = sorted(c[path]["ms"] for c in cases)
    return dict(total=len(cases), passed=sum(c[path]["passed"] for c in cases),
                dev_passed=sum(c[path]["passed"] for c in cases if c["split"] == "dev"),
                check_passed=sum(c[path]["passed"] for c in cases if c["split"] == "check"),
                critical_misses=sum(not c[path]["passed"] for c in cases if c["critical"]),
                abstained=sum(c[path]["abstained"] for c in cases),
                median_ms=median(times), p95_ms=times[ceil(.95 * len(times)) - 1])


def release(cases):
    if [{k: c[k] for k in expected} for c, expected in zip(cases, suite(), strict=True)] != list(suite()):
        raise ValueError("Wrong suite, order or labels")
    for case in cases:
        for path in PATHS:
            result = case[path]
            if not isfinite(result["ms"]) or result["ms"] <= 0:
                raise ValueError("Invalid measurement")
            check = grade(case["target"], result["answer"], result["abstained"], result["hit"])
            if (result["passed"], result["reason"]) != check:
                raise ValueError("Result disagrees with evidence")
    summary = {path: metrics(cases, path) for path in PATHS}
    candidate = summary["candidate"]
    reasons = []
    if candidate["critical_misses"]:
        reasons.append("Candidate missed a critical case.")
    if any(c["baseline"]["passed"] and not c["candidate"]["passed"] for c in cases):
        reasons.append("A previously passing case failed.")
    if 100 * candidate["check_passed"] < MIN_CHECK_PCT * len(CHECK):
        reasons.append(f"Check set pass rate is below {MIN_CHECK_PCT}%.")
    if candidate["p95_ms"] > MAX_P95_MS:
        reasons.append(f"Candidate p95 exceeds {MAX_P95_MS:,} ms.")
    return dict(summary=summary, gate=dict(min_check_pct=MIN_CHECK_PCT, max_p95_ms=MAX_P95_MS,
                                          passed=not reasons, reasons=reasons))


def main():
    manifest = provenance()
    models = Models()
    cases = list(suite())
    with TemporaryDirectory(dir=HERE) as work:
        store = open_store(Path(work) / "index.json", models)
        for path in PATHS:
            measure(store, models, cases[0], path)
        for n, case in enumerate(cases):
            for path in PATHS if n % 2 == 0 else reversed(PATHS):
                case[path] = measure(store, models, case, path)
            print(case["id"], *(case[path]["passed"] for path in PATHS), flush=True)
        result = release(cases)
        study = dict(**manifest, **result, cases=cases, manuals=len(TITLES),
                     passages=len(store.chunks("operator")), recorded=datetime.now(timezone.utc).isoformat())
        snapshot = Path(work) / "study.json"
        snapshot.write_text(json.dumps(study, ensure_ascii=False, indent=2, allow_nan=False) + "\n")
        snapshot.replace(OUTPUT)
        print(result)


if __name__ == "__main__":
    main()
