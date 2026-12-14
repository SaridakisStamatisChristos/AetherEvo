# AetherEvo

An offline, CPU-capable evolutionary algorithm discovery laboratory. Inspired by the historical Recursive Amplification Engine; unlike that prototype, candidate fitness is derived from executable semantics rather than names or randomized rewards.

## v4.0 autonomous research cycle — release candidate

Proof-gated macro vocabulary growth across progressively composed objectives, matched fixed-vocabulary baseline, immutable round checkpoints, multi-seed studies and native export. See [autonomous research contract](docs/AUTONOMOUS.md).

```sh
npm run autonomous -- run examples/autonomous-cycle.json cycle-output 2
npm run autonomous -- run examples/autonomous-cycle.json cycle-output
npm run autonomous -- export examples/autonomous-cycle.json cycle-output cycle-native
```

## v3.0 symbolic invention — release candidate

Wide unsigned words (8–64 bits), exact ROBDD equivalence for a bounded bitwise/additive fragment, structural sequence recursion, repeated-subprogram extraction, proof-gated vocabulary pruning, generated objectives and C/C++/Rust export. Run `npm run invention -- invention-output`. See [symbolic contracts](docs/SYMBOLIC.md).

## v2.0 recursive vocabulary — release candidate

Run `npm run lab` and choose **Recursive vocabulary laboratory** to create and resume curricula, inspect candidate history and module dependencies, and download independently executable learned modules.

The new typed language supports 123 base primitives, eleven finite types, lexical bindings and bounded control flow. Verified discoveries become new callable modules with explicit dependency graphs and expanded costs, enabling recursive computational vocabulary growth and revalidated width transfer. The v1 research laboratory remains available unchanged. See [vocabulary contracts](docs/VOCABULARY.md) and [executed study](evidence/vocabulary-study.json).

```sh
npm run vocabulary -- vocabulary-output
npm run curriculum -- examples/vocabulary-curriculum.json curriculum-output 2
npm run curriculum -- examples/vocabulary-curriculum.json curriculum-output
```

## v1.0 foundation

The first domain is fixed-width ascending sorting networks (2–10 wires). A genome is a bounded sequence of compare-exchange operations; a candidate executes on finite numeric inputs. The evaluator exhaustively checks every binary input. The zero-one principle for comparator networks makes this an exact sorting correctness criterion, not a sampled fitness proxy. This does not establish optimal network size. The secondary objective is comparator count, not measured wall-clock speed.

The deterministic steady-state search uses tournament selection, insertion/deletion/replacement mutation, one-point recombination and elitism. Selection is lexicographic: fewer failed inputs first, then fewer comparators, then deterministic creation order. The random-search baseline shares initialization, genome bounds, evaluator and evaluation budget. The adjacent-comparator reference is a separate known-correct baseline. All candidates, including duplicates and failures, are retained in the report. Duplicates count against the budget.

The generic evolution kernel now serves both sorting networks and a bounded register-machine domain. Register programs synthesize unsigned affine arithmetic, overflow-safe integer averages and XOR, using eight primitive instructions and exhaustive input-pair verification. See [register contract](docs/REGISTER.md) and [experiment evidence](evidence/register.json).

Expression-tree synthesis adds bounded executable ASTs, semantic deduplication, adaptive mutation and immigration, sampled-case tournaments, bit-error guidance, and exact Pareto reporting. Three matched-budget strategies are compared on the same representation. See [expression contract](docs/EXPRESSION.md) and [evidence](evidence/expression.json).

Compositional synthesis adds target-independent cost-layer enumeration, exact semantic fragment reuse, inverse root composition and Pareto-guided breeding. Failed probes count against the declared work-unit budget. See [compositional contract](docs/COMPOSITIONAL.md) and [evidence](evidence/compositional.json).

Persistent knowledge libraries add checksummed export/import, source and destination semantic revalidation, cross-width transfer, and a graph-reachability transition synthesis domain. See [knowledge contract](docs/KNOWLEDGE.md) and [evidence](evidence/knowledge.json).

Resumable research campaigns schedule all seven discovery domains across bounded local CPU workers, persist immutable per-job checkpoints and enforce declared work reservations. See [campaign contract](docs/CAMPAIGNS.md).

Evidence-driven adaptive campaigns select strategies using recorded exact-solution outcomes. Rational stencil discovery adds counterexample-guided numerical synthesis and exact polynomial verification. See [adaptive contract](docs/ADAPTIVE.md).

The offline scientific workstation consolidates campaign winners, revalidates their declared contracts, explores candidate genealogy, and exports standalone executable modules and Markdown reports. See [workstation contract](docs/WORKSTATION.md).

The live research laboratory adds a loopback-only local HTTP API, campaign creation, start/resume, cooperative pause, restart recovery and process telemetry. Run `npm run lab`, then open the printed address. See [local lab contract](docs/LAB.md).

Bounded discrete feedback synthesis adds exact shortest-time regulation on a saturated unit-step plant, with independent verification and standalone export. See [feedback contract](docs/FEEDBACK.md).

The supported [SDK](docs/SDK.md) exposes the discovery engines, persistence, campaign runner and catalog. See [release qualification](docs/RELEASE.md) and [changelog](CHANGELOG.md). The runtime is dependency-free; optional browser qualification uses Playwright.

## Run

Requires Node.js 22+; no dependencies, accounts or network access after obtaining the source.

```sh
npm test
npm run lab
node src/cli.mjs 4 1 512 experiment.json
node src/register-cli.mjs affine 4 1 1024 register-experiment.json
node src/expression-cli.mjs affine 4 1 1024 expression-experiment.json
node src/compositional-cli.mjs average 4 1 2048 composition-experiment.json
node src/knowledge-cli.mjs build library.json 3 1228
node src/knowledge-cli.mjs transfer library.json average 5 2048 transfer-experiment.json
node src/graph-cli.mjs graph-experiment.json
node src/benchmark-knowledge.mjs knowledge-benchmark.json 3
node src/campaign-cli.mjs examples/campaign.json campaign-output 2 2
node src/campaign-cli.mjs examples/campaign.json campaign-output 4
node src/stencil-cli.mjs quadrature stencil-experiment.json
node src/adaptive-cli.mjs adaptive-output 6 1024 3
node src/workstation-cli.mjs campaign-output workstation-output
```

For a unified collection, pass multiple campaign directories followed by a new output directory. Open `workstation-output/index.html` in your browser. The output path must not exist: the CLI refuses to overwrite an experiment. The JSON includes full candidate genomes, scores, parent IDs, seeds and both matched-budget runs.

## Research architecture

A. Typed executable genomes and exact evaluation.
B. Generalized evolution, diversity, quality-diversity and adaptive operators.
C. Additional domains (arithmetic programs, graph algorithms, numerical and control algorithms).
D. Independent verification, adversarial workloads, statistical comparisons, and performance profiling.
E. Persistent lineage storage, restartable campaigns, bounded parallel execution.
F. Scientific UI, SDK, visualization and cross-platform release qualification.

The current foundation is a deliberately narrow experimental system, not a general algorithm inventor. No claim of novel algorithms or state-of-the-art performance is made. See docs/FOUNDATION.md and evidence/foundation.json.

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Stamatis-Christos Saridakis.
