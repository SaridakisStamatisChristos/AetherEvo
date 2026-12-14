# AetherEvo v1 SDK

Node.js 22+ ES modules. Import from the repository root using its package self-reference or import src/index.mjs by path. No runtime npm dependencies. Package is private (not published to npm).

```js
import {composeSearch, runCampaign, loadCatalog, moduleSource} from "./src/index.mjs";

const result = composeSearch({task:"average",bits:4,budget:2048});
console.log(result.best);

const plan = {schema:1,name:"my-research",limits:{workUnits:2048,caseSlots:1000000},jobs:[
  {id:"average",domain:"composition",config:{task:"average",bits:4,budget:2048}}
]};
await runCampaign(plan,"research-data",{workers:2});
const catalog=loadCatalog("research-data");
console.log(moduleSource(catalog.entries[0]));
```

The root entry point exposes the supported search, evaluation, execution, persistence, campaign, adaptive planner, catalog, report and local service functions. See the domain contracts in docs/ for argument bounds and exact return structures. Search functions are synchronous and CPU-bound; runCampaign and runAdaptive are asynchronous worker-backed orchestration. Use a fresh campaign directory for changed plans. Reuse an identical plan to resume. Never treat a completed search as necessarily solved. Catalog qualification is scoped to the documented model and export revalidates the serialized program and contract, even if an entry claims to be qualified. Graph exported closure is limited to 1–4 vertices and feedback traces to 2–16 states. Stencil quadrature returns the normalized integral. Results are scientific artifacts, not guarantees of novelty, universal optimality, or performance superiority.

For a local service use startLab({root:"lab-data",port:8765}), then await lab.close() when done. The API is loopback-only; see LAB.md. Internal modules are not a stable SDK contract. Manifest engine v1, library schema v1 and catalog schema v1 remain unchanged. No promise of compatibility with arbitrary undocumented object fields.
