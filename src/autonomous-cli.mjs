import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {runAutonomousCycle} from "./autonomous-store.mjs";
import {nativeWordSource} from "./native-word.mjs";
import {campaignStudy} from "./autonomous-study.mjs";
const [command,...args]=process.argv.slice(2);
if(command==="run"){
 const [plan,dir,max="16"]=args;if(args.length<2||args.length>3||!/^\d+$/.test(max))throw Error("run PLAN DIRECTORY [maxRounds]");
 const bytes=readFileSync(plan);if(bytes.length>4096)throw RangeError("plan size");
 console.log(JSON.stringify(runAutonomousCycle(JSON.parse(bytes.toString("utf8")),dir,{maxRounds:Number(max)}),null,2));
}else if(command==="export"){
 const [plan,dir,out]=args;if(args.length!==3)throw Error("export PLAN DIRECTORY NEW_OUTPUT");
 const bytes=readFileSync(plan);if(bytes.length>4096)throw RangeError("plan size");
 const summary=runAutonomousCycle(JSON.parse(bytes.toString("utf8")),dir,{maxRounds:0});
 mkdirSync(out);
 writeFileSync(join(out,"summary.json"),JSON.stringify(summary,null,2)+"\n",{flag:"wx"});
 for(const m of summary.library)for(const w of [8,16,32,64])for(const [lang,ext] of [["c","c"],["cpp","cpp"],["rust","rs"]])writeFileSync(join(out,m.id+"-"+w+"."+ext),nativeWordSource(m.body,w,lang),{flag:"wx"});
 console.log(JSON.stringify({modules:summary.library.length,sourceFiles:summary.library.length*12}));
}else if(command==="study"){
 const [out]=args;if(args.length!==1)throw Error("study NEW_JSON");
 const study=campaignStudy();writeFileSync(out,JSON.stringify(study,null,2)+"\n",{flag:"wx"});console.log(JSON.stringify(study.totals));
}else{
 console.log("Usage: npm run autonomous -- run PLAN DIRECTORY [maxRounds]\n       npm run autonomous -- export PLAN DIRECTORY NEW_OUTPUT\n       npm run autonomous -- study NEW_JSON");process.exit(command?1:0);
}
