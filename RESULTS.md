# Release recommendation

**Ready for human review.** The hybrid candidate fixed eight cases and introduced no regressions. It passed all twelve additional checks. The original 95% requirement still applies. This result covers a small, known regression suite.

## Recorded run

The [paired study](web/study.json) was recorded on 24 December 2026 UTC. It contains 42 local pipeline responses to 21 different questions over four public manuals split into 21 passages. The first nine questions are from Strata's development set. The other twelve are additional checks. These cases were already known, so this comparison is a regression test.

| Measure | Dense baseline | Hybrid candidate |
| --- | ---: | ---: |
| Development passed | 6 / 9 | 9 / 9 |
| Additional checks passed | 7 / 12 | 12 / 12 |
| Overall passed | 13 / 21 | 21 / 21 |
| Critical misses | 3 / 7 | 0 / 7 |
| Correct refusals on unsupported requests | 2 / 5 | 5 / 5 |
| Abstentions on answerable questions | 0 / 16 | 0 / 16 |
| Median elapsed time | 244.85 ms | 282.90 ms |
| 95th percentile elapsed time | 767.38 ms | 741.36 ms |

The candidate improved the overall pass rate from 61.9% to 100% on this set. The median response took about 38 ms longer. Each path ran once per question after a warm-up. The 95th percentile is the twentieth fastest of 21 responses. This small sample includes quick abstentions. The observed difference in tail latency is too small to claim a speed gain.

## Two cases to inspect

**D08.** The user asks for a baking time that the manuals do not contain. Dense retrieval led to a real quote about rocket thrust. A source match alone would have rewarded that irrelevant response. The hybrid path declined to answer.

**C07.** The user asks how much weight the latest observation gets. The candidate retrieves the correct scheduling passage on line 22. The reranker gives it a logit of 4.020. Its embedding cosine is 0.1932, below the 0.20 minimum. The previous recording withheld the answer. Strata now checks individual sentences when the passage logit is nonnegative. The strongest sentence scores 0.7057 cosine and 7.468 on the reranker. It states that the latest observation receives 25% weight. The baseline returns a sentence about cache memory.

Keep the original release criteria. Before using this in a larger system, test fresh paraphrases and plausible but irrelevant passages. The new sentence check can rescue a supported answer. This suite alone cannot establish how often it introduces an unsupported answer.

## Test evidence and limits

Eight offline tests checked the model and source fingerprints, suite membership, source line ranges, abstentions, response times, reversed comparisons, incomplete records and unsupported or altered grades. Every returned quote occurred in the cited source. A phrase match cannot establish that a quote gives a full or useful answer. Human review remains separate from the recorded automatic grade.

This is a local decision aid. It never deploys, changes Strata's thresholds or writes to its working index. Timing captures the full local retrieval and extraction path. It excludes setup, browser rendering and network overhead. No hosted inference cost was incurred. It does not measure power use or the cost of running the models on a server.
