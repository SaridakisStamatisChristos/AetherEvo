import {writeFileSync} from "node:fs";
import {search, referenceNetwork, evaluate} from "./core.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){
  console.log("Usage: node src/cli.mjs [width] [seed] [budget] [output.json]");
  process.exit(0);
}
if(args.length>4) throw Error("too many arguments");
const [w="4",s="1",b="512",path="experiment.json"]=args;
if(![w,s,b].every(v=>/^\d+$/.test(v))) throw Error("numeric arguments must be unsigned integers");
const width=Number(w),seed=Number(s),budget=Number(b);
const options={width,seed,budget,population:Math.min(16,budget),maxLength:Math.min(256,Math.max(12,width*(width-1)/2))};
const evolution=search(options),random=search({...options,strategy:"random"});
const reference=evaluate(width,referenceNetwork(width));
const report={schema:1,reference,evolution,random};
writeFileSync(path,JSON.stringify(report,null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({reference,evolution:evolution.best,random:random.best,output:path},null,2));
