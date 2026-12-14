import {runAdaptive} from "./adaptive.mjs";
const args=process.argv.slice(2);
if(!args.length||args.includes("--help")){console.log("Usage: node src/adaptive-cli.mjs DIRECTORY [rounds=6] [budget=1024] [workers=2] [maxRounds=32]");process.exit(0);}
if(args.length>5||!args.slice(1).every(s=>/^\d+$/.test(s)))throw Error("arguments");
const [dir,r="6",b="1024",w="2",m="32"]=args;
console.log(JSON.stringify(await runAdaptive({rounds:Number(r),budget:Number(b)},dir,{workers:Number(w),maxRounds:Number(m)}),null,2));
