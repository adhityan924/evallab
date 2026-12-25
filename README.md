# EvalLab

Compare retrieval pipelines on the same questions and inspect wins, regressions and refusals.

## Before you start

The commands use a sibling [Relay](https://github.com/adhityan924/relay) checkout named `relay`. Follow its Python environment setup first. Its Python environment is enough. GPT-2 weights are unnecessary here.

Place [Strata](https://github.com/adhityan924/strata) alongside this repository as `strata` and follow its model setup. Model files stay local.

![EvalLab interface](docs/review.jpg)

Should a new retrieval pipeline replace the existing one? This local release review compares a vector-search baseline with the real Strata hybrid pipeline on a fixed set of questions. The interface reads recorded results and needs no model server.

## Run locally

From this directory run `python3 -m http.server 3016 --bind 127.0.0.1 --directory web` and open [EvalLab](http://127.0.0.1:3016/). Stop with Control-C.

## Reproduce the study

Use the existing sibling folders `relay` and `strata` with the Relay environment and the three local Strata checkpoints already present. Run from `evallab/` with the following commands.

```sh
../relay/.venv/bin/python -B study.py
../relay/.venv/bin/python -B -m unittest discover -v
```

The study uses Strata's four bundled manuals and question sets only. It creates and removes a temporary JSON snapshot within this folder. It never reads the working index or journal. Weights, environments and mutable state are excluded from distribution. The public demo data in [study.json](web/study.json) is enough to inspect the recorded comparison.

See [plan](PLAN.md) and [architecture](DESIGN.md).

## Review the evidence

- Open C07 to compare a low passage cosine with the stronger sentence that supports the answer. Compare with D08 to inspect a refusal that fixed an unsafe answer.
- Inspect the critical cases and the additional checks separately. Use **Adjust limits** and set maximum p95 to 500 ms to preview a hold. Changing the release bar cannot improve the underlying responses.
- Mark agreement or flag a case and use **Export review** to save your work. Review state stays in the current tab until reload.

Read the [measured results and limitations](RESULTS.md) and [font license](web/geist.LICENSE.txt). The release decision is advisory. No action publishes or deploys a model.

Use `node --test review.test.mjs` to compare the browser policy with the frozen release decision and check filtering, altered thresholds and incomplete evidence.

## Source layout

| File | Responsibility |
| --- | --- |
| [study.py](study.py) | Verify the underlying files, measure both paths and write the study |
| [test_study.py](test_study.py) | Reconcile recorded evidence, source lines, grades and timings |
| [review.mjs](web/review.mjs) | Apply policy limits and filter case records |
| [app.mjs](web/app.mjs) | Render comparisons, review choices and exports |
| [review.test.mjs](review.test.mjs) | Exercise the browser policy against the recorded run |

The pipeline reads the public originals under `../strata/manuals/` and the fixed questions in `../strata/evaluate.py`. Use the accompanying Strata and Relay project folders when reproducing inference. The standalone static browser view needs only the files under `web/`.

## Open the review desk

Open [EvalLab.html](EvalLab.html) directly in a current desktop browser. The standalone page contains the frozen comparison, scripts, font and license. It requires no server or inference calls. The source under web/ reads the separate study.json when served.

Each column compares the same question. Select a square to reveal both answers and their source passages. The review buttons record agreement or disagreement with the candidate grade. The export contains the recorded study, current policy preview and reviewer choices. A manual review never edits the measured grades.

## Browser verification

These browser captures show the earlier recording. In the [served review](docs/review.jpg), flagging C07 and previewing a 75% minimum left the original release on hold. The exported JSON preserved all 21 paired records, that flag and the separate preview. Restoring the original policy returned the display to the 95% minimum. See [D08](docs/refusal.jpg) and the [phone view](docs/mobile.jpg).
