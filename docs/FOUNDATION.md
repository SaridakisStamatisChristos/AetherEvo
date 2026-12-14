# Foundation contract

- Input: width n in [2,10]; genome of at most 256 ordered wire pairs 0 <= i < j < n; input vector of n finite JS numbers.
- Compare-exchange preserves the input multiset. The threshold argument for the zero-one principle: if a numeric output has an inversion, threshold between its inverted values; thresholding commutes with min/max, so the binary network output has an inversion too.
- Evaluation enumerates 2^n binary vectors, O(2^n (n+m)) time and O(n) auxiliary space for m comparators (excluding genome and returned witness). Any failed case retains a concrete witness.
- Search: exactly budget evaluations per strategy, no early stopping. A seed determines the pseudo-random stream. Parent IDs precede offspring. Selection uses lexicographic objectives, not a Pareto archive.
- Evidence: twelve seeds, width 4, 512 candidates per method per seed, population 16, maximum length 12. This is a smoke experiment, not statistical qualification or a speed comparison.
- Constraints: no arbitrary code execution; only built-in bounded compare-exchange. No external API or runtime dependency.
- Deferred: checkpoint/resume, independent evaluator implementation, unseen domain tests, novelty archive, robotics simulation, legacy UI migration, multiobjective Pareto selection and performance benchmarks.
- Historical provenance: the original 476-line TSX prototype used four categories of robotics primitives, top-five parents, heuristic fitness, novelty and a lineage canvas. This foundation replaces its heuristic evaluator; the original is not included in this branch.
