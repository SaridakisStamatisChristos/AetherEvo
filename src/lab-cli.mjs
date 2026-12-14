import {startLab} from "./lab-server.mjs";
const args=process.argv.slice(2);
if(args.includes("--help")){console.log("Usage: node src/lab-cli.mjs [storage-directory=lab-data] [port=8765]");process.exit(0);}
if(args.length>2||!/^\d+$/.test(args[1]??"8765"))throw Error("arguments");
const lab=await startLab({root:args[0]??"lab-data",port:Number(args[1]??8765)});
console.log("AetherEvo local research lab: "+lab.origin);
let closing=false;
async function shutdown(){if(closing)return;closing=true;console.log("Finishing active batch before shutdown.");await lab.close();}
process.on("SIGINT",shutdown);process.on("SIGTERM",shutdown);
