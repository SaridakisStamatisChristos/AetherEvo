import {autonomousStudy} from "./autonomous-core.mjs";
function campaignStudy(){
 const seeds=[17,29,101],runs=seeds.map(seed=>autonomousStudy({seed}));
 const totals=Object.fromEntries(["fixed","growing"].map(a=>[a,{solved:runs.reduce((s,r)=>s+r.totals[a].solved,0),candidates:runs.reduce((s,r)=>s+r.totals[a].candidates,0),expandedWork:runs.reduce((s,r)=>s+r.totals[a].expandedWork,0),proofAttempts:runs.reduce((s,r)=>s+r.totals[a].proofAttempts,0)}]));
 return {schema:1,seeds,runs,totals};
}
export {campaignStudy};
