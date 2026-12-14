import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {inventionStudy,wideSequence,discoverEquivalent,inventObjectives} from "../src/invention.mjs";
assert.deepEqual(inventionStudy(),JSON.parse(readFileSync(new URL("../evidence/invention.json",import.meta.url),"utf8")));
assert.throws(()=>wideSequence(8,["recurse-fold",["input"],"0",["add",["arg",0],["arg",1]]],[1n,2n],{fuel:1}),/fuel/);
assert.throws(()=>wideSequence(8,["recurse-fold",["input"],"0",["arg",0]],Array(257).fill(0n)),/bounds/);
assert.deepEqual(inventObjectives(),inventObjectives());
assert.equal(discoverEquivalent(["add",["arg",0],["arg",1]],8,{budget:1}).best,null);
console.log("invention qualification passed");
