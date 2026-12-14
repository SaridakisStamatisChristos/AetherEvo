import {writeFileSync} from "node:fs";
import {searchPrograms,referenceProgram,evaluateProgram} from "./register.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){console.log("Usage: node src/register-cli.mjs [affine|average|xor] [bits] [seed] [budget] [output.json]");process.exit(0);}
if(args.length>5)throw Error("too many arguments");
const [task="affine",b="4",s="1",n="1024",path="register-experiment.json"]=args;
if(![b,s,n].every(v=>/^\d+$/.test(v)))throw Error("numeric arguments must be unsigned integers");
const bits=Number(b),seed=Number(s),budget=Number(n),options={task,bits,seed,budget,population:Math.min(32,budget)};
const reference={genome:referenceProgram(task),score:evaluateProgram(task,bits,referenceProgram(task))};
const evolution=searchPrograms(options),random=searchPrograms({...options,strategy:"random"});
writeFileSync(path,JSON.stringify({schema:1,reference,evolution,random},null,2)+"\n",{flag:"wx"});
console.log(JSON.stringify({reference,evolution:evolution.best,random:random.best,output:path},null,2));
