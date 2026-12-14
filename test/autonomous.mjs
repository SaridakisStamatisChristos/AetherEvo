import assert from "node:assert/strict";
import {readFileSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {autonomousStudy,campaignStudy,runAutonomousCycle,cycleConfig,objectiveAt,macroSearch} from "aetherevo";
import {readRecord,publish} from "../src/campaign-store.mjs";
const expected=JSON.parse(readFileSync(new URL("../evidence/autonomous-multiseed.json",import.meta.url),"utf8"));
assert.deepEqual(campaignStudy(),expected);
assert.deepEqual(autonomousStudy(),expected.runs[0]);
const root=mkdtempSync(join(tmpdir(),"aether-cycle-")),a=join(root,"a"),b=join(root,"b");
let checks=2;const eq=(a,b)=>{assert.deepEqual(a,b);checks++;};
try{
 const config=cycleConfig({rounds:4,budget:4096});
 const p=runAutonomousCycle(config,a,{maxRounds:2});eq(p.completed,2);
 eq(runAutonomousCycle(config,a,{maxRounds:0}),p);
 const first=readFileSync(join(a,"round-00.json"));
 const full=runAutonomousCycle(config,a),fresh=runAutonomousCycle(config,b);
 eq(full,fresh);eq(full.completed,4);eq(full.totals.growing.solved,4);eq(full.totals.fixed.solved,2);
 eq(first,readFileSync(join(a,"round-00.json")));
 for(let i=0;i<4;i++){const name="round-0"+i+".json";eq(readFileSync(join(a,name)),readFileSync(join(b,name)));}
 assert.throws(()=>runAutonomousCycle({...config,seed:18},a),/manifest mismatch/);checks++;
 const last=join(a,"round-03.json"),record=readRecord(last);record.record.growing.stats.expandedWork++;rmSync(last);publish(last,record);
 assert.throws(()=>runAutonomousCycle(config,a),/accounting/);checks++;
 const gap=join(b,"round-01.json");rmSync(gap);assert.throws(()=>runAutonomousCycle(config,b),/gap/);checks++;
 const limited=macroSearch(objectiveAt(config,0),[],{...config,budget:4,nodeLimit:100});eq(limited.best,null);
 console.log(JSON.stringify({checks,totals:expected.totals,byteIdentical:true,recovery:true}));
}finally{rmSync(root,{recursive:true,force:true});}
