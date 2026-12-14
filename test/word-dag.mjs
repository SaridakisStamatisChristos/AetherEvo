import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {multiWidthStudy,buildWordDag,expandWordDag,executeWordDag} from "../src/word-dag.mjs";
const result=multiWidthStudy();
assert.deepEqual(result,JSON.parse(readFileSync(new URL("../evidence/multi-width-invention.json",import.meta.url),"utf8")));
const dag=structuredClone(result.dag.dag);dag.nodes[dag.root].inputs[0]=dag.root;assert.throws(()=>expandWordDag(dag),/dependency/);
const bad=structuredClone(result.dag.dag);bad.sharedCost++;assert.throws(()=>expandWordDag(bad),/accounting/);
assert.throws(()=>executeWordDag(result.dag.dag,8,[256n,0n]),/word/);
console.log(JSON.stringify({allWidths:result.allWidths,proofs:result.proofs,checks:result.checks,treeCost:result.dag.dag.treeCost,sharedCost:result.dag.dag.sharedCost}));
