import {parentPort,workerData} from "node:worker_threads";
import {executeJob} from "./campaign-job.mjs";
try{parentPort.postMessage({ok:true,record:executeJob(workerData)});}
catch(error){parentPort.postMessage({ok:false,error:String(error?.message??error)});}
