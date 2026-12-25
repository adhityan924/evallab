# EvalLab architecture

```mermaid
flowchart LR
  Manuals[Four frozen public manuals] --> Index[Private temporary JSON snapshot]
  Suite[21 existing questions] --> Pair[Paired local evaluation]
  Index --> Pair
  Pair --> A[Dense retrieval]
  Pair --> B[Hybrid retrieval with reranking]
  A --> Extract[Quote selector or abstention]
  B --> Extract
  B --> Sentence[Verify low-cosine passage by sentence]
  Sentence --> Judge
  Extract --> Judge[Verbatim evidence and phrase checks]
  Suite --> Judge
  Judge --> Policy[Quality and latency gates]
  Policy --> File[Validated study JSON]
  File --> Screen[Release review in browser]
```

Only the judge sees expected phrases. The measured paths use identical source passages, roles, embedding model and question text. Both share a quote selector. The hybrid path can also verify a single sentence before generation. The command runs a warm-up and alternates which path runs first. Model and index setup are outside the timing window. The generator never judges its own answer.

The static browser reads a single snapshot. Keep the headline decision, case changes and source details together. An abstention has a top candidate passage for investigation, but that passage does not support a returned answer. A reviewer must be able to see when good retrieval still led to a miss.

A run writes its complete JSON to a temporary file beside the destination and replaces the prior study only after all checks pass. An experiment that fails a release rule is still valid evidence. A missing file, incomplete run or malformed record must preserve the last complete study.

## Retrieval and grading

For each question, use the same operator view of the four public documents. The dense baseline checks the entire corpus and chooses the passage with the highest MiniLM cosine. The hybrid candidate calls Strata's existing retrieval code. It combines BM25 lexical ranking with the embedding search, fuses the ranks and reranks up to twenty candidates using the MS MARCO cross-encoder.

Dense retrieval rejects a passage cosine below 0.20. Hybrid retrieval rejects a cross-encoder logit below −2. If the passage cosine falls below 0.20 and its logit is nonnegative, Strata can still return the top ranked sentence among the first 24. This requires a nonnegative sentence logit and sentence cosine of at least 0.20. The recording preserves both sets of scores. Conflicting numeric statements trigger a refusal. Cosines and logits use different scales. Neither value is a probability. The ordinary quote path uses the same Qwen model. If the output fails source verification, Strata falls back to ranking sentences from the top passage. The dense baseline therefore uses only vectors for *passage selection*, but can still call the reranker for sentence extraction.

The judge checks a case-sensitive expected phrase and an exact source substring. An unsupported case only passes on abstention. A critical failure, an individual regression, a check-set pass rate below 95% or p95 above 2,000 ms blocks the release. The seven critical cases cover abstention on five unsupported questions and both rollback decisions. These are illustrative local release criteria.

## Identity and boundaries

The dataset digest covers the question source and the manual files in sorted key order. The runner checks the local weights against Strata's expected digests. The run fingerprint covers that dataset, checkpoint names, revisions, weight and configuration hashes, and versioned source including the quote prompt. It identifies the experiment definition. The capture timestamp distinguishes separate measurements. A controlled code or dataset change produces a new definition. Latency naturally varies across captures.

The recorded hit contains a passage and line range, even when the pipeline abstains. No raw embedding or session data is shipped. Browser review can annotate the comparison or try different policy limits. Those actions have no path back to the source study.

The comparison matrix aligns both runs by question ID. The queue can isolate critical questions, changed outcomes, check-set questions and reviewer flags. Selection reveals the top passage with the expected phrase highlighted when present. A comparison with missing evidence or inconsistent grading must fail closed. The preview can vary check accuracy and latency. Critical misses and regressions remain blocking. Exported reviews preserve both the original gate and the preview.

The paired bars under each question show vector latency on the left in lavender and hybrid latency on the right in blue. Both use the maximum time across the entire study as their vertical scale. Selecting either grade highlights the same pair and opens both answers with the measured times. Neither filtering nor policy previews rescale this chart.

## Dashboard interaction

Pointer and keyboard inspection link both grades and their two measured latency bars. A fixed readout shows exact rounded milliseconds without changing the selected case. Pale blue and amber appear only during inspection. Selection remains outlined.

## Interaction study

Switch to a restrained release sheet with measured timing bars. A sliding inspection band frames the selected pair and its bars while the answer panes settle. Use native controls and existing local artwork. Restart from the latest selection when interrupted. Reduced motion goes directly to the final state. Stack the desktop instruments on narrow screens and keep native scrolling.
