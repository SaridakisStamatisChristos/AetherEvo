import {performance} from "node:perf_hooks";
import {cpus,platform,arch,release} from "node:os";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {composeSearch} from "./compositional.mjs";
import {libraryFromRun,transferSearch} from "./knowledge.mjs";
import {saveLibrary,loadLibrary} from "./library-io.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){console.log("Usage: node src/benchmark-knowledge.mjs [report.json] [repeats=3]");process.exit(0);}
if(args.length>2||!/^\d+$/.test(args[1]??"3"))throw Error("invalid arguments");
const path=args[0]??"knowledge-benchmark.json",repeats=Number(args[1]??3);
if(repeats<1||repeats>20)throw RangeError("repeats");
const targets=[{task:"affine",bits:4},{task:"average",bits:4},{task:"affine",bits:5},{task:"average",bits:5}];
const time=fn=>{const t=performance.now(),value=fn();return {ms:performance.now()-t,value};};
const median=xs=>{const a=xs.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2;};
const runs=[];
function trial(i){
  const dir=mkdtempSync(join(tmpdir(),"aetherevo-bench-"));
  try{
    const file=join(dir,"library.json");
    const build=time(()=>{const run=composeSearch({task:"xor",bits:3,budget:1228,strategy:"enumeration",seed:0});const lib=libraryFromRun(run);saveLibrary(file,lib);return lib;});
    const load=time(()=>loadLibrary(file));
    const rows=[];
    for(const target of targets){
      const cold=()=>composeSearch({...target,budget:2048,strategy:"hybrid",seed:0});
      const warm=()=>transferSearch(load.value,{...target,budget:2048});
      // Alternate order to reduce systematic within-process order effects.
      let c,w;
      if(i%2===0){c=time(cold);w=time(warm);}else{w=time(warm);c=time(cold);}
      if(c.value.best.failures!==0||w.value.best.failures!==0)throw Error("benchmark correctness gate");
      rows.push({...target,coldMs:c.ms,warmMs:w.ms,coldWork:c.value.stats.workUnits,warmWork:w.value.stats.workUnits,sourceChecks:w.value.stats.sourceChecks});
    }
    const coldMs=rows.reduce((s,x)=>s+x.coldMs,0),warmMs=rows.reduce((s,x)=>s+x.warmMs,0);
    return {buildMs:build.ms,loadMs:load.ms,rows,coldMs,warmMs,warmWithLoadMs:warmMs+load.ms,warmAllInMs:build.ms+load.ms+warmMs};
  }finally{rmSync(dir,{recursive:true,force:true});}
}
// One excluded warm-up; raw measured trials are retained.
trial(0);
for(let i=0;i<repeats;i++)runs.push(trial(i));
const fields=["buildMs","loadMs","coldMs","warmMs","warmWithLoadMs","warmAllInMs"];
const report={schema:1,environment:{node:process.version,platform:platform(),arch:arch(),os:release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length},config:{repeats,targets,sourceBits:3,sourceBudget:1228,targetBudget:2048,excludedWarmups:1},runs,medianMs:Object.fromEntries(fields.map(k=>[k,median(runs.map(r=>r[k]))]))};
writeFileSync(path,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({environment:report.environment,config:report.config,medianMs:report.medianMs},null,2));
