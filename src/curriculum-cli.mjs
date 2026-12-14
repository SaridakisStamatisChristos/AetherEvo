import {readFileSync} from "node:fs";
import {runVocabularyCurriculum} from "./vocabulary-curriculum.mjs";
const args=process.argv.slice(2);
if(!args.length||args.includes("--help")){console.log("Usage: node src/curriculum-cli.mjs PLAN.json OUTPUT_DIRECTORY [maxStages=16]");process.exit(0);}
if(args.length<2||args.length>3||!/^\d+$/.test(args[2]??"16"))throw Error("arguments");
const [path,dir,max="16"]=args,bytes=readFileSync(path);
if(bytes.length>4*1024*1024)throw Error("plan size");
console.log(JSON.stringify(runVocabularyCurriculum(JSON.parse(bytes.toString("utf8")),dir,{maxStages:Number(max)}),null,2));
