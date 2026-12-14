import {composeSearch} from "./compositional.mjs";
import {libraryFromRun,transferSearch,validateAcrossWidths} from "./knowledge.mjs";
import {saveLibrary,loadLibrary} from "./library-io.mjs";
import {writeFileSync} from "node:fs";
const [command,...args]=process.argv.slice(2);
const uint=s=>{if(!/^\d+$/.test(s??""))throw Error("unsigned integer required");return Number(s);};
if(command==="build"&&args.length===3){
  const [path,bits,budget]=args;
  const run=composeSearch({task:"xor",bits:uint(bits),budget:uint(budget),strategy:"enumeration"});
  const library=libraryFromRun(run);saveLibrary(path,library);console.log(JSON.stringify({path,fragments:library.fragments.length,source:library.source}));
}else if(command==="transfer"&&args.length===5){
  const [path,task,bits,budget,output]=args;
  const run=transferSearch(loadLibrary(path),{task,bits:uint(bits),budget:uint(budget)});
  const verification=validateAcrossWidths(run.best.tree,task);
  writeFileSync(output,JSON.stringify({...run,verification},null,2)+"\n",{flag:"wx"});
  console.log(JSON.stringify({best:run.best,stats:run.stats,verification}));
}else if(command==="--help"||command===undefined){
  console.log("Usage: node src/knowledge-cli.mjs build LIBRARY.json BITS BUDGET\n       node src/knowledge-cli.mjs transfer LIBRARY.json TASK BITS BUDGET REPORT.json");
}else throw Error("invalid arguments");
