import {writeFileSync} from "node:fs";
import {synthesizeGraph,graphVerify} from "./graph.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){console.log("Usage: node src/graph-cli.mjs [output.json]");process.exit(0);}
if(args.length>1)throw Error("too many arguments");
const path=args[0]??"graph-experiment.json",run=synthesizeGraph(),verification=[1,2,3,4].map(n=>graphVerify(run.best.tree,n));
writeFileSync(path,JSON.stringify({...run,verification},null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({best:run.best,stats:run.stats,verification}));
