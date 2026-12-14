import {readFileSync} from "node:fs";
import {runCampaign} from "./campaign.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")||args.length===0){console.log("Usage: node src/campaign-cli.mjs PLAN.json DIRECTORY [workers=2] [maxJobs=256] [timeoutMs=120000]");process.exit(0);}
if(args.length<2||args.length>5||!args.slice(2).every(s=>/^\d+$/.test(s)))throw Error("invalid arguments");
const [path,dir,w="2",m="256",t="120000"]=args;
const bytes=readFileSync(path);
if(bytes.length>1024*1024)throw Error("plan size");
const raw=JSON.parse(bytes.toString("utf8"));
const result=await runCampaign(raw,dir,{workers:Number(w),maxJobs:Number(m),timeoutMs:Number(t)});
console.log(JSON.stringify(result,null,2));
