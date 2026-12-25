# Release comparison plan

An operator wants to replace dense retrieval with a hybrid search and ranking pipeline. The release reviewer must see any regressions and unsafe answers, even when the average improves.

1. Freeze the four public manuals and Strata's two question sets. Verify model files and record versions. Use Strata's temporary local index procedure without touching the working library.
2. Evaluate each question twice. The baseline uses the largest embedding cosine. The candidate uses Strata's existing retrieval policy. Use the same local quote extractor and answer checks. Record sentence-level evidence for any answer from Strata’s additional sentence verification path.
3. Keep the nine development questions separate from the twelve additional checks. Mark all five unanswerable and both rollback policy questions as critical. For this demonstration require zero critical misses, zero regressions, at least 95% of the additional checks and overall candidate p95 of at most 2,000 ms. Freeze these limits before the run.
4. Record the top passage and score, quoted text or abstention, reason, timing, paired result and summary. Validate complete evidence before replacing the browser study.
5. Show the resulting release decision with a case-level comparison. Keep exploration distinct from measured results. Test the gate, sources and data boundaries, then verify the interface on desktop and mobile.

## Visual review

Align measured latency with the two grade rows so the reviewer can inspect both cost and quality for a single question. Keep keyboard access, native scrolling and a reduced motion mode. Check the narrow and wide layouts.

## Interaction study

A reviewer needs to connect two grades to the exact same question. Switch to a restrained release sheet with measured timing bars. A sliding inspection band frames the selected pair and its bars while the answer panes settle. Check narrow and wide screens, keyboard selection, touch and reduced motion. Preserve the underlying measurements and endpoints.
