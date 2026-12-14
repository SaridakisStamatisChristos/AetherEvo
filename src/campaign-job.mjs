import {search} from "./core.mjs";
import {searchPrograms} from "./register.mjs";
import {searchTrees} from "./expression.mjs";
import {composeSearch} from "./compositional.mjs";
import {synthesizeGraph} from "./graph.mjs";
import {synthesizeStencil} from "./stencil.mjs";
import {synthesizeFeedback} from "./feedback.mjs";
import {normalizeJob} from "./campaign-model.mjs";
function executeJob(job){
  const normalized=normalizeJob({id:job.id,domain:job.domain,config:job.config});
  if(JSON.stringify(normalized)!==JSON.stringify(job))throw Error("noncanonical job");
  const c=job.config;
  let result,summary;
  if(job.domain==="sorting"){
    result=search(c);summary={workUnits:result.history.length,failures:result.best.score.failures,cost:result.best.score.comparators};
  }else if(job.domain==="register"){
    result=searchPrograms(c);summary={workUnits:result.history.length,failures:result.best.score.failures,cost:result.best.score.instructions};
  }else if(job.domain==="expression"){
    result=searchTrees(c);summary={workUnits:result.history.length,failures:result.best.score.failures,cost:result.best.score.ops};
  }else if(job.domain==="composition"){
    result=composeSearch(c);summary={workUnits:result.stats.workUnits,failures:result.best.failures,cost:result.best.ops};
  }else if(job.domain==="feedback"){
    result=synthesizeFeedback(c);summary={workUnits:result.stats.evaluations,failures:result.best.score.failures,cost:result.best.score.cost};
  }else if(job.domain==="stencil"){
    result=synthesizeStencil(c);summary={workUnits:result.stats.evaluations,failures:result.best.failures,cost:result.best.cost};
  }else{
    result=synthesizeGraph(c);summary={workUnits:result.stats.evaluations,failures:result.best.failures,cost:result.best.ops};
  }
  if(summary.workUnits>job.reservation.workUnits)throw Error("work reservation exceeded");
  return {schema:1,job,summary:{...summary,solved:summary.failures===0},result};
}
export {executeJob};
