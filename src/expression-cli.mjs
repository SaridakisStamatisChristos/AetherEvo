import {writeFileSync} from "node:fs";
import {searchTrees} from "./expression.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){console.log("Usage: node src/expression-cli.mjs [affine|average|xor] [bits] [seed] [budget] [output.json]");process.exit(0);}
if(args.length>5)throw Error("too many arguments");
const [task="affine",b="4",s="1",n="1024",path="expression-experiment.json"]=args;
if(![b,s,n].every(x=>/^\d+$/.test(x)))throw Error("numeric arguments must be unsigned integers");
const bits=Number(b),seed=Number(s),budget=Number(n),options={task,bits,seed,budget,population:Math.min(32,budget)};
const runs=Object.fromEntries(["random","elitist","diverse"].map(strategy=>[strategy,searchTrees({...options,strategy})]));
writeFileSync(path,JSON.stringify({schema:1,runs},null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify(Object.fromEntries(Object.entries(runs).map(([k,v])=>[k,{best:v.best,stats:v.stats}])),null,2));
