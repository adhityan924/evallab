import json
import unittest

import study
from store import mask
from retrieval import split_sentences


class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.run_data = json.loads(study.OUTPUT.read_text())
        self.cases = self.run_data["cases"]

    def test_inputs_and_model_files_match_record(self):
        for key, expected in study.provenance().items():
            self.assertEqual(self.run_data[key], expected)

    def test_questions_and_targets_independently_match_strata(self):
        self.assertEqual(len(self.cases), 21)
        self.assertEqual(len({c["id"] for c in self.cases}), 21)
        self.assertEqual(sum(c["critical"] for c in self.cases), 7)
        for split, expected in (("check", study.CHECK), ("dev", study.CASES)):
            self.assertEqual([(c["question"], c["target"]) for c in self.cases if c["split"] == split],
                             expected)

    def test_source_lines_and_extracted_answers(self):
        manuals = {p.stem: mask(p.read_text()).splitlines()
                   for p in (study.STRATA / "manuals").glob("*.md")}
        for case in self.cases:
            for path in study.PATHS:
                result = case[path]
                hit = result["hit"]
                lines = manuals[hit["key"]][hit["start"] - 1:hit["end"]]
                self.assertTrue(hit["excerpt"])
                self.assertIn(hit["excerpt"], "\n".join(lines))
                self.assertNotIn("embedding", hit)
                if result["abstained"]:
                    expected = case["target"] is None
                else:
                    self.assertTrue(result["answer"])
                    self.assertIn(result["answer"], hit["excerpt"])
                    expected = bool(case["target"]) and case["target"] in result["answer"]
                self.assertEqual(result["passed"], expected)

    def test_abstention_thresholds_and_latency_quantiles(self):
        for path in study.PATHS:
            summary = self.run_data["summary"][path]
            rows = [case[path] for case in self.cases]
            times = sorted(row["ms"] for row in rows)
            self.assertEqual(summary["median_ms"], times[10])
            self.assertEqual(summary["p95_ms"], times[19])
            self.assertEqual(summary["passed"], sum(row["passed"] for row in rows))
            for row in rows:
                hit = row["hit"]
                decline = hit["vector"] < .2
                if path == "candidate":
                    supported = (hit["score"] >= 0 and hit["sentence_score"] is not None and
                                 hit["sentence_score"] >= 0 and hit["sentence_vector"] >= .2)
                    if supported:
                        self.assertLess(hit["vector"], .2)
                        self.assertEqual(row["mode"], "Verified sentence")
                        self.assertIn(row["answer"], split_sentences(hit)[:24])
                    decline = ((decline and not supported) or hit["score"] < -2 or
                               row["mode"] == "Conflicting sources")
                else:
                    self.assertIsNone(hit["score"])
                self.assertEqual(row["abstained"], decline)

    def test_gate_rejects_regressions_and_critical_misses(self):
        original = study.release(self.cases)
        self.assertEqual(self.run_data["gate"], original["gate"])
        self.assertEqual(self.run_data["summary"], original["summary"])
        for case in self.cases:
            case["candidate"], case["baseline"] = case["baseline"], case["candidate"]
        reverse = study.release(self.cases)["gate"]
        self.assertFalse(reverse["passed"])
        self.assertIn("Candidate missed a critical case.", reverse["reasons"])
        self.assertIn("A previously passing case failed.", reverse["reasons"])

    def test_reject_missing_duplicate_reordered_and_changed_cases(self):
        for cases in (self.cases[:-1], self.cases + [self.cases[0]], self.cases[::-1]):
            with self.assertRaises(ValueError):
                study.release(cases)
        self.cases[0]["target"] = "replaced"
        with self.assertRaises(ValueError):
            study.release(self.cases)

    def test_reject_invalid_durations_and_altered_decisions(self):
        row = self.cases[0]["candidate"]
        for invalid in (float("nan"), float("inf"), -1, 0):
            row["ms"] = invalid
            with self.assertRaises(ValueError):
                study.release(self.cases)
        row["ms"] = self.cases[0]["baseline"]["ms"]
        row["passed"] = not row["passed"]
        with self.assertRaises(ValueError):
            study.release(self.cases)

    def test_phrase_alone_cannot_override_missing_evidence(self):
        row = self.cases[0]
        self.assertFalse(study.grade(row["target"], row["candidate"]["answer"], False,
                                     row["baseline"]["hit"])[0])
        self.assertFalse(study.grade(None, row["candidate"]["answer"], False,
                                     row["candidate"]["hit"])[0])
