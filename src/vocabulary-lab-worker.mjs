import {parentPort,workerData} from "node:worker_threads";
import {runVocabularyCurriculum} from "./vocabulary-curriculum.mjs";
try{parentPort.postMessage({ok:true,summary:runVocabularyCurriculum(workerData.raw,workerData.dir,{maxStages:1})});}
catch(e){parentPort.postMessage({ok:false,error:String(e?.message??e)});}
